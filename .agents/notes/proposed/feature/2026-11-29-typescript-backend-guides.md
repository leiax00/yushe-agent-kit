# yx-backend-architecture：TypeScript 从基础指南扩为核心专题

> 状态：proposed ｜ 提出于 2026-11-29

## 背景

- 后端 skill 里 TypeScript 入口只有 9 行原则性提示，自述"基础指南"；Python 已于 [2026-11-29 扩为核心专题](../../implemented/feature/2026-11-29-python-backend-guides.md)，用户要求按同一模式继续完善 TypeScript。
- 用户已定：目标栈为 Node.js 服务、Fastify + Zod、Prisma（含 Prisma Migrate）；范围是核心专题一批；分支处理是先合入 Python 分支再从 main 拉分支。
- 用户另定两条原则：**倾向较新的技术**（本次选择 Node 26、PostgreSQL 18）；**技能不绑定具体版本**——规则写成选择规则与按主版本划定的行为边界，具体版本由项目自己的 `engines`、锁文件固定，技能升级时再复评基线。
- **设计依据是业界最佳实践，不是本地项目现状**：规则以官方文档与主流社区实践为准并注明来源。本地 `weAiAgents` 下的 TypeScript 代码只有 vitest、prettier、jest、tsup、eslint、zod 等工具依赖，没有 HTTP 框架或 ORM，因此没有可迁移的存量服务，只作工具链迁移参考。
- 行为敏感的规则在临时 npm 工程里实测：Node 26.13.1（24.15.0 仅作版本对照）、TypeScript 7.0.2 / 6.0.3、ESLint 10.16.0、typescript-eslint 8.74.0、Vitest 5.1.2、Fastify 5.12.8、Zod 4.6.7、pino 10.4.0、Prisma 7.10.1，数据库为 SQLite 与 docker 里的 PostgreSQL 18.7。文档描述与实测不符时以实测为准并注明版本。

## 决策

1. **文件布局**：`references/typescript/` 下 `guide.md` 只做路由；专题为编码基线、项目结构、配置、日志、Node.js 运行时与并发、Fastify、Zod 校验、Prisma、Prisma Migrate、验证指南各一文件。Zod 独立成文：输入输出 schema、强制转换陷阱与错误格式有自己的触发点，塞进 Fastify 专题会把文件撑过百行。
2. **版本策略**：技能不写死版本号。运行时按选择规则：新项目优先选当前 Active LTS 的 Node 线（以 [nodejs/Release](https://github.com/nodejs/Release) 为准，本次为 26.x）；关键依赖尚未正式支持时，可选其支持且未停止维护的 LTS，注明调整条件。库与工具优先选择彼此兼容的较新稳定版本，MUST NOT 采用 RC / alpha / beta 作为基线，用锁文件锁定。规则按行为书写，按适用主版本注明边界，不把单一版本的实测外推到未来版本；专题里的版本号只是实测证据，运行时或依赖升级后复测。实际版本由仓库的 `engines`、`.nvmrc` 与锁文件固定，存量项目不强制升级，升级是独立任务。
3. **TypeScript 7**：本次验证使用 TypeScript 7.0 原生编译器（未提供 JS 编译器 API）；需要编译器 API 的工具（typescript-eslint 等）按官方建议用 npm 别名安装 `@typescript/typescript6`，两个版本并存是过渡期事实，编译器 API 或工具的兼容性变化时复评。TS 7 的新默认值（`strict`、`types: []`、`rootDir`）与硬错误（`baseUrl`、`moduleResolution node10`）按实测写进基线。
4. **模块与 tsconfig**：新项目 MUST 用 ESM（`"type": "module"`）与 `module: nodenext`；团队另加 `noUncheckedIndexedAccess`、`erasableSyntaxOnly`、`verbatimModuleSyntax`；路径别名用相对 `paths`，不依赖 `baseUrl`。
5. **工具链**：锁文件 MUST 入库并声明 `packageManager`（Node 26 发行版不再自带 Corepack；按所用工具明确安装和验证包管理器）；团队默认 pnpm，npm 为无额外安装的替代，一个仓库只用一个。格式化交给 Prettier，lint 用 ESLint 平铺配置加 typescript-eslint 的类型感知预设；测试用 Vitest；生产构建用 `tsc` 编译到 `dist/`，tsx 只用于开发脚本。
6. **结构**：两个以上业务领域按领域分目录，默认三层（路由 → service → Prisma client），不预设 repository 层；Zod 只守 API 边界，输入 / 输出 schema 与持久化模型分离；每个领域目录用 `index.ts` 声明公开面。
7. **配置**：启动时用 Zod 校验并构造唯一配置对象，必填项不给默认值；本地开发用 Node 内置 `--env-file`，不引入 dotenv；密钥只走环境变量，提交 `.env.example`、忽略 `.env`；非开发环境启动时拒绝示例密钥。
8. **日志**：pino 输出 JSON 到标准输出，开发环境才用 pretty；复用 Fastify 的请求日志与 `genReqId` 透传 `x-request-id`；脱敏用 `redact` 路径；禁止 `console.log` 进生产路径。
9. **Node.js 并发**：事件循环上不做同步阻塞 I/O，CPU 密集放 `worker_threads`；出站 `fetch` 必须带超时与 `AbortSignal`，只重试幂等操作并带退避；进程级 `unhandledRejection` 与 `uncaughtException` 默认让进程退出；优雅停机按 SIGTERM → 关闭监听 → 等待在途请求 → 断开数据库的顺序。
10. **Fastify**：`app.ts` 只构建应用、`server.ts` 才监听端口，测试用 `inject` 不占端口；错误映射集中在一个 `setErrorHandler`，领域错误映射为状态码，校验失败 400，未知错误 500 且不泄露内部信息；清理放 `onClose`；默认不做响应包裹（团队约定，契约设计归 `yx-api-design`）。
11. **Zod**：未知键默认被剥离，请求体需要拒绝多余键时显式 `.strict()`；查询参数是字符串，`z.coerce` 对空字符串与 `"false"` 的转换是实测过的陷阱；错误以 `issues` 为准映射为 400，不把 ZodError 直接抛给客户端。
12. **Prisma 与 Migrate**：选择兼容的稳定 Prisma CLI、Client 和适配器；本次用 7.10.1（当时 CLI 的 `latest` 指向预发布，不能只信标签）；`prisma-client` 生成器必须指定 `output`，驱动适配器替代 Rust 引擎；交互式事务显式设置超时，service 拥有事务边界；开发用 `migrate dev`，生产用 `migrate deploy`，`db push` 不进生产；没有降级迁移，演进用扩展 / 收缩两步。
13. **适用范围**：新项目与新模块 MUST 遵守；存量项目不要求一次性回补，改到哪个模块补哪个；不自动升级依赖或 Node 版本。
14. **单一权威**：事务边界在 Prisma 专题，HTTP 错误映射在 Fastify 专题，输入校验语义在 Zod 专题，停机顺序在 Node.js 专题，证据选择在验证指南；其他文件只留指针。

## 放弃的替代方案

- 在技能里写死版本区间（如 `engines.node >= 24`、`prisma@^7.10.1`）：基线会随时间失效，每次升级都要改技能；改为选择规则加主版本边界，版本由项目自己的 `engines` 与锁文件固定。
- Node 24 作基线：仍在维护期，但已不是 Active LTS，新项目一开始就少一年支持；保留为存量项目的可行选项。
- 只支持 TypeScript 6 以避开别名：工具链简单，但放弃官方 `latest` 与 10 倍编译速度，且迟早要迁。
- 用 Biome 同时负责格式化与 lint（对标 Python 的 ruff）：一个工具、速度快，但没有类型感知 lint，`no-floating-promises` 这类最有价值的规则缺失；保留为轻量项目的替代。
- NestJS：企业级 DI 与装饰器约定多，没有实际项目，按"先有实际适用场景"暂缓。
- Express：使用最广，但校验、序列化、schema 文档都要自己拼，Fastify 内置且性能更好。
- Drizzle：类 SQL、轻量，但生态较新、迁移工具较薄；Prisma 使用最广且迁移体系完整。
- 引入 dotenv 与 joi：Node 内置 `--env-file` 已覆盖本地开发，Zod 已在依赖里。
- repository 层：Prisma client 已是类型安全的查询入口，多一层只做透传。
- 默认 CommonJS：ESM 是 Node 的长期方向，TS 7 的 `module` 默认值已是 `esnext`。

## 后果

- SKILL.md 的 TypeScript 段由一句话改为按任务路由；README 技能表、architecture.md 的成熟度描述同步；yx-project-init 的 TypeScript 基线小节改为指向新专题，使用 Active LTS 作为示例选择原则。
- 版本选择原则不随发布换代改写；编译器 API、框架或数据库行为变化时，仍需复测并更新专题的兼容示例与证据。
- 本变更不调整 Python 已合入的版本基线。

## 实测记录

- 工具链：Node 26.13.1 下，HTTP 夹具通过 4 个 Vitest 用例及 lint、只读格式检查、类型检查与构建。生成目录仍参与编译但不参与 lint；构建将 `.ts` 相对说明符改写成 `.js`。Prisma 7.10.1 在 Node 26 上安装脚本提示支持范围，安装及后续测试仍通过；不能据此宣称已获官方支持。
- 应用配置与日志：提取文档示例后编译和 lint 通过；缺少数据库 URL、非法协议、空端口、生产使用示例密钥均被拒绝。Fastify 5.12.8 下并行验证 20 个请求的日志 ID 不串、健康检查不产生日志、样例敏感字段被脱敏。初稿中的跨域导入限制模式未能拦住预期样例，改为要求按仓库实际路径用正反例验证，不提供通用兜底承诺。
- HTTP 与运行时：Fastify 注入验证了 7 个错误映射断言，未知 500 不回显内部消息。真实端口验证了出站超时、取消、在途请求完成与卡住时的强退预算；未验证 HTTP/2、反代与多实例。Zod 转换不能完全映射进 OpenAPI，生成产物需要和实际校验对照。HTTP 夹具用内存桩，不计入 PostgreSQL 验证。
- PostgreSQL 18.7 / Prisma 7.10.1：验证了事务回滚、并发库存扣减、整数金额范围、超大 `BigInt` 读回及 JSON 边界。迁移检查确认 `status` 不验证库结构，`diff` 也不覆盖全部原生对象；一条迁移中后续 SQL 失败时，未放在显式事务中的前置操作可能已落库。详见 [Prisma](../../../skills/yx-backend-architecture/references/typescript/prisma.md) 与 [Prisma Migrate](../../../skills/yx-backend-architecture/references/typescript/migrate.md)。

## 验收标准

- 每个专题一文件、约 100 行以内、相对链接有效、RFC 2119 强度、标注来源与实测版本；团队约定与业界共识分开；正文没有写死的版本区间要求。
- 路由验收：改 Fastify 路由 → fastify + validation，涉及事务再读 prisma；写迁移 → migrate；排查内存或停机问题 → nodejs；纯重命名 → clean-design，不读框架专题。
- 文中代码示例在实测工程中可运行；与实测不符的文档描述不写成断言。
