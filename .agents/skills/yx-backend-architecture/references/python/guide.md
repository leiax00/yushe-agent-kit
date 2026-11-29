# Python 入口

Python 是核心专题：按官方文档与主流社区实践编写，行为敏感的规则在 Python 3.12、FastAPI 0.165、SQLAlchemy 2.1、Alembic 1.20 上实测并标注了版本；Django、Flask 等未覆盖的框架不在范围内，出现实际项目时再按同一模式新增指南。跨语言原则不在本目录重复：架构边界读 [通用原则](../common/common.md)，可读性重构、命名与模式选择读 [简洁设计](../common/clean-design.md)。

## 先核对项目事实

动代码前确认：`pyproject.toml` 的 `requires-python` 与依赖范围、锁文件类型、实际 Python 版本、Web 框架与 ORM 的版本、同步还是异步栈、既有目录布局。项目既有约定与本基线冲突时说明具体位置与迁移影响，不静默改写；新项目与新模块按基线执行，存量项目改到哪个模块补哪个。

## 默认基线

新项目的一句话基线，细则在对应专题：Python 3.11 起步、3.13 以上为宜；uv 与 `uv.lock`；ruff 负责格式化与 lint；mypy strict；pytest 加 anyio；按业务领域分包；pydantic-settings；日志以标准库 logging 为主、structlog 包裹；FastAPI 与 Pydantic v2；SQLAlchemy 异步 Session 加 Alembic。

## 按任务加载

每行只负责一个主题；多主题任务取并集，不默认全部加载。

| 任务或变化 | 参考 |
|---|---|
| 任何 Python 代码的新增、修改或评审 | [编码基线](coding-style.md) |
| 新建项目、拆分模块、调整包与依赖方向 | [项目结构](structure.md) |
| 配置项、环境变量、密钥 | [配置管理](config.md) |
| 日志初始化、格式、请求 ID、脱敏 | [日志](logging.md) |
| 异步任务、阻塞调用、超时与重试、消息队列、停机 | [asyncio 并发与外部调用](asyncio.md) |
| FastAPI 路由、依赖、请求响应模型、异常映射、lifespan | [FastAPI 与 Pydantic](fastapi.md) |
| Session、事务边界、关系加载、ORM 模型、并发控制 | [SQLAlchemy](sqlalchemy.md) |
| 建表、改列、改约束、数据迁移 | [Alembic](alembic.md) |
| 选择测试、评审证据、配置 CI | [验证指南](verification.md) |

## 边界

- HTTP 契约设计（资源命名、分页、错误结构、兼容性）归 `yx-api-design`；表结构、索引与迁移策略归 `yx-database-design`，本目录只管它们在 Python 中的实现方式。
- 前端页面与组件交由 `yx-frontend-architecture`；新项目初始化走 `yx-project-init`。
- 写框架行为前核对项目所用版本。专题标注的实测版本之后若有变化，以官方文档与新的实测为准并更新专题，不沿用旧断言。
