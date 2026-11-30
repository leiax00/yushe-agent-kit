# TypeScript 项目结构与模块边界

本文件是 Node.js 服务目录布局、领域分层、公开面与依赖方向的权威定义。不覆盖：tsconfig、ESLint 基线、导入与扩展名写法见[编码基线](coding-style.md)，配置与日志代码的写法见[配置管理](config.md)与[日志](logging.md)，事务边界见 [Prisma](prisma.md)，路由钩子与错误映射见 [Fastify](fastify.md)，schema 设计见 [Zod 校验](validation.md)，停机顺序见 [Node.js 运行时](nodejs.md)。跨语言的模块与依赖原则见[通用原则](../common/common.md)，本文只引用不重复。实测环境：Node 26.13.1、TypeScript 7.0.2、ESLint 10.16.0、Fastify 5.12.8。

## 默认布局

动结构前先核对项目事实：`package.json` 的 `type` 与依赖、构建方式（`tsc` 编译到 `dist/`、打包器还是直接跑源码）、Web 框架与 ORM、既有目录。MUST NOT 套用 Java 式的 Repository 或类继承模板，也不为统一风格更换 ORM。新项目与新模块按本约定执行；存量项目改到哪个模块补哪个，必要偏离说明位置与影响。

SHOULD 采用按领域分目录的模块化单体：先在单进程内划清领域边界，确有独立部署或复用需求再拆包。依据 nodebestpractices 的 [Structure by components](https://github.com/goldbergyoni/nodebestpractices/blob/master/sections/projectstructre/breakintcomponents.md)（每个组件自包含，其他组件只经其公开面消费；按技术角色分组的 `controllers/`、`services/`、`models/` 被列为反例）与 [3 层划分](https://github.com/goldbergyoni/nodebestpractices/blob/master/sections/projectstructre/createlayers.md)（入口层只做协议适配，领域层不认识边缘协议）。

- 两个以上业务领域 MUST 按领域分目录（团队约定的阈值，理由：领域数增长后从按层迁到按领域的成本远高于反向）；单一领域的小服务 MAY 扁平。
- `src/` 顶层只放入口与横切基础设施：`server.ts`、`app.ts`、`config.ts`、`logger.ts`、`db/`；MUST NOT 建全局的 `routes/`、`services/`、`models/`。
- 领域目录内三层：路由（`order-routes.ts`，只做 HTTP 绑定：解析输入、调 service、设状态码）→ service（`order-service.ts`，业务规则，直接用 Prisma client，事务由它拥有，细则见 [Prisma](prisma.md)）→ Prisma 模型（`prisma/schema.prisma`）。团队约定：不预设 repository 层，理由是 Prisma client 已是类型安全的查询入口，多一层只做透传；复杂不变量或同一编排要被 HTTP、消息队列等多个入口复用时再抽。
- Zod 输入 / 输出 schema 放领域的 `order-schema.ts`，只守 API 边界，与持久化模型分离，细则见 [Zod 校验](validation.md)。领域错误放 `errors.ts`，映射成 HTTP 状态码的方式见 [Fastify](fastify.md)。

```text
shop/
├── package.json
├── prisma/schema.prisma      # 持久化模型，迁移见 migrate.md
├── src/
│   ├── server.ts             # 只监听端口、处理停机信号
│   ├── app.ts                # buildApp()：装配，不监听
│   ├── config.ts             # loadConfig()，见 config.md
│   ├── logger.ts             # createLogger()，见 logging.md
│   ├── db/client.ts          # 唯一的 PrismaClient 实例
│   ├── orders/
│   │   ├── index.ts          # 公开面
│   │   ├── order-routes.ts   # HTTP 绑定 → service
│   │   ├── order-service.ts  # placeOrder(prisma, input)
│   │   ├── order-schema.ts   # Zod 输入 / 输出
│   │   └── errors.ts
│   └── devices/              # 文件同上，按需建立，不预建空文件
└── tests/                    # 布局与夹具见 verification.md
```

- 入口分工：`app.ts` 导出 `buildApp(...)`，只构建应用；`server.ts` 才 `listen` 并处理停机信号（顺序见 [Node.js 运行时](nodejs.md)）。这是 Fastify [Testing 指南](https://fastify.dev/docs/latest/Guides/Testing/#benefits-of-using-fastifyinject)的“分离应用与服务器”：测试用 `inject()` 直接打 `buildApp()` 的返回值，不占端口。

## 公开面与依赖方向

- 领域目录用 `index.ts` 声明公开面，只导出其他领域确实需要的能力。类型专用导出用 `export type`（导入扩展名与编译选项见[编码基线](coding-style.md)）。装配层可以调用领域的路由注册入口；领域之间不互调路由。

```ts
// ---- src/orders/index.ts
export { getOrder, placeOrder } from "./order-service.ts";
```

- 依赖 MUST 单向：路由 → service → 数据访问；跨领域只经对方公开面，不直接导入内部文件。service 不接收 Fastify 的 `request` / `reply` 对象，也不依赖 HTTP 状态码。可以用 ESLint 的 [`no-restricted-imports`](https://eslint.org/docs/latest/rules/no-restricted-imports#patterns) 限制跨领域导入；按实际目录配置，并验证内部导入被拒绝、公开面被允许，不能把一条路径模式当成全量边界检查。

## 依赖如何进入领域代码

团队约定：在启动入口创建依赖，在应用装配层显式传入，领域通过参数或闭包接收。比如路由闭包持有 Prisma client，调用 `placeOrder(prisma, input)`；service 不从模块顶层导入全局 Prisma 实例。这样领域逻辑可以用独立依赖测试，数据库行为仍按[验证指南](verification.md)用真实数据库验证。Prisma client 的生命周期与事务见 [Prisma](prisma.md)。

## 拆包与存量迁移

- 只有出现第二个可独立发布的消费者（另一个服务或外部包）时才拆包，团队约定工具用 pnpm workspace（细则见[编码基线](coding-style.md)）；提前拆出的包只会把一次改动变成跨包发版。同仓多服务的目录与版本线见 yx-project-init 的多单元组织参考。
- 迁移存量项目改到哪个模块补哪个：给目标领域建目录与 `index.ts`，把该领域的路由、service、schema 挪进去并补上 `no-restricted-imports`，不顺手迁其他领域、不改既有命名；新旧路径并存时在 `index.ts` 再导出旧名字过渡，稳定后删除。

## 检查项

结构改动在 `tsc --noEmit`、`eslint .` 通过后，用一条路由用例（如 `POST /v1/orders`）经公开面调用 service，并故意在另一领域导入其内部文件确认 ESLint 报错；证据选择见[验证指南](verification.md)。
