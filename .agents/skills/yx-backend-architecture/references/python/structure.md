# Python 项目结构与模块边界

本文件是 Python 后端服务分包方式、分层深度、模型分工、模块公开面与目录布局的权威定义。不覆盖：排版与命名见[编码基线](coding-style.md)，配置与日志的写法见[配置管理](config.md)与[日志](logging.md)，事务边界与 Session 生命周期见 [SQLAlchemy](sqlalchemy.md)，路由与响应模型细节见 [FastAPI](fastapi.md)，迁移目录的用法见 [Alembic](alembic.md)。跨语言的模块与依赖原则见[通用原则](../common/common.md)，模式取舍见[简洁设计](../common/clean-design.md)，本文只引用不重复。

## 架构基线

SHOULD 采用按业务领域分包的模块化单体：先在单进程内划清领域边界，确有独立部署或复用需求时再拆包、拆服务。先核对 `pyproject.toml`、`requires-python` 与现有目录；新增模块采用本约定，存量模块局部修改保持兼容，必要偏离说明位置与影响，不扩大重构范围。

## 分包方式

- 两个以上业务领域 SHOULD 按领域分包：每个领域一个包，内含 `router.py`、`schemas.py`、`models.py`、`service.py`、`dependencies.py`、`exceptions.py`，按需建立，MUST NOT 预建空文件。“两个以上”是团队约定的阈值，来源只区分单领域与多领域；依据 [fastapi-best-practices](https://github.com/zhanymkanov/fastapi-best-practices) 与 Netflix Dispatch 的 `src/dispatch/<领域>/{models,service,views}.py`（[仓库](https://github.com/Netflix/dispatch)）。理由：领域数增长后从按层迁到按领域的成本，远高于反向。
- 单领域的小服务 MAY 按技术层组织（`api/`、`crud.py`、`models.py`），FastAPI [官方模板](https://github.com/fastapi/full-stack-fastapi-template/tree/master/backend/app)即此布局；多领域服务 SHOULD NOT 用全局的 `routers/`、`services/`、`models/` 按技术层横切。
- `main.py` 在包根，只做应用装配与 `include_router`；路由用 `APIRouter` 按资源拆分，`prefix` MUST NOT 以 `/` 结尾（[Bigger Applications](https://fastapi.tiangolo.com/tutorial/bigger-applications/)）。

## 默认项目结构

示例只表示职责位置，不要求建全。

```text
# 小型服务（单领域）
orders-api/
├── pyproject.toml
├── src/orders_api/
│   ├── main.py                 # 应用装配、include_router
│   ├── core/                   # 横切设施
│   ├── api/
│   │   ├── deps.py             # Session、当前用户等依赖
│   │   └── routes/items.py
│   ├── crud.py
│   └── models.py
├── migrations/                 # 位置与命名见 Alembic
└── tests/

# 中型服务（多领域）
shop/
├── pyproject.toml
├── src/shop/
│   ├── main.py
│   ├── core/                   # BaseSettings、engine 与 session 工厂、异常基类、分页
│   ├── orders/
│   │   ├── router.py
│   │   ├── schemas.py          # 请求 / 响应模型
│   │   ├── models.py           # SQLAlchemy 持久化模型
│   │   ├── service.py
│   │   ├── dependencies.py     # 领域专属依赖，按需
│   │   └── exceptions.py       # 领域异常，按需
│   └── devices/                # 文件同上，按需建立
├── migrations/
└── tests/
    ├── orders/
    └── devices/
```

多包 monorepo（多个服务与共享库同仓）的目录、编排层与版本线见 yx-project-init 的多单元组织参考，本文不重复。

## 分层深度

- 默认三层：路由 → `service` → SQLAlchemy 模型。路由只做 HTTP 事（解析输入、认证上下文、状态码、响应模型），`service` 承载业务规则，数据访问直接用 Session 与模型。
- `service` 写成纯函数，`session` 作为显式参数；MUST NOT 把 service 类注册为 FastAPI 依赖。fastapi-best-practices 在模块级直接调用 service，官方模板的路由直接调用 `crud` 函数，两者都不这样做。
- 简单 CRUD MAY 让路由直接使用 Session，[官方 SQL 教程](https://fastapi.tiangolo.com/tutorial/sql-databases/)即如此；编排逻辑开始渗入路由时再引入 `service.py`（[Service Layer](https://www.cosmicpython.com/book/chapter_04_service_layer.html)）。
- 团队约定：不预设 repository 与 Unit of Work，只有出现复杂业务不变量，或同一编排要被 HTTP、消息队列、定时任务等多个入口复用时才增加。理由：cosmicpython 作者自述其四层加 UoW 的示例“加一个字段要改 15 个文件”（[So Many Layers](https://www.cosmicpython.com/blog/2020-08-13-so-many-layers.html)）。事务边界由谁持有见 [SQLAlchemy](sqlalchemy.md)。

## 模型分工

- Pydantic 只守 API 边界：请求 / 响应模型写在 `schemas.py`，持久化模型写在 `models.py`；输入、输出、持久化三类 MUST 分离，字段用 `XxxBase` 继承复用，不重复声明（见 [Extra Models](https://fastapi.tiangolo.com/tutorial/extra-models/)）。
- 需要领域对象时用 dataclass 或 attrs。实测 Pydantic 2.14.4：`validate_assignment` 默认关闭，构造后给 `int` 字段赋字符串不报错，所以它不能充当始终合法的可变领域对象；attrs 官方也列了把 Pydantic 放进业务层的代价（[Why not…?](https://www.attrs.org/en/stable/why.html)）。
- 响应模型与校验器的用法见 [FastAPI](fastapi.md)。

## 公开面与依赖方向

- 团队约定：领域包的 `__init__.py` 留空，跨领域用显式模块名导入，如 `from shop.orders import service as order_service`；导入对方领域内部的深路径是反模式（fastapi-best-practices）。理由：Dispatch 的 `incident` 领域包与官方模板的领域包都是空的 `__init__.py`，塞入代码反而拖慢整条导入链（[Hitchhiker's Guide](https://docs.python-guide.org/writing/structure/)）；PEP 8 虽建议声明 `__all__`，此处只对确有再导出的包要求。
- MUST NOT `import *`（[PEP 8](https://peps.python.org/pep-0008/#imports)）。确需在包级再导出时 MUST 声明 `__all__`：实测 ruff 0.17.6 对未列入 `__all__` 的再导出报 `F401`；`__all__` 只约束 `from 包 import *`（[Python 教程](https://docs.python.org/3/tutorial/modules.html#importing-from-a-package)）。
- 内部模块用单下划线前缀；父命名空间已标为内部，则其子项皆内部。
- 依赖 MUST 单向：入口（路由、消费者）→ service → 模型与抽象端口。团队约定：领域之间只经对方的 `service` 或 `schemas` 交互，不直接使用对方的持久化模型。
- 配置只在装配处（`main.py`、`core/`）导入并注入，业务代码不全局读取 settings，写法见[配置管理](config.md)。
- `core/` 只放横切设施：`BaseSettings`、engine 与 session 工厂、异常基类、分页。MUST NOT 放业务规则；领域专属的配置项、常量与异常类留在领域包内。

## 布局与测试

- 库 MUST 用 src 布局。服务 SHOULD 用 src 布局，这是团队约定，理由：避免误导入开发副本，测试导入也更稳定，与 PyPA 列出的收益一致（[src layout vs flat layout](https://packaging.python.org/en/latest/discussions/src-layout-vs-flat-layout/)）；代价是必须可编辑安装：实测 uv 0.11.12 的项目默认如此，包从 `src/` 导入而不是 site-packages 里的副本。官方模板用扁平 `app/`，属可接受的既有形态，不为此迁移存量项目。
- 测试放独立 `tests/` 并按领域镜像；SHOULD 固定 pytest 的 `--import-mode=importlib`：实测默认模式下两个子目录里的同名测试文件会报 `import file mismatch`，importlib 模式通过（[pytest goodpractices](https://docs.pytest.org/en/stable/explanation/goodpractices.html)）。用例怎么写见[验证指南](verification.md)。

## 无 Web 框架的 asyncio 服务

同一结构照用，把“路由”换成“入口”：入口层（WebSocket 处理器、队列消费者）→ 编排（`service`）→ 提供方与适配器（`providers/`、外部系统的客户端），模型与 schemas 仍各自成文件，`main.py` 负责装配与生命周期。连接、任务与取消的生命周期见 [asyncio](asyncio.md)。
