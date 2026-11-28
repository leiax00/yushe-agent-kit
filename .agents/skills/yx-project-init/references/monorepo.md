# 多单元组织（monorepo）

同仓有多个应用、服务或共享库时读。先列产品实际交付什么、谁依赖谁，再决定目录、构建与版本策略。这是三个不同的决定：**可以一起构建而独立发版，也可以统一版本而只部署受影响的单元**。

## 1. 代码放哪：`apps/` 与 `packages/`

| 目录 | 判据 | 示例 |
|---|---|---|
| `apps/<unit>/` | 产物要部署运行或分发给最终用户 | 后端、管理端 Web、worker、网关、BFF、移动 App |
| `packages/<lib>/` | 被代码依赖，而不是作为应用直接运行 | Java 框架、UI 组件、客户端 SDK；既可以仅同仓消费，也可以发布制品 |

这是 kit 对**新仓库**的默认布局，不是语言或工具的限制。不要为了将来可能有共享库而预建 `packages/`。前端不因为消费某后端就放在后端目录下，见第 6 节。

## 2. 单元命名

单元目录名在仓内保持唯一，优先用 `<领域>-<角色>`，如 `order-api`、`order-worker`、`device-api`、`admin-web`；`gateway`、`mobile` 在无歧义时不必凑后缀。

单元名、语言坐标与发布标识分别确认。例如 `order-api` 是目录名及 Maven artifactId，但 Java 包名可以是 `ai.yushe.order.api`。不要从名称机械推导 Java 包、商店应用 ID 或 tag。

## 3. 规模阶梯：先平铺，再按领域分组

- **默认平铺**：`apps/order-api/`、`apps/admin-web/`、`packages/ui/`。用 README 单元表标记职责与入口，不因语言不同另建 `java/`、`node/`。
- **出现领域所有权边界时再分组**：例如订单团队需要按路径评审 `apps/order/` 下的 API 与 worker，或该领域将来可能拆仓。单元数量只作参考，不设硬阈值。
- **分组后的联动**：`apps/order/order-api/` 对应 `docs/services/order/order-api/`（布局权威在 yx-docs）；同步工作区成员、构建路径以及按路径筛选的任务。拆仓判据见第 8 节。
- **tag 与路径**：内部部署可用不含目录的单元 tag；对外发布的 Go 子目录 module 遵守 Go 的路径规则。例如 module 位于 `packages/golib/` 时，其 `v1` 版本 tag 是 `packages/golib/v1.2.3`，不能简写为 `golib/v1.2.3`。不要把内部部署 tag 当成语言包管理器可解析的版本。

## 4. 编排层：按实际需要选择

### Java / Maven：分别回答三个问题

| 决定 | 选项 | 应如何验证 |
|---|---|---|
| 要一起构建吗？ | 根 `pom.xml` 可做**纯聚合器**：`packaging=pom`，`modules` 显式列出服务和框架；它不必是任何子模块的 parent。 | 从根执行 `mvn verify` 或 Maven wrapper，核对 reactor 成员，两个服务均能解析并调用框架代码。 |
| 要共享哪些配置？ | 有共同构建策略时考虑 parent；只对齐依赖版本时可导入 BOM。没有共享配置需求的服务可保留原 parent。 | 检查各服务的 effective POM、Java 版本、依赖与插件配置。 |
| 哪些产物一起升版？ | 按实际发布策略选固定组或独立版本；框架可以被两个服务共同构建但用自己的版本。聚合与继承本身都不决定发布策略。 | 若要升版，核对版本插件和作用范围，检查 diff 及消费方版本引用；不要假定一次 `versions:set` 自动只改目标线。 |

例如：`apps/order/order-api`、`apps/device/device-api` 都可沿用 Spring Boot parent；根聚合器同时列入 `packages/java-framework`，两个服务各自声明对框架 GAV 的依赖。只在确有共享管理需要时，才把聚合器兼作 parent 或增加单独的 parent。

### Node / pnpm、Python / uv、Go

| 栈 | 何时使用 | 成员与验收 |
|---|---|---|
| pnpm | 要统一安装或引用同仓 Node 包 | 根建 `pnpm-workspace.yaml`。直接列单元路径最不易误收；使用 glob 时，平铺用 `apps/*`，按领域分组用 `apps/*/*`（混合深度分别覆盖），再加实际共享包路径。用 `pnpm -r list --depth -1 --json` 对照预期成员；每个 Web 从 `workspace:*` 引用 UI，实际 import 后构建，不只验目录存在。 |
| uv | Python 单元需要联合解析依赖、共享锁文件或本地互用 | 在根 `pyproject.toml` 的 `[tool.uv.workspace]` 里列实际 Python `members`；消费方声明依赖并用 `tool.uv.sources` 的 `workspace = true` 选同仓实现。按包验证 `uv run --package <包名> …`；依赖或 Python 版本必须隔离时可不共用 workspace。 |
| Go | 多个 **module** 需要本地联调时用 `go.work` | `use` 指定含 `go.mod` 的目录；多个服务若只是同一 module 内的 `cmd/`，不需要 `go.work`。对外发布的 module 另测 `GOWORK=off` 下能使用已发布依赖，不把指向本机目录的 `replace` 当作下游可用的发布依赖。 |

uv workspace 和 `go.work` 不指定产品是否一起发版：服务可以同属固定组，也可以各自发布。需要跨栈一键构建时，在根脚本中调用各栈已有命令，不建立没有职责的聚合层。

## 5. 记录版本归属，不从语言推导

在已有的单元表中注明：谁消费、归哪个版本组、交付渠道是什么、不单独发布时由谁记录对外变化。**版本策略和 tag 以 yx-release 为准，记录位置以 yx-docs 为准**。

例如，两项 API 与两个 Web 可以统一版本，也可以分别部署；App 可按商店节奏独立发布。同仓 Java 框架若有独立发布或兼容承诺，记录其版本归属。`packages/ui` 若只供同仓消费，即使清单里有 `version` 也不单独发版、不建自己的 `releases/`；将来需要发布时再确认 registry、可见性与消费者。

## 6. 前端与服务怎么对应

| 部署与消费关系 | 默认组织 |
|---|---|
| 后端托管前端构建产物，只交付一个制品 | 可以合为一个 `apps/portal/`，内部保留前后端各自的构建入口。 |
| 一项前端与一项 API 独立部署 | `apps/portal-web` 与 `apps/portal-api`；不因一对一调用就绑定版本。 |
| 多个前端消费多个 API | 每个部署物各成单元，在 `docs/tech/architecture.md` 记录依赖。需要统一入口、路由或鉴权时考虑网关；需要为特定客户端裁剪/编排数据时考虑 BFF。两者都不预建。 |

OpenAPI 归实现服务；客户端按实际契约生成，不手工复制聚合 spec。公共 UI 按 yx-frontend-architecture 的边界提取：确实被多个应用复用且无业务依赖的组件放 `packages/ui`，有业务归属的组件留在应用内。

## 7. 依赖传播

初始化时用真实依赖和单元表表达 `服务 → 框架`、`Web → UI`。共享包变化后检查受影响的消费单元；**进入验证候选不等于全部部署**。私有包产生的用户可感知变化记在受影响的消费单元；内部重构不为凑记录而写。

## 8. 前后端要不要拆仓

- **默认同仓**：同一团队端到端交付，接口与客户端常需在同一次合入更新。独立构建和部署不要求拆仓。
- **先分组，再评估拆仓**：团队所有权、访问权限、独立发布节奏或合规隔离产生实际约束时，比较拆仓收益与跨仓协调成本。明确契约如何发布、消费者如何固定版本。
- 第二个产品需要共享框架 / UI 时，先评估把库作为制品发布；**可发布不等于必须拆仓**。若库需要独立治理，再考虑拆出该库，而不是按语言拆掉前后端。
