# Go 服务内部包分层

本文定义服务内的包、对象归属与导入方向；服务、module 和仓库的布局见[项目结构](structure.md)。[Go 官方模块布局](https://go.dev/doc/modules/layout#server-project)建议把服务实现放 `internal/`、多个可执行入口集中到 `cmd/`，也明确服务结构差异很大。Go 的包是导入与可见性的单位，不等于 Java 的每个逻辑层都要开包。

## 默认以业务能力为包

新服务 SHOULD 用职责明确的包名。用例和紧密相关的业务类型、规则、错误默认留在业务包里；协议和存储有独立依赖时分包。以下是团队默认示例，不是官方固定目录：[Grafana 的 apikey 能力](https://github.com/grafana/grafana/tree/main/pkg/services/apikey)展示了业务包与实现子包并存，但不作为目录模板。

```text
cmd/shop-api/main.go               # 装配池、业务用例、HTTP 路由，启动服务
internal/
├── orders/
│   ├── place_order.go             # PlaceOrder、输入／结果、用到的小接口
│   ├── order.go                   # 实体、值、状态规则、业务错误
│   ├── order_test.go
│   ├── orderhttp/                 # handler、HTTP 请求／响应和错误映射
│   │   ├── routes.go
│   │   └── dto.go
│   └── orderpg/                   # pgx 查询与存储实现；按需
│       ├── orders.go              # SQL / 查询及事务执行
│       └── rows.go                # 存储行、扫描、映射；按需
└── inventory/                     # 另一业务能力
```

**何时继续拆**：同一能力只是用例变多，先按操作拆 `.go` 文件；出现可独立命名、测试且有清楚依赖方向的能力，再拆 `orders/returns/` 这类子包。HTTP 适配变大，先在 `orderhttp/` 内按资源拆 handler 和 DTO；SQL 变大就在 `orderpg/` 内按查询用途拆，sqlc 生成代码也归存储侧。若单域服务已用 `internal/httpapi`、`internal/postgres`，所有权清楚时不用搬。MUST NOT 为每层机械预建 `api/`、`application/`、`domain/`、`infrastructure/` 等目录，也不要把多个域的所有逻辑都塞进通用 `service`、`model`、`util` 包（[Go 包命名](https://go.dev/blog/package-names)）。

## 调用与对象归属

| 包 | 依赖方向与限制 |
|---|---|
| `cmd/shop-api` | 装配资源、用例、具体适配器；不做业务判断。多个入口确有重复装配时可提取服务内启动包。 |
| `orderhttp` | 解析 HTTP DTO → 转换成业务输入 → 调用 `orders` → 返回 HTTP 响应；不直调 SQL。 |
| `orders` | 放应用用例、业务输入／结果、规则和错误；不导入 HTTP、pgx 或存储实现。规则若拆成独立包，不反向依赖用例。 |
| `orderpg` | 放 SQL、存储行和映射。可依赖 `orders` 的业务类型，不调用上层用例来编排，也不把数据库行返回给 HTTP 或其他业务包。 |

源码依赖是 `orderhttp → orders`、`orderpg → orders`，装配层依赖三者。运行时，`PlaceOrder` 经注入的 `OrderWriter` 调用 `orderpg` 实现。按[消费方定义接口](https://go.dev/wiki/CodeReviewComments#interfaces)，`orders` 只声明自己实际用到的方法；`orderpg` 的构造函数返回具体实现。不为每个 struct 预先配接口。

用例定义哪些操作要原子执行。若一次写入能力就能表达原子操作，适配器在同一事务执行；若必须由用例组织多步，可注入事务执行能力，向用例提供绑定在同一事务上的操作，而非传 `pgx.Tx`。两个独立提交不算原子写入，细节见 [PostgreSQL](postgres.md)。

## DDD 示例：取消订单

[领域划分指南](../common/domain-modeling.md)定义订单、库存、支付的语义和所有权。只演示订单状态规则：在 `internal/orders/order.go` 用普通 struct 和方法，状态及合法转换由业务包封装。示例省略构造、加载和订单行等字段。

```go
package orders

import "errors"

var ErrCannotCancel = errors.New("当前状态不允许取消订单")

type orderStatus uint8

const (
	awaitingShipment orderStatus = iota + 1
	shipped
	cancelled
)

type Order struct {
	id     string
	status orderStatus
}

// Cancel 返回是否实际发生状态转换。
func (o *Order) Cancel() (bool, error) {
	switch o.status {
	case awaitingShipment:
		o.status = cancelled
		return true, nil
	case cancelled:
		return false, nil
	default:
		return false, ErrCannotCancel
	}
}
```

`orderhttp` → `orders/cancel_order.go` → `Order.Cancel`。用例经注入的窄接口加载订单，只在发生转换时要求 `orderpg` 按版本条件写回。若存储在不同包，用显式重建函数和只读访问方法做映射，不导出字段给适配器任意改状态。业务包不导入 pgx，也不在 `Cancel` 里释放库存或退款。

## 跨包消费与可见性

- 其他业务包 MUST 只消费 `inventory` 等业务包明确支持的导出函数、方法和业务类型，不导入对方 handler、SQL 实现或存储行。`orders` 只需预留库存时，可以定义窄的 `StockReserver`，由装配层注入库存能力；若有循环就提升编排或重划所有权。库存检查与写入仍归库存；同库原子操作绑定一个事务，跨服务不共享事务对象。
- 服务级 `internal/` **不会**阻止同一服务里的业务包相互导入。先用未导出标识符和清晰的公开面；需要编译器保护某段域内子包时，再在该域下增加嵌套 `internal/`（例如 `orders/internal/pricing/`）。只有 `orders/` 路径树能导入它，`cmd/` 或相邻业务包不能绕过；若隐藏了适配器，也把该适配器的装配移到有权导入它的包内。规则见 [Go internal](https://pkg.go.dev/cmd/go#hdr-Internal_Directories)。
- 验证用例、适配器和装配能串起来；通过 `go list -deps` 检查业务包不依赖驱动与入站包。采用嵌套 `internal/` 时再测一次越界导入负例。测试选择见[验证指南](verification.md)。
