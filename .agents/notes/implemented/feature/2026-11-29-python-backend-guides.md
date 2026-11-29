# yx-backend-architecture：Python 从基础指南扩为核心专题

> 状态：implemented ｜ 提出于 2026-11-29

## 背景

- 后端 skill 里 Python 入口只有 9 行原则性提示，自述"基础指南"；Java 已有 14 份专题。用户要求先完善 Python。
- 用户已定：目标栈为 asyncio 服务、FastAPI + Pydantic、SQLAlchemy；范围是核心专题一批。
- **设计依据是业界最佳实践，不是本地项目现状**：规则以官方文档与主流社区实践为准并注明来源；本地项目（`weAiAgents` 下的 asyncio 服务与 uv 库）只用于检查新约定是否可迁移。
- 调研覆盖六个专题，均实际打开官方文档、官方模板与广为采用的社区指南；行为敏感的规则在临时 uv 工程里实测，文档描述与实测不符时以实测为准并注明版本。

## 决策

1. **文件布局**：`references/python/` 下 `guide.md` 只做路由；专题为编码基线、项目结构与模块边界、配置、日志、asyncio 并发与外部调用、FastAPI 与 Pydantic、SQLAlchemy、Alembic、验证指南各一文件。Alembic 独立成文：迁移是独立于查询的任务触发点，且实测结论较多；配置与日志统稿时由合并的一文拆开：两者触发点不同，合并时示例代码把文件撑到 126 行。
2. **Python 版本**：新项目 MUST `requires-python >= 3.11`（3.10 已于 2026-10 停止维护），SHOULD 3.13 以上；存量 3.10 项目不强制升级，指南写法保证 3.11 可运行，3.12+ 语法单独标注。
3. **工具链**：`pyproject.toml` 为单一事实来源，`uv.lock` 入库，开发依赖放 PEP 735 `[dependency-groups]`，`requirements.txt` 仅作导出；ruff 同时负责格式化与 lint；mypy `strict`（pyright strict 为替代），发布的库带 `py.typed`；pytest 启用 `strict` 与 `--import-mode=importlib`，异步测试用 anyio 插件（与 pytest-asyncio 二选一）。
4. **结构**：两个以上业务领域按领域分包，默认三层（路由 → service 纯函数 → SQLAlchemy 模型），不预设 repository 与 Unit of Work；Pydantic 只守 API 边界，输入 / 输出 / 持久化模型分离；库 MUST 用 src 布局，服务 SHOULD 用 src 布局（团队约定）。
5. **配置**：pydantic-settings 强类型并在启动时校验，必填项不给默认值；密钥只走环境变量或 `secrets_dir`，提交 `.env.example`、忽略 `.env`；非开发环境启动时拒绝示例密钥。
6. **日志**：库 MUST 只用标准库 `logging` 且不添加 handler；应用层统一配置一次并输出到标准输出，SHOULD 用 structlog 包裹标准库后端；接管 `uvicorn.*`；请求 ID 用 contextvars；生产 MUST 关闭会回显变量值的诊断。loguru 不作推荐（依赖全局 logger，与"库不配置日志"冲突）。
7. **asyncio**：阻塞调用隔离到 `to_thread` 或进程池；默认 `TaskGroup`；不吞 `CancelledError`；队列设 `maxsize`；httpx 复用客户端、显式超时、只重试幂等操作。
8. **FastAPI**：按 I/O 库能力选 `def` 或 `async def`；用 `lifespan`；路由按领域拆分并带版本前缀；依赖退出代码必须重新抛出异常；默认不做响应包裹，用 HTTP 状态码加 `detail`（团队约定，契约设计归 yx-api-design）。
9. **SQLAlchemy 与 Alembic**：新项目默认 `AsyncSession`（团队约定，官方模板用同步 Session）；请求级事务由依赖持有，service 不提交；命名约定 MUST 定义，表级约束写在 `__table_args__`；autogenerate 只是草稿，必须审阅并测试降级。
10. **适用范围**：新项目与新模块 MUST 遵守；存量项目不要求一次性回补，改到哪个模块补哪个；不自动升级依赖或 Python 版本。
11. **事务、异常映射、测试证据各有唯一权威**：事务边界在 SQLAlchemy 专题，HTTP 错误映射在 FastAPI 专题，证据选择在验证指南；其他文件只留指针。

## 放弃的替代方案

- 对齐 Java 全量专题：枚举 / 常量、record 与 class 之争等主题在 Python 没有对应物或没有真实场景，容易写成空泛规则。
- 写 Django 指南：没有实际项目，按编写规范"先有实际适用场景"暂缓。
- 以 loguru 作应用日志默认：与"库不配置日志"的业界原则冲突，且默认开启会泄露变量值的诊断。
- 新项目默认同步 Session 与 `def` 路由：与官方模板一致、部署简单，但放弃异步 I/O 的并发能力；保留为存量项目的可行选项。
- 扁平 `app/` 布局：官方模板如此，但 src 布局能避免误用开发副本，测试导入更稳。
- 严格沿用现有做法：`requirements.txt` 无锁、无测试、密钥文件未忽略正是要解决的问题。

## 后果

- SKILL.md 的 Python 段由一句话改为按任务路由；README 技能表、architecture.md 的成熟度描述同步；yx-project-init 的 Python 基线小节改为指向新专题，不重复定义。
- 存量 Python 项目下次改动时会被提示与新基线的差距（无测试、无 lint、无锁文件、日志与密钥处理），按第 10 条渐进处理。
- 若干条规则与官方文档描述不一致处按实测书写并标注版本，库升级后需要复测，见"实测记录"。

## 实测记录（2026-11-29）

环境：Python 3.12.13、uv 0.11.12、FastAPI 0.165.0、Starlette 1.10.0、Pydantic 2.14.4、pydantic-settings 2.16.3、SQLAlchemy 2.1.9、Alembic 1.20.1、httpx 0.29.0、structlog 26.1.0、loguru 0.8.0、uvicorn 0.55.0、pytest 9.2.0、anyio 4.16.0、ruff 0.17.6、mypy 2.4.1、SQLite。

与文档描述不一致或文档未明说的结果：

- FastAPI 0.165 + OpenAPI 3.1：同一模型既作输入又作输出时，没有生成文档所述的 `-Input` / `-Output` 拆分，`separate_input_output_schemas` 取任何值都只有一个模式。
- SQLAlchemy 2.1：`expire_on_commit` 默认 True 时提交后访问属性抛 `StatementError`，`MissingGreenlet` 是它的 cause。
- SQLite 上 `with_for_update()` 不生成 `FOR UPDATE`，PostgreSQL 方言才有。
- 写进 `mapped_column(...)` 的列级 CHECK 会被 Alembic autogenerate 的 `create_table` 丢弃；写在 `__table_args__` 才会输出。
- autogenerate 把列改名识别成加列加删列；CHECK 引用旧列名时升级失败（`no such column`）。
- 无名 CHECK 在批模式重建后丢失，仅有 `UserWarning`；匿名 UNIQUE 的删除检测不到，有命名约定才检出 `remove_constraint`；删除带匿名 UNIQUE 的列报 `Constraint must have a name`。
- 传入完整约束名未用 `op.f()` 包裹时会被再套一次命名约定（找不到 `ck_team_ck_team_non_empty`）。
- 外键开关开启且子表有数据时，批模式重建被引用表报 `FOREIGN KEY constraint failed`；子表为空时成功。
- yield 依赖吞掉异常：真实 uvicorn 下客户端 500，服务端只剩一条通用的 `FastAPIError: Response not awaited`，原始异常与堆栈丢失；TestClient 下异常仍会抛到调用方，二者表现不同。
- 协程吞掉 `CancelledError`：在 `asyncio.timeout()` 里时不抛异常、静默返回，离开 `with` 时取消计数已被 `uncancel()` 归零；被 `task.cancel()` 直接取消时任务以正常结果完成且 `cancelling()` 残留为 1。（首次测量把该实验与 TaskGroup 实验放在同一任务里，残留计数来自前者，单独重跑后纠正。）
- `def` 路由共享线程池，同时最多 40 个请求。
- `create_task` 不保存引用导致任务被回收：在 3.12 上两种构造均未复现，按官方文档的要求写规则并标注"未复现"。
- loguru `diagnose=True` 只回显出错行上出现的变量；官方关于泄露的提醒成立，但用例必须让出错行引用变量才能复现。
- 环境相关问题（不写入通用规则）：httpx 0.29 在 `trust_env=True` 时解析不了 `NO_PROXY` 里的 `[::1]`；Starlette 1.10 的 `TestClient` 对 `httpx` 报弃用并建议 `httpx2`。

## 验收标准

- 每个专题一文件、约 100 行以内、相对链接有效、RFC 2119 强度、标注来源与实测版本；团队约定与业界共识分开。
- 路由验收：改 FastAPI 端点 → fastapi + verification，涉及会话再读 sqlalchemy；写 aio-pika 消费者 → asyncio；写迁移 → alembic；纯重命名 → clean-design，不读框架专题。
- 文中代码示例在实测工程中可运行；与实测不符的文档描述不写成断言。
