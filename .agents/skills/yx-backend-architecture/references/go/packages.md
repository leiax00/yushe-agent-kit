# Go 服务内部包分层

本篇定义包的职责与导入方向；服务、module 和仓库的布局见[项目结构](structure.md)。下表描述的是**职责**，不是每项都要建一个目录。

| 职责 | 建议位置 | 放什么，不放什么 |
|---|---|---|
| 启动与装配 | `cmd/order-api/main.go` | 读配置、建连接池、装配路由与用例、管理启动停机；不写业务判断 |
| 入站适配 | `internal/httpapi`、按需 `internal/worker` | 解析 HTTP / 消息、调用用例、投影输出与映射错误；不在 handler 里编排 SQL 或维护业务不变量 |
| 应用用例 | `internal/orders` 中的 `service.go` / `place_order.go` | 协调步骤、决定事务覆盖的原子范围、调用业务类型与所需依赖；不认识 `http.Request`、`pgx.Tx` 或生成的 SQL 类型 |
| 领域规则 | 初期仍在 `internal/orders`，如 `order.go`、`errors.go` | 状态转换、业务类型与错误；不依赖 HTTP、SQL 或配置读取。规则独立复杂时 MAY 拆小包，不预建空 `domain/` |
| 出站适配 | `internal/postgres`，按需 `internal/paymentclient` | SQL、行映射、驱动错误翻译、外部 API 细节；不决定业务流程或响应状态码 |

## 导入方向与实际装配

```text
main ──→ httpapi ──→ orders
  ├────────────────→ orders
  └────→ postgres ─→ orders（使用用例定义的类型／实现接口）
```

- 图是**源码导入方向**，不是运行时调用顺序。运行时可由 `orders.Service` 调用 `postgres` 的实现，但 `orders` 不导入 `postgres`：`orders` 按 [消费方接口原则](https://go.dev/wiki/CodeReviewComments#interfaces) 声明所需的 `OrderWriter`，`postgres.NewOrderWriter(pool)` 返回具体实现，`main` 把实现传给 `orders.NewService(writer)`。
- 下单扣库存并写订单：若这是一个原子能力，接口可直接表达 `Place(ctx, input)`，适配器在同一个事务中完成。如果用例需要在读取后应用规则、再协调多步写入，可定义消费方的事务执行接口，将限定在事务内的操作交给用例；不要暴露 pgx 类型，也不要调用两个会各自提交的写入方法来冒充原子操作。事务细节见 [PostgreSQL](postgres.md)。
- 边界类型就近归属：请求／响应 DTO 归入站包，业务输入、结果和错误归能力包，数据库行类型及生成代码归出站包。跨领域只导入对方有意公开的能力；若形成互相导入，抽出上层编排或重新划定能力归属，不把双方逻辑塞进 `common`。

## 随规模拆包

- 单一简单能力：`orders` 同包放用例、类型和错误，按文件区分；不要照搬 `controller/service/repository/model` 四个同名平铺目录。规模很小时可少一层，前提是协议、规则和存储的职责仍清楚且能分别验证。
- 多领域单服务：先按能力分 `orders`、`inventory` 等包；共享路由与连接装配仍留边界上。某个领域的 HTTP 或 SQL 文件增多时再按领域拆适配包或子包；Go 子目录是独立包，不因名字嵌套而自动获得私有访问权。
- 多服务：先按[项目结构](structure.md)划服务自己的 `internal/`，之后才在内部划能力包。只提取已有实际消费者、所有权清楚的公共能力；服务私有 DTO、SQL、配置与迁移不随意放进共享包。

验收：能从入口跟到用例和适配器；`go list -deps` 看不到能力包依赖入站或实际驱动；`go test ./...` 通过，且尝试越界导入服务私有 `internal` 时被拒绝。接口与测试选择见[验证](verification.md)。
