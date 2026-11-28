# 多单元组织（monorepo）

单服务用不到本文；仓库里有 ≥2 个单元（服务、前端、worker、网关、App）或共享库时读。组织原则一句话：**单元 = 版本线归属 = 部署物 = `docs/services/<同名>/`；目录按角色分，不按技术分；编排层只负责同仓源码依赖与一条命令构建，不承担版本语义。**

## 1. 角色轴：`apps/` 与 `packages/`

| 目录 | 放什么 | 判据 |
|---|---|---|
| `apps/<unit>/` | 被部署或发布给外部的单元：后端服务、前端应用、worker、网关、BFF、移动应用 | 有自己的版本线与交付动作（部署 / 发商店） |
| `packages/<lib>/` | 被同仓其他单元依赖的库：框架、基础组件库、共享 util、生成的 client | 被消费而不直接交付；可以"暂不发库" |

- **不按技术分组**（`java/`、`node/`、`backend/`、`frontend/`）：一个特性常跨栈，按技术分会把单元切到多个顶层目录，`目录名 = 单元名 = docs 目录名` 的对应也得查表，按路径判部署不再直接。
- **不加第三条目录轴**（`services/` vs `apps/`）：它是交付形态（发服务 / 发 App），按单元记录（见形态判定），落成目录会与技术重合。
- 技术靠**名字**辨识，不靠目录。

## 2. 单元命名

`<领域>-<角色>`：`order-api`、`order-worker`、`device-api`、`admin-web`、`portal-web`、`push-service`、`gateway`、`mobile`。

- 单元名 **MUST 全局唯一**，即使按领域分组目录也不省略前缀（不出现 `order/api` 与 `device/api`）：tag 主体、`docs/services/` 目录名、部署引用、按路径判变更全靠它。
- 角色后缀约定：`-api` 后端服务、`-web` 前端应用、`-worker` 任务、`-service` 泛服务、`-bff` 为前端聚合的服务、`gateway` 网关；移动应用直接用产品名。

## 3. 规模阶梯：平铺 → 按领域分组 → 拆仓

**第 0 级：平铺 `apps/<unit>`（默认）**。撑到十几个单元没有问题，领域靠名字前缀。

**第 1 级：按领域分组 `apps/<领域>/<unit>/`**——出现任一信号才升级，不预升：

1. 所有权按领域团队划分，CODEOWNERS / 评审规则要按路径圈；
2. 平铺列表读不动（经验值 20 个单元上下）；
3. 出现只服务一个领域的共享代码（`packages/order-*`）；
4. 某个领域是拆仓候选——目录边界就是未来的仓库边界，先在仓内画出。

分组时 docs 同层镜像 `docs/services/<领域>/<unit>/`（yx-docs 布局参考的递归规则），单元内结构不变；**tag 仍按单元名**（`order-api/v1.0.0`），不按路径，否则改一次目录就得改 tag 命名。

**第 2 级：拆仓**——领域团队各自拥有、发布节奏互相拖累、契约变更很少跨领域，三者同时成立才拆。仓内分组是拆仓前的预演，不是替代。

永远不做：按技术分组、按层分组（`services/`、`web/`、`workers/`）。

## 4. 编排层：每种栈一个，只在需要时出现

| 栈 | 编排层文件 | 出现条件 | 怎么"只认自己的单元" |
|---|---|---|---|
| Java / Maven | 根 `pom.xml`（纯聚合器：不继承、不被继承、不属于任何版本线，`<modules>` 列 `apps` 与各 Java 库聚合器）+ `apps/pom.xml`（应用线：聚合器 + parent）+ `packages/<框架>/pom.xml`（框架线：聚合器 + parent） | ≥2 个 Java 单元 | `<modules>` 显式列出；`apps/` 下其他栈的目录对 Maven 不存在 |
| Node / pnpm | 根 `pnpm-workspace.yaml`（`apps/*`、`packages/*`） | ≥2 个 Node 单元，或有 Node 共享包 | glob 安全：pnpm 忽略没有 `package.json` 的目录 |
| Python / uv | 根 `pyproject.toml` 只含 `[tool.uv.workspace] members`，无代码 | ≥2 个 Python 单元，或有 Python 共享包 | glob 对非 Python 目录的行为按本机 uv 版本核实；不确定就 `members` 显式列出 |
| Go | 根 `go.work`（`go work init ./apps/<a> ./packages/<lib>`） | 本地开发需要跨模块引用 | `use` 本来就是显式路径；是否提交按团队约定 |

要点：

- **Java 每条版本线一个"既是聚合器又是 parent"的 pom**：parent 的价值是把 `dependencyManagement` 收成一处，否则各服务各自 `spring-boot-starter-parent`，半年后 Boot / MyBatis-Plus 版本漂移。`apps/pom.xml` 的 `<parent>` 是 `spring-boot-starter-parent`，各服务的 `<parent>` 指向它（`relativePath`）；`mvn versions:set -f apps/pom.xml` 只升应用线，`-f packages/<框架>/pom.xml` 只升框架线，无需"升完再还原"。单服务不建。
- 整仓一次构建（根 reactor）同时让应用在同一 reactor 里解析框架模块——源码依赖；`<框架.version>` pin 必须等于框架当前版本，用一条测试守护。
- Python / Go 没有 reactor：workspace 只做本地源码依赖，**版本天然独立**，别硬凑 lockstep。Go 的 CI 构建不用 `go.work` 时，消费方靠 `require` + `replace … => ../../packages/<lib>`。
- 没有 workspace 概念的栈，"一条命令构建全部"用根 `Makefile` / `justfile` 或 CI 矩阵，不为此造空壳。

## 5. 版本线模型（权威语义在 yx-release 版本决策，此处只列形态）

| 线 | 单元 | 版本 | 现在的交付形态 → 将来 |
|---|---|---|---|
| 应用线（固定组，lockstep） | 全部部署型单元：`*-api`、`*-web`、`*-worker` | 一个版本号一起走 | 发服务；tag `vX.Y.Z` |
| App 线 | `mobile` 等发商店的单元 | 独立，跟商店节奏 | 发 App；tag `mobile/vX.Y.Z` |
| 框架线 | `packages/<框架>` | 独立，标记框架 API 变更点 | 源码依赖 → 发内部 Maven |
| 私有包 | `packages/ui` 等 | 有版本号但**不单独发**：变化经消费它的单元体现在其发版记录 | workspace 内部 → 发 npm（届时走 changesets） |

"多线 + 固定组"的判定与 semver 级别见 yx-release 版本决策；根级 MUST NOT 放汇总发版记录（yx-docs 布局规则）。

## 6. 前端与服务怎么对应

判据是**部署制品与消费面**，不是"哪个服务给它数据"：

| 关系 | 结构 | 适用 |
|---|---|---|
| 1 前端 : 1 服务，同一制品部署（后端托管前端构建产物） | 合成一个单元，内部两套代码 | 小型后台 / 控制台；省一个部署，代价是两套工具链耦合在一个单元 |
| 1 前端 : 1 服务，独立部署 | `apps/x-api` + `apps/x-web` | 默认 |
| 1 前端 : N 服务 | 前端独立单元，经网关单入口 | 多服务系统的常态 |
| N 前端 : N 服务 | 每个前端一个单元；共享组件 `packages/ui`，共享 client `packages/api-clients` | 再加一层 |

- **网关**是普通服务单元（`apps/gateway`），触发点 = 第二个后端服务出现且前端需要单入口；**BFF**（为某个前端聚合多个服务）也是普通服务单元，触发点 = 前端不得不编排多次调用或要隐藏内部服务。两者都不预建。
- **契约归属不变**：接口的 OpenAPI 归实现它的服务（`docs/services/<api-unit>/apis/`），前端只是消费者，client 按各服务的 spec 生成；跨服务总览在 `docs/tech/` 只放索引表，聚合 spec 是生成产物不手工维护。跨服务的路径 / 路由约定属于契约设计，在首个多服务任务里按 yx-api-design 定，初始化不预定义。
- 前端 ↔ 服务的依赖写进 `docs/tech/architecture.md` 的单元表——多单元 monorepo 里它必须存在。
- 前端共享库的边界按 yx-frontend-architecture：只有确实跨应用复用且**无业务依赖**的组件才提升到 `packages/ui`，带业务的组件留在各应用的 features。

## 7. 依赖传播

`packages/*` 的变更视同其全部消费单元的变更：发版时按 yx-release 服务部署型发版的变化判定，消费单元进入候选；私有包不单独发版，变化体现在消费单元的发版记录里。

## 8. 前后端要不要拆仓

**判据是"契约变更能不能在一个分支里原子完成"**，不是技术栈不同：

- 拆：不同团队分别拥有前后端（权限、节奏、评审各自为政）；某个单元要跨产品复用（framework / ui 给别的仓库用 → 它必须发成制品，**拆的是那个库**，不是前后端）；发布节奏分化到互相拖累；构建工具链差异大到互相拖慢且无法按路径触发 CI。
- 不拆：一个团队端到端拥有产品；想一处 `architecture.md` 看全依赖、一处 `.agents/`、一套 kickoff → wrapup。部署独立不需要拆仓（per-unit tag + 按变更部署）。
- 默认：**前后端同仓，按单元独立部署；framework / ui 先留 `packages/`，出现"第二个产品要用"的信号再把那个库拆出去单独发版。**

## 边界

- 本文只定组织与触发点；各栈 initializer 与版本载体见[代码基线](baseline.md)，docs 各目录语义见 yx-docs 布局参考。
- 初始化只建已确定的单元与共享库：`packages/` 没有内容就不建，网关 / BFF 不预建，根聚合 `pom.xml` 单服务不建。
