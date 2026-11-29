# SQLAlchemy 2.x 异步

本文件是异步 ORM 用法与**事务边界的权威定义**，适用于请求处理、后台任务和脚本。不覆盖：表结构、索引与约束设计归 `yx-database-design`，迁移的生成与审阅见 [Alembic 迁移](alembic.md)，分层与文件落位见[项目结构](structure.md)。实测环境：SQLAlchemy 2.1.9、aiosqlite 0.22.1、Python 3.12.13；PostgreSQL 相关行为 MUST 在 PostgreSQL 上核实。官方依据为 [2.1 文档](https://docs.sqlalchemy.org/en/21/orm/extensions/asyncio.html)。

## 引擎与会话工厂

引擎与会话工厂在模块级各建一份（`core/database.py`），由装配处导入；MUST NOT 在请求或业务函数内临时创建。

- MUST `async_sessionmaker(engine, expire_on_commit=False)`。默认值 `True` 时 `commit()` 会让已加载对象过期，下次访问属性触发隐式 IO，异步下失败（[防止隐式 IO](https://docs.sqlalchemy.org/en/21/orm/extensions/asyncio.html#preventing-implicit-io-when-using-asyncsession)）。实测（2.1.9）：抛 `StatementError`，其 `__cause__` 为 `MissingGreenlet`——捕获时不要只认 `MissingGreenlet`。
- 应用退出前 `await engine.dispose()`，放在 lifespan（见 [FastAPI](fastapi.md)）。一个引擎只服务一个事件循环；测试里每个事件循环各建引擎，或改用 `NullPool`。
- 同步驱动与同步 Session MUST NOT 出现在 `async def` 调用链里，见 [asyncio](asyncio.md)。

```python
# core/database.py（settings 来自 core 的配置模块，见「配置管理」）
from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

engine = create_async_engine(settings.database_url, pool_pre_ping=True)
session_factory = async_sessionmaker(engine, expire_on_commit=False)


async def get_session() -> AsyncIterator[AsyncSession]:
    async with session_factory() as session:
        async with session.begin():
            yield session


SessionDep = Annotated[AsyncSession, Depends(get_session)]
```

## 事务边界

- 请求级事务由依赖持有（团队约定）：路由正常返回时提交，抛异常时回滚，请求结束即关闭。实测：成功路由的写入已提交，抛异常路由的写入未落库。service 函数接收 `session` 参数但 MUST NOT 自行 `commit()`，调用方因此可以组合多个 service 而不留下半成品。
- 需要分多段提交的后台任务、批处理用 `async with session_factory() as session:` 加显式 `await session.commit()`（[Session 基础](https://docs.sqlalchemy.org/en/21/orm/session_basics.html#when-do-i-construct-a-session-when-do-i-commit-it-and-when-do-i-close-it)）；MUST NOT 在同一请求里混用两种方式。
- `flush()` 失败或 `IntegrityError` 之后 Session 不可用，MUST `await session.rollback()` 后才能继续。实测：不回滚直接查询抛 `PendingRollbackError`。要在同一事务里跳过重复行用 `begin_nested()`（SAVEPOINT）；PostgreSQL 出错后整个事务会被中止（[FAQ](https://docs.sqlalchemy.org/en/21/faq/sessions.html#faq-session-rollback)）。
- MUST NOT 让一个 `AsyncSession` 跨并发任务共享：Session 是有状态的非并发对象，官方规定每个任务各建一个（[并发任务](https://docs.sqlalchemy.org/en/21/orm/extensions/asyncio.html#using-asyncsession-with-concurrent-tasks)）。实测（2.1.9 + aiosqlite）：并发查询**可能不报错**，但另一任务的 `rollback()` 会静默丢弃本任务未提交的改动——风险在数据层面，不会以异常暴露。

## 声明式模型

- 用 2.0 风格：`class Base(DeclarativeBase)`、`Mapped[T]` 与 `mapped_column()`；`Optional[T]` 映射为可空列，其余 NOT NULL（[声明式映射](https://docs.sqlalchemy.org/en/21/orm/declarative_styles.html)）。
- SHOULD 在 `Base.metadata` 上定义 `naming_convention`，写法与实测收益见 [Alembic 迁移](alembic.md)。
- CHECK、UNIQUE、外键等表级约束写在 `__table_args__` 并显式命名。实测（Alembic 1.20.1）：写进 `mapped_column(...)` 的列级 CHECK 会被 autogenerate 的 `create_table` 丢弃。
- `__tablename__` 用单数还是复数是团队约定，全仓统一即可；官方没有规定。

## 关系加载

- 访问关系属性前 MUST 显式预加载。实测：未预加载直接访问抛 `StatementError`（cause 为 `MissingGreenlet`）。一对多与多对多用 `selectinload(Item.tags)`，官方称通常最佳；多对一用 `joinedload(Order.customer)`，实测不需要 `.unique()`。
- 集合 MUST NOT 用 `joinedload`，除非同时调用 `.unique()`（实测：不加时抛 `InvalidRequestError`），且它 MUST NOT 与 `with_for_update` 同用；`subqueryload` 已标为 legacy（[加载策略](https://docs.sqlalchemy.org/en/21/orm/queryguide/relationships.html#what-kind-of-loading-to-use)）。
- 小而总是要用的集合 MAY 在映射级设 `lazy="selectin"`；其余保持默认 `select`，测试里用 `raiseload("*")` 拦截意外懒加载（实测抛 `InvalidRequestError`）。
- MUST NOT 在响应序列化阶段触发加载：在 Session 仍打开的 service 里把 ORM 对象转换成输出模型再返回。

## 并发控制

- 乐观锁：`__mapper_args__ = {"version_id_col": version}`，该列 MUST NOT NULL；UPDATE 带旧版本条件，命中 0 行抛 `StaleDataError`（实测）。它只保护 ORM flush，批量 update / delete 不受保护（[版本计数](https://docs.sqlalchemy.org/en/21/orm/versioning.html)）。冲突后重读状态、重新判定业务规则，不盲目重放。
- 悲观锁：`with_for_update()` 是方言特性。实测：SQLite 生成的 SQL 没有 `FOR UPDATE`，PostgreSQL 才有；`nowait`、`skip_locked` 按方言核实（[Select.with_for_update](https://docs.sqlalchemy.org/en/21/core/selectable.html#sqlalchemy.sql.expression.Select.with_for_update)）。
- 唯一性靠数据库唯一约束兜底并处理 `IntegrityError`，不要用“先查再插”防重。

## JSON 列与连接池

- JSON 列原地修改普通 `dict` 不会发 UPDATE（实测：只有带变更追踪的列被写入）。用 `MutableDict.as_mutable(JSON)`，或整体重新赋值、`flag_modified()`（[JSON 类型](https://docs.sqlalchemy.org/en/21/core/type_basics.html#sqlalchemy.types.JSON)）。
- SHOULD 常开 `pool_pre_ping=True`；默认 `pool_size=5`、`max_overflow=10`、`pool_timeout=30`、`pool_recycle=-1`（实测 2.1.9），`pool_size` 按 PostgreSQL `max_connections` 除以 worker 数规划，`pool_recycle` 略小于服务端空闲超时（[连接池](https://docs.sqlalchemy.org/en/21/core/pooling.html)）。fork 出的子进程 MUST NOT 复用父进程连接，在初始化器里 `engine.dispose(close=False)`。

## ORM 转 Pydantic

输出模型开启 `from_attributes=True`（`ConfigDict`），在 service 里 `Model.model_validate(obj)`。输出模型 MUST 保持无环：实测双向引用的模型校验报 `recursion_loop`（[Pydantic 模型](https://docs.pydantic.dev/latest/concepts/models/#arbitrary-class-instances)）。字段只声明已加载的属性；输入、输出与持久化模型的分工见[项目结构](structure.md)。

## 执行检查

用真实数据库执行来验证：回滚后重读确认没有部分写入；并发改同一行确认 `StaleDataError` 或锁行为符合预期；测试里加 `raiseload("*")`。PostgreSQL 上的锁与 JSON 行为 MUST 在 PostgreSQL 上验证，不用 SQLite 结果代替；证据选择见[验证指南](verification.md)。
