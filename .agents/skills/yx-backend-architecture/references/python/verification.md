# Python 验证指南

本文件只选择证据，不重新定义编码、结构、事务或路由规则：规则见 [编码基线](coding-style.md)、[项目结构](structure.md)、[FastAPI](fastapi.md)、[SQLAlchemy](sqlalchemy.md)、[Alembic](alembic.md) 与 [asyncio](asyncio.md)。不覆盖压测、部署环境验收与前端联调。小改动只检查相关行为；风险增大时按下文组合，表中链接按当前变化选择、不递归读取。

## 测试目录与约定

- 测试放独立 `tests/` 并按领域镜像，不放应用代码内；文件与函数以 `test_` 开头，共享夹具放 `conftest.py`（[pytest goodpractices](https://docs.pytest.org/en/stable/explanation/goodpractices.html)）。团队约定：测试只走公开入口（路由、service 函数、CLI），一个用例断言一个行为，理由是锁死内部实现的测试会阻碍合理重构。
- src 布局 SHOULD 配置 `--import-mode=importlib`：实测 pytest 9.2.0 默认模式下 `tests/orders/test_views.py` 与 `tests/devices/test_views.py` 同名即报 `import file mismatch`，importlib 模式通过（同上 goodpractices）。`strict = true` SHOULD 开启：实测 9.2.0 它等价于 `strict_config`、`strict_markers`、`strict_xfail`、`strict_parametrization_ids`，未注册标记与未知 ini 项直接报错、退出码 4；它不处理警告，警告转错误要另写 `filterwarnings = error`。

## 异步测试：插件二选一与夹具

- pytest-asyncio 1.5.0：`asyncio_mode = "auto"` 或逐个 `@pytest.mark.asyncio`，只支持 asyncio；SHOULD 同时设 `asyncio_default_fixture_loop_scope`，实测 1.5.0 未设时发 `PytestDeprecationWarning`，在 `filterwarnings = error` 下直接 `INTERNALERROR`（[pytest-asyncio](https://pypi.org/project/pytest-asyncio/)）。anyio 4.16 自带 pytest 插件：逐个 `@pytest.mark.anyio` 配 `anyio_backend` 夹具（默认 asyncio），ini 项 `anyio_mode = "auto"` 让所有异步测试免标记（[anyio 测试](https://anyio.readthedocs.io/en/stable/testing.html)）；FastAPI [官方文档](https://fastapi.tiangolo.com/advanced/async-tests/)用它。漏标记也漏 auto 的症状是 `requested an async fixture ... with no plugin or hook that handled it`（实测 9.2.0）。
- 一个项目 MUST 只启用一个插件的 auto 模式：实测两者同时开启时 pytest 只发 `PytestConfigWarning`（"may cause unexpected behavior"）而不报错，所以要靠配置评审把关。团队基线：推荐 anyio，理由：FastAPI 官方文档采用；anyio 已是 httpx、Starlette、FastAPI 的直接依赖（实测包元数据），无需额外插件；改 `anyio_backend` 参数化即可在 trio 上复跑。选 anyio 时的完整配置（选 pytest-asyncio 则把 `anyio_mode` 换成 `asyncio_mode = "auto"` 并加 `asyncio_default_fixture_loop_scope = "function"`）：

```toml
[tool.pytest.ini_options]
addopts = "--import-mode=importlib"
strict = true
anyio_mode = "auto"
```

- 事件循环作用域由插件决定：anyio 跟随 `anyio_backend` 夹具的 scope，pytest-asyncio 用 `loop_scope` 与 `asyncio_default_fixture_loop_scope`。引擎、连接池与事件循环的作用域 MUST 一致：实测作用域不匹配时两个插件都在 setup 阶段报 `ScopeMismatch`（session 级 `engine` 请求 function 级 `anyio_backend`），修正方式是把 `anyio_backend` 与 `engine` 提到同一 scope；驱动层跨循环复用连接的表现按所用驱动核实。团队约定：默认每测试一个循环与一个内存库，只有真实 PostgreSQL 建引擎昂贵时才把两者提到 session 级，测试间用外部事务回滚隔离，不共享 ORM 对象身份。`client` 夹具同理 function 级：`async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test")` 后 `yield`。`tests/conftest.py` 的外部事务夹具：

```python
from collections.abc import AsyncIterator

import pytest
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine

from shop.db import Base


@pytest.fixture
async def session() -> AsyncIterator[AsyncSession]:
    engine = create_async_engine("sqlite+aiosqlite://")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    conn = await engine.connect()
    tx = await conn.begin()
    try:
        yield AsyncSession(bind=conn, join_transaction_mode="create_savepoint")
    finally:
        await tx.rollback()
        await conn.close()
        await engine.dispose()
```

## 数据库测试

- 持久化测试 MUST 走真实引擎（内存 SQLite 或 CI 里的真实数据库服务），MUST NOT 用 Mock 替代 Session/事务：Mock 证明不了 SQL 可编译、约束生效与回滚发生。回滚证据要在事务外重读：实测 SQLAlchemy 2.1.9 在 `flush()` 抛 `IntegrityError` 后不回滚，同一 Session 继续查询抛 `PendingRollbackError`；上面夹具里测试内 `commit()` 只落在 savepoint，下一测试重读为空（实测两种插件下均通过）。
- SQLite 与 PostgreSQL 行为差异决定哪些用例必须上真实库：实测 SQLAlchemy 2.1.9 对 SQLite 方言直接丢弃 `FOR UPDATE`（PostgreSQL 才有行锁，[FOR UPDATE](https://www.postgresql.org/docs/current/sql-select.html#SQL-FOR-UPDATE-SHARE)），SQLite 的 `PRAGMA foreign_keys` 默认关闭、`LIKE` 不区分大小写（PostgreSQL 区分），`ilike` 被改写成 `lower() LIKE lower()`，JSONB 类型退化成普通列；隔离级别差异按所用版本核实（[SQLAlchemy SQLite 方言](https://docs.sqlalchemy.org/en/20/dialects/sqlite.html)）。团队约定：SQLite 内存库只用于纯 CRUD 与映射测试；锁、隔离级别、约束冲突、大小写语义与迁移升降级 MUST 在与生产同版本的 PostgreSQL 上跑（CI 用 service container），理由是 SQLite 通过不代表 PostgreSQL 通过，而生产数据问题代价最高。
- 测试查询 SHOULD 加 `raiseload("*")`：实测异步 Session 下访问未加载的关系抛 `MissingGreenlet`，raiseload 把它变成指向查询本身的 `InvalidRequestError`，并同样覆盖同步测试（[SQLAlchemy raiseload](https://docs.sqlalchemy.org/en/20/orm/loading_columns.html#raiseload)）。

## HTTP 层测试与证据边界

- 同步路径用 `TestClient(app)`；需要 lifespan 时写 `with TestClient(app) as client`，官方模板的 client 是模块级变量。实测 FastAPI 0.165：`with TestClient(app)` 触发 lifespan，裸 `AsyncClient(transport=ASGITransport(app))` 不触发；异步路径需要 lifespan 时用 `async with app.router.lifespan_context(app):` 包住（实测可行），或引入 `asgi-lifespan`（第三方，按所用版本核实）。
- 断言 500 响应时传 `TestClient(app, raise_server_exceptions=False)`，默认会把服务端异常直接抛进测试（[Starlette TestClient](https://github.com/encode/starlette/blob/master/docs/testclient.md)）。请求体校验失败默认 422，实测 FastAPI 0.165 每项含 `type`、`loc`、`msg`、`input`。实测 Starlette 1.10 的 TestClient 优先使用 httpx2，对 httpx 0.29 报弃用警告，这是客户端库换代提示，不是测试失败。覆盖率用 coverage.py 的 `[tool.coverage.run] source`（[coverage 配置](https://coverage.readthedocs.io/en/latest/config.html)）。
- 覆写 FastAPI 依赖用 `app.dependency_overrides[get_db] = fake_get_db`，并在夹具 teardown 里 `app.dependency_overrides.clear()`，实测不清理会泄漏到后续测试（[FastAPI 测试依赖](https://fastapi.tiangolo.com/advanced/testing-dependencies/)）。出站 HTTP 用 respx 拦截 httpx 传输层，不 monkeypatch 业务代码里的客户端函数：`@respx.mock` 下 `respx.post(url).mock(return_value=Response(204))`，断言 `route.called`（[respx](https://lundberg.github.io/respx/)，实测 respx 0.23.1）。只替换真正的外部边界（数据库、时钟、出站 HTTP），不替换被测 service。
- 实测 FastAPI 0.165：yield 依赖吞掉路由异常时，真实 uvicorn 下客户端收到 500，服务端只剩一条通用的 `FastAPIError: Response not awaited`、原始异常与堆栈全部丢失，而 TestClient 下异常仍会抛到调用方。因此异常处理中间件、访问日志、`def` 路由的线程池行为、流式响应时序、超时与优雅停机（见 [asyncio](asyncio.md)）MUST 起真实 uvicorn、用 httpx 打真实端口验证；ASGI 内存传输只证明应用层逻辑。Mock（`unittest.mock`、respx、`dependency_overrides`）证明代码对给定响应/异常的处理正确，不证明外部契约真实如此；mypy strict 证明标注一致，不证明 Pydantic 校验、数据库约束与外部 JSON 这些运行时事实；真实数据库执行证明 SQL 可编译、约束/隔离/回滚生效，不证明业务规则本身正确。纯领域行为用单元测试，绑定用实际框架链路，纯排版不新增镜像测试。

## 按风险挑选行为案例

| 变化 | 权威规范 | 应观察的结果 |
|---|---|---|
| 事务回滚 | [SQLAlchemy](sqlalchemy.md) | 第二步失败后事务外重读无部分提交；失败后同一 Session 不再复用 |
| 并发扣减 | [SQLAlchemy](sqlalchemy.md)、[通用原则](../common/common.md) | 并发扣最后一份库存最多一次成功且库存不负；在 PostgreSQL 而非 SQLite 上观察 |
| 幂等写入 | [FastAPI](fastapi.md) | 同幂等键重试或并发只产生一条业务记录，唯一约束兜底 |
| PATCH 缺失与 null | [FastAPI](fastapi.md) | 未传与显式 null 可区分，分别保持原值或按契约清空/拒绝 |
| 越权 | [FastAPI](fastapi.md) | 跨租户资源不可见或拒绝，可信范围不被请求体覆盖 |
| 懒加载 | [SQLAlchemy](sqlalchemy.md) | 未预加载的关系在异步 Session 下抛错，raiseload 把它定位到查询 |
| 迁移升降级 | [Alembic](alembic.md) | 目标库上 `upgrade head` → `downgrade` → `upgrade` 完成且数据符合预期 |
| 优雅停机 | [asyncio](asyncio.md) | 收到 SIGTERM 后不再接新请求，在途请求完成或超时，资源释放 |

## CI 命令清单

```bash
uv sync --locked --all-extras --dev   # 锁文件与 pyproject 不一致即失败
uv run ruff check .
uv run ruff format --check .
uv run mypy src
uv run pytest
```

GitHub Actions 用 astral-sh/setup-uv（固定版本、`enable-cache`，[uv GitHub 集成](https://docs.astral.sh/uv/guides/integration/github/)）；pre-commit 钩子 MUST 同时在 CI 跑 `pre-commit run --all-files`（[pre-commit](https://pre-commit.com/)）。团队约定：钩子只做本地快速反馈，CI 是唯一门禁，理由是钩子可被 `--no-verify` 跳过。收尾时检查未提交变更与调用方，说明实际执行的命令、结果与缺口，不为每次开发写长检查报告。
