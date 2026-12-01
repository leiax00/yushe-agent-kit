# 未发布

## 新增

- `yx-backend-architecture` 新增领域划分与轻量 DDD 指南：从业务语言、规则和数据所有权识别限界上下文，用取消订单演示跨上下文协作，以及 Python、TypeScript、Go 各自的领域建模写法。

- `/yx-project-init` 初始化单服务、库、App 或混合 monorepo。首选手动调用；明确要求在指定目标实际建项目时也可自动加载。写入前先检查目录、列出计划；已有团队规则或技能冲突时停止，不覆盖。初始化不发版。
- `yx-release` 应用商店型发版参考：发 App 的版本语义（版本号 + build 号，商店提交不可复用、不可回滚）、独立版本线与 `mobile/vX.Y.Z` tag、渠道流程（构建 → 内测 → 商店提交 → 核验）、商店文案取自发版记录的变更记录、升级路径写最低系统版本与服务端兼容窗口

## 修复

## 优化

- `yx-backend-architecture` 为 Java、Python、TypeScript 和 Go 统一文件与函数行数的评审建议，明确计数口径和合理超限的处理方式；补充 Python 同模块多类的内聚规则。

- `yx-backend-architecture` 补充 FastAPI 业务包、Fastify 功能插件和 Go 能力包各自的默认布局与规模增长后的拆分路径，明确对象归属和跨模块调用边界，不要求存量项目全量迁移。

- `yx-backend-architecture` 将 Go 扩为按任务加载的核心专题，以标准库 HTTP、并发与结构化日志、PostgreSQL 数据访问与迁移为示范，不要求存量项目换栈。

- `yx-backend-architecture` 将 TypeScript 扩为按任务加载的核心专题，覆盖 Node.js 服务、Fastify + Zod、Prisma 与迁移；新项目优先选择彼此兼容的较新稳定版本，不要求存量项目升级。

- `yx-release` 版本决策新增"多线 + 固定组"模型：部署型单元作为固定组 lockstep，App 线、框架线独立，私有包有版本号但不单独发版；发布操作与服务部署型发版同步多线清单与依赖传播规则
- `yx-release` 发布操作支持只读预演，提交、tag、推送、渠道逐步骤按明确同意执行；统一版本与固定组读取各成员自己的未发布记录，合为一笔提交、一个组 tag，部署只列实际受影响的单元；Java 升版先核对 `versions:set` 的作用范围，不再建议整目录还原；npm scope 不再被视为公开发布授权
- `yx-release` 版本决策：0.x 阶段明确为"含新能力或破坏性变更升次版本号、纯修复升修订号"，补上 1.0.0 的三个触发条件；新增版本号方案一节——发到包管理器的库必须 SemVer，部署型服务可选 CalVer 或构建号，同一版本线内不混用
- `yx-docs` 布局补充 monorepo 领域分组规则：`apps/<领域>/<unit>/` 时 docs 同层镜像 `docs/services/<领域>/<unit>/`，单元名保持全局唯一；固定组保留各可发布成员的记录，私有包不建 `releases/`
- `yx-backend-architecture` 的 Python 从基础指南扩为核心专题，按任务路由到九个文件：编码基线、项目结构、配置、日志、asyncio、FastAPI 与 Pydantic、SQLAlchemy、Alembic、验证指南。依据官方文档与主流实践编写（uv 与 ruff 工具链、按领域分包、pydantic-settings、标准库 logging 为主、FastAPI 与异步 SQLAlchemy），行为敏感的规则在 Python 3.12、FastAPI 0.165、SQLAlchemy 2.1、Alembic 1.20 上实测；与文档不符处按实测书写，包括 autogenerate 对列改名与匿名约束的遗漏、SQLite 批模式在外键开启时的边界、吞掉 `CancelledError` 会静默击败超时、依赖里吞异常会丢掉服务端的原始异常日志。存量项目不要求一次性回齐
