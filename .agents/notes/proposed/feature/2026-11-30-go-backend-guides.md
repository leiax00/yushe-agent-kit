# yx-backend-architecture：Go 核心专题

> 状态：proposed ｜ 提出于 2026-11-30

## 背景

Go 原有入口只有原则提示。沿用 [TypeScript 专题的版本策略](../../implemented/feature/2026-11-29-typescript-backend-guides.md)：技能写选择与验证方法，项目固定版本，实测注明版本；不强制升级存量项目。

## 决策与取舍

- 标准库优先：编码与工具链、包结构、配置、结构化日志、并发、HTTP、验证各有按需入口。现代 `net/http` 足以示范基础路由与生命周期，无需为文档默认引入 Gin、Echo 或框架式 DI；存量项目保留已有栈。
- 用 PostgreSQL、pgx 和显式 SQL 示范事务及连接池；goose 作为 SQL 迁移参考。sqlc 在手写映射重复时再评估，不把代码生成变成门槛；不为统一换掉已有 `database/sql` 或 ORM。
- 接口契约、数据库建模与演进策略继续由 API / 数据库技能定义。本专题只写 Go 中的落地和行为证据。
- 仓库、部署单元与 module 是三个独立边界；项目结构专题给出单服务、同仓单 module 多服务与多 module monorepo 的目录示例。包分层独立成篇，按职责与源码导入方向拆分，不规定每层必须有独立目录。

## 实测证据

- Go 1.27.4：运行 `go vet`、`go test -race -count=1` 和 `go build`；配置用例覆盖未设置、显式空值、非法及有效时长，另核对 `slog` 关联字段和已取消 context 的记录、typed nil 与 `errors.As`。
- HTTP 与并发在 Go 1.26.4 / 1.27.4 复测，分别使用 Recorder 和真实回环连接。`Shutdown` 到期不会主动取消仍在运行的 handler；随后 `Close` 可关闭普通连接，但不管理已 hijack 的连接。两类结果均不外推为生产部署证据。

- PostgreSQL 18.7、pgx v5.13.0、Go 1.27.4：真实数据库验证事务提交与回滚、取消后显式清理和连接复用、并发库存扣减。goose v3.30.2 验证带数据升级、重复运行、可逆索引迁移及失败情况下事务与非事务迁移的差异。未覆盖生产滚动发布、多实例迁移锁与大表 DDL 性能。

- 布局探针（Go 1.27.4）：同 module 内订单入口可导入自己的 `internal`，同仓设备服务越界导入被拒；无根 module 的 workspace 可按成员测试，但根 `go test ./...` 失败；两个示例成员在 `GOWORK=off` 下均可单独编译。

## 验收

- 改 HTTP 绑定只读编码基线与 HTTP 专题；改事务或迁移加载各自专题；纯前端变更不加载 Go。
- 在独立临时工程验证涉及版本的行为，HTTP 注入、真实端口与 PostgreSQL 测试分开记录，不将其视为部署验收。
