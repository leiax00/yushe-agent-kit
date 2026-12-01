# Go 后端入口

Go 核心专题以标准库 `net/http`、`context`、`log/slog` 和 PostgreSQL/pgx 为示范；版本与工具链选择见[编码基线](coding-style.md)。先核对目标项目的 `go.mod`、工具链、框架、驱动、数据库和迁移历史。保留存量选型，不为套用模板而迁移框架、ORM 或目录。

## 按任务加载

每行一个主题。Go 代码变更先读编码基线，多主题取并集，不全量加载。

| 任务或变化 | 参考 |
|---|---|
| 新增、修改或评审 Go 代码 | [编码基线](coding-style.md) |
| 单服务、同仓多服务、monorepo 或 module 拆分 | [项目结构](structure.md) |
| 服务内包职责、导入方向、接口与依赖装配 | [包分层](packages.md) |
| 启动参数、环境变量、配置校验 | [配置管理](config.md) |
| slog、字段、关联 ID、脱敏 | [结构化日志](logging.md) |
| context、并发上限、取消、出站与停机 | [并发与生命周期](concurrency.md) |
| 路由、JSON 绑定、鉴权与错误映射 | [HTTP](http.md) |
| pgx、连接池、SQL、事务和并发写入 | [PostgreSQL](postgres.md) |
| SQL 迁移、部署、失败恢复 | [迁移](migrations.md) |
| 测试、race、fuzz、集成证据 | [验证指南](verification.md) |

## 边界

- 公共 HTTP 契约归 `yx-api-design`；表设计、索引与数据库演进策略归 `yx-database-design`。这里只写 Go 实现方式。
- 需要跨语言架构或可读性原则时，按需读[通用原则](../common/common.md)或[简洁设计](../common/clean-design.md)。
