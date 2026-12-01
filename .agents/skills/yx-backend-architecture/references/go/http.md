# Go HTTP 路由、绑定与错误映射

> 受众：后端开发与评审者 ｜ 范围：标准库 `net/http`、现代 `ServeMux`、`encoding/json` ｜ 最后核实：2026-11-30（实测版本见文末）

改动 HTTP handler、路由或请求绑定时读本篇。新代码可用显式 `http.NewServeMux()` 与 `http.Server{Handler: mux}`；存量项目按 `go.mod`、实际路由器及兼容设置核实，不为套用示例换框架。公共契约（状态码、错误体、兼容策略）归 `yx-api-design`，本篇只讲如何实现既定契约。停机与取消见 [并发](concurrency.md)，测试层级见 [验证](verification.md)。

## 路由与绑定边界

- 现代 `ServeMux` 支持 `mux.HandleFunc("PATCH /widgets/{id}", h)` 与 `r.PathValue("id")`。方法匹配与通配符自 Go 1.22 引入；检查实际生效的 `httpmuxgo121` 兼容设置和现有路由测试，不按示例版本强制升级。
- `GET` 模式也匹配 `HEAD`。未命中路径与已匹配路径的错误方法要分开测试：在没有兜底 handler 命中且不涉及重定向时，标准库分别返回 404 与 405；405 带 `Allow`。再单独测「handler 命中、资源不存在」的 404；兜底路由与中间件可能改变结果。
- 路径、query、header、body SHOULD 分开绑定到请求边界类型，再做格式、必填、范围校验并组装应用输入。不要从 body 覆盖路径对象 ID，也不要直接解码到持久化对象。
- 按契约用 `mime.ParseMediaType` 检查 `Content-Type`，不要裸比较字符串。若 query 的非法编码或重复键影响契约，显式调用 `url.ParseQuery(r.URL.RawQuery)` 并处理错误、决定重复键规则；`r.URL.Query()` 会丢弃格式错误的键值对。

## JSON：限制读取量，然后检查只有一个值

- `Content-Length` 只能辅助提前拒绝；MUST 用 `http.MaxBytesReader` 限制实际读取。`ReadHeaderTimeout`、`MaxHeaderBytes` 都不限制 body 字节数。
- 本例仅处理已检查媒体类型的单对象 JSON：用专用 struct + `DisallowUnknownFields` 拒绝未声明字段，第一次 `Decode` 后再读一次，只接受 `io.EOF`。尾随空白合法；第二个值或尾随垃圾都不是合法单值请求。
- `encoding/json` 的 `DisallowUnknownFields` 不是完整 schema 校验，也不拒绝重复键，匹配字段名时仍接受大小写变体。对存量宽松接口启用严格拒绝前先评估兼容影响。

```go
package example

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
)

type patchInput struct {
	Name json.RawMessage `json:"name"`
}

var errInvalidBody = errors.New("expected one JSON object")

func decodePatch(w http.ResponseWriter, r *http.Request, limit int64) (*patchInput, error) {
	r.Body = http.MaxBytesReader(w, r.Body, limit)
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	var input *patchInput
	if err := dec.Decode(&input); err != nil {
		return nil, err
	}
	var extra json.RawMessage
	switch err := dec.Decode(&extra); err {
	case io.EOF:
		if input == nil { // 顶层 null 不是对象。
			return nil, errInvalidBody
		}
		return input, nil
	case nil:
		return nil, errInvalidBody
	default:
		return nil, err // 保留第二次读取发现的 *http.MaxBytesError。
	}
}
```

示例是流式读取上限：若解码先遇到格式错误，可能在读到超限前就返回，不能保证所有实际超长的坏请求都优先返回超限。若契约需要这种优先级，先用限流包装完整读取到 EOF，再进行解码（内存预算按上限评估）。

## PATCH 三态和错误出口

- 新建 DTO 上的 `*string` 无法区分缺失和显式 `null`（两者均为 `nil`）。示例的非指针 `json.RawMessage` 可区分：缺失为 `nil`；显式 `null` 为 `[]byte("null")`；其他值须继续按字段类型解码并验证。也可用具备「存在／null／值」语义的专用字段类型。
- 缺失是否保持原值、`null` 是否清除或拒绝、零值是否合法，均从该接口的 PATCH 契约取值，不拿 Go 零值推导。示例不定义 PATCH 格式或业务语义。
- HTTP 边界 SHOULD 集中用 `errors.Is` / `errors.As` 做稳定映射；`errors.As(err, &tooLarge)`（`var tooLarge *http.MaxBytesError`）可识别两次解码中的超限。比如既有契约约定超限为 413、格式错为 400，就在此实现；不把示例状态码变成公共契约。不要回传内部错误、原始 body 或栈。
- 在首次写响应前定好状态和头；默认 mux 的路由错误可能不走业务错误映射。若契约要求统一错误体，须独立覆盖路由错误并保留协议头（如 405 的 `Allow`）。

## 选题、实测与来源

- `httptest.NewRequest` + `NewRecorder` 应把请求交给 **mux** 才能验证方法、通配符与 404/405；直调 handler 测不到路由选择。`httptest.NewServer` 用本地监听器，能测真实客户端与 HTTP 传输；需要控制 `Server.Shutdown` 时用自管 loopback 服务（见 [并发](concurrency.md)）。
- 实测（Linux，Go 1.26.4 / 1.27.4）：Recorder 验证未知字段、第二个 JSON 值、尾随垃圾、尾随空白、首次/二次解码超限、顶层 `null`、PATCH 缺失/显式 `null`/空字符串；另测 `ServeMux` 的 404/405 与 `Allow`。`httptest.NewServer` 验证真实 `HEAD` 响应无 body 及未知长度请求的超限映射。
- 来源：[现代路由](https://go.dev/blog/routing-enhancements)、[ServeMux](https://pkg.go.dev/net/http#ServeMux)、[MaxBytesReader](https://pkg.go.dev/net/http#MaxBytesReader)、[encoding/json](https://pkg.go.dev/encoding/json)、[httptest](https://pkg.go.dev/net/http/httptest)。
