# TypeScript 入口

TypeScript 是核心专题，范围为 Node.js 服务、Fastify + Zod、Prisma（含迁移）。按官方文档与主流实践编写，版本敏感的实测结果见对应专题。NestJS、Express、Drizzle 等不在本批范围。

## 先核对项目事实

动代码前确认：实际 Node 版本、`package.json` 与锁文件、编译和模块模式、Web 框架、ORM、目标数据库版本及既有目录。存量项目优先兼容，不借规范升级依赖或重构无关模块。新项目与新模块的版本选择见 [编码基线](coding-style.md)。


## 按任务加载

每行只负责一个主题；多主题任务取并集，不默认全部加载。

| 任务或变化 | 参考 |
|---|---|
| 任何 TypeScript 代码的新增、修改或评审 | [编码基线](coding-style.md) |
| 新建项目、拆分模块、调整目录与依赖方向 | [项目结构](structure.md) |
| 配置项、环境变量、密钥 | [配置管理](config.md) |
| 日志初始化、格式、请求 ID、脱敏 | [日志](logging.md) |
| 阻塞调用、超时与重试、CPU 密集任务、未处理异常、停机 | [Node.js 运行时与并发](nodejs.md) |
| Fastify 路由、plugin、hooks、错误映射、生命周期 | [Fastify](fastify.md) |
| 输入输出 schema、字段强制转换、校验错误、OpenAPI | [Zod 校验](validation.md) |
| Prisma 建模、client、事务、查询、并发控制 | [Prisma](prisma.md) |
| 建表、改列、改约束、生产迁移、回滚策略 | [Prisma Migrate](migrate.md) |
| 选择测试、评审证据、配置 CI | [验证指南](verification.md) |

## 边界

- HTTP 契约设计（资源命名、分页、错误结构、兼容性）归 `yx-api-design`；表结构、索引与迁移策略归 `yx-database-design`，本目录只管它们在 TypeScript 中的实现方式。
- 前端页面与组件交由 `yx-frontend-architecture`；新项目初始化走 `yx-project-init`。
- 架构边界补读 [通用原则](../common/common.md)，可读性重构或命名补读 [简洁设计](../common/clean-design.md)。
