# Go 最小编码基线

新增、修改或评审 Go 代码时必读。包边界见[包分层](packages.md)，取消与所有权见[并发](concurrency.md)，门禁见[验证](verification.md)。

## 工具链与依赖

- 新项目 SHOULD 选当前受支持、与部署及依赖兼容的较新稳定 Go，按 [Go 发布政策](https://go.dev/doc/devel/release#policy)核对。不要用预发布做默认生产基线；不因加载本技能升级旧项目。
- `go.mod` 的 `go` 指令声明模块的最低 Go 版本，同时影响语言与模块语义；`toolchain` 是当该模块作为主模块时的建议工具链，**不是精确锁定**。按 [Go 工具链选择](https://go.dev/doc/toolchain) 在 CI/镜像显式选补丁版本，检查 `go version`；若禁止自动下载，使用 `GOTOOLCHAIN=local` 并预装正确版本。
- MUST 维护 `go.mod` 和适用的 `go.sum`；按 [Go modules 参考](https://go.dev/ref/mod)审查升级、`replace` 和 `go mod tidy` 的差异。`go.sum` 是校验和，不是独立的依赖锁文件。`go.work` 仅用于多模块协作；能独立构建的发布单元 SHOULD 以 `GOWORK=off` 验收，不依赖工作区掩盖缺失依赖。
- 排版交给 `gofmt`；命名、空值、接口与错误参考 [Go Code Review Comments](https://go.dev/wiki/CodeReviewComments)。默认用标准库与项目已有检查工具，不为统一风格顺带引入另一套 linter。

## 类型、命名与错误

- 包名短小、全小写并表达能力。用调用点读法判断名是否重复：`orders.Service`，而非 `orders.OrdersService`。用 `ID`、`HTTP` 等统一缩写；导出 API SHOULD 有文档注释。
- 默认使用具体类型及构造函数；仅在消费方出现真正替换需求时定义小接口。不靠泛型掩盖不同业务语义，避免无业务含义的 `map[string]any` 穿过边界。
- MUST 处理影响正确性的 `error`，不用 `panic` 表达业务失败。使用 `%w` 保留需要由调用方识别的错误链，`errors.Is` 比对哨兵、`errors.As` 提取类型；对外包装意味着承诺可识别的错误，禁止把下游私有实现细节变成公共契约（[Go 1.13 errors](https://go.dev/blog/go1.13-errors)）。HTTP 映射见 [HTTP](http.md)，不比较错误字符串。
- 反例：`var appErr *OrderError; return appErr` 返回 `error` 时不等于 `nil`（接口仍持有动态类型）；成功路径显式 `return nil`（[Go FAQ](https://go.dev/doc/faq#nil_error)）。
- 金额 SHOULD 用整数最小单位或明确的定点数与舍入策略，不用二进制浮点计算金额；校验输入、算术结果与数据库列的范围。JSON 的表示由接口契约定义，不直接照搬 Go/数据库内存表示。
