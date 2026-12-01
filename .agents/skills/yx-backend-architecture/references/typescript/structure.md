# TypeScript 项目结构与模块边界

本文定义 Node.js + Fastify 服务的代码布局、对象归属和跨模块公开面。导入方式和构建见[编码基线](coding-style.md)，路由钩子见 [Fastify](fastify.md)，事务见 [Prisma](prisma.md)，跨语言原则见[通用原则](../common/common.md)。先核对项目的框架、构建方式和既有约定，不把下列模板套到 NestJS 等其他框架。

## 用 Fastify 插件组织入口

[Fastify CLI 官方 TS/ESM 模板](https://github.com/fastify/fastify-cli/tree/main/templates/app-ts-esm/src)把入口分为 `app.ts`、`plugins/` 和 `routes/`，并用 autoload 加载。这适合小服务；没有必要为了符合分层图另建 Controller。业务域增加后，团队默认 SHOULD 按业务功能聚合路由与用例，避免在全局 `routes/`、`services/`、`models/` 中来回找同一用例（社区参考：[Structure by components](https://github.com/goldbergyoni/nodebestpractices/blob/master/sections/projectstructre/breakintcomponents.md)）。下面的 `features/` 和文件命名是团队约定，Fastify 不要求这些路径。

```text
shop/
├── prisma/schema.prisma         # 服务级 schema 示例；按 Prisma 专题布置
├── src/
│   ├── server.ts                # 监听与停机，也可由 Fastify CLI 提供入口
│   ├── app.ts                   # buildApp()：装配依赖并注册功能路由
│   ├── plugins/                 # 共用 Fastify 基础设施，如日志、身份、数据库插件
│   └── features/
│       ├── orders/
│       │   ├── routes.ts        # Fastify 插件：注册本域路由
│       │   ├── schemas.ts       # Zod 请求／响应与推导的协议类型
│       │   └── service.ts       # 应用函数、业务输入／结果
│       └── inventory/
└── tests/
```

`app.ts` 可显式 `register` 各功能路由，按需给路由传依赖；只有约定清楚加载范围时才用 autoload，不能把 `service.ts` 或 schema 当作路由插件自动加载。Fastify 的[封装上下文](https://fastify.dev/docs/latest/Reference/Encapsulation/)决定 hooks、decorators 和插件对哪些路由可见，不限制 TS 源码导入，也不会自动建立跨域业务 API。测试可用 `inject()` 直接打应用，无须占用端口（[Fastify Testing](https://fastify.dev/docs/latest/Guides/Testing/#benefits-of-using-fastifyinject)）。

## 功能增长时怎么拆

按实际资源或用例增设子目录，不在功能根目录堆同类文件，也不为所有功能预建同一组空目录。例如：

```text
features/orders/
├── index.ts                     # 按需公开同进程业务能力，不注册路由
├── routes/
│   ├── index.ts                 # 本功能的 HTTP 注册插件，组合以下资源
│   ├── orders.ts
│   └── returns.ts
├── schemas/                     # 与路由资源对应的 Zod schema
│   ├── orders.ts
│   └── returns.ts
├── use-cases/                   # 按业务操作拆分，可就地定义输入／结果
│   ├── place-order.ts
│   └── approve-return.ts
├── db/                          # 本域 Prisma 查询与存储映射；按需
│   └── order-queries.ts
└── order-policy.ts              # 独立业务规则；成组且内聚时再拆子目录
```

若退货形成独立的变化单元，优先聚合到 `features/orders/returns/`，而不是把大量同名文件散在各技术目录。按需加 `clients/` 或 `consumers/` 放外部客户端或消息入口。共用 Prisma schema、生成产物及 client 生命周期见 [Prisma](prisma.md)，不要复制进每个功能。不默认加 `internal/`、透传 Repository 或全局 `types/`。

## 调用与对象归属

| 代码 | 依赖方向与限制 |
|---|---|
| `routes.ts` / `routes/` | 用 `schemas.ts` / `schemas/` 解析协议输入 → 转换为业务输入 → 调 `service.ts` / `use-cases/` → 组装响应。不直查 Prisma，不把 `request` / `reply` 传下去。 |
| `service.ts` / `use-cases/` | 放应用编排和业务输入／结果，调用独立规则，使用显式传入的 Prisma client 或调用本域查询。不开嵌套事务，不导入 HTTP schema。 |
| 规则文件或能力子包 | 领域类型、不变量和业务错误不依赖 Fastify、Zod HTTP schema、Prisma 或 SDK。 |
| `db/` / `clients/` | 放 SQL／ORM 查询、技术对象与转换；适配错误到业务可识别的语义，不回调上层用例或决定 HTTP 状态。 |

例如下单路由校验 body 后调用 `placeOrder(prisma, input)`，由用例划定事务范围并返回 `OrderResult`。本域查询接收当前 `tx`；业务类型不使用 Prisma 生成类型当作边界契约。消息入口同样调用业务函数。应用依赖从装配传入，不从模块顶层读取全局 Prisma 实例。

## DDD 示例：取消订单

[领域划分指南](../common/domain-modeling.md)定义订单、库存、支付的语义和所有权。这里仅演示订单状态规则：`features/orders/order-policy.ts` 可以用纯函数和判别联合返回结果，不需要继承基础实体类。示例省略订单行等字段。

```ts
export type Order = Readonly<{
  id: string;
  status: "awaiting_shipment" | "shipped" | "cancelled";
}>;

type Cancellation =
  | { kind: "cancelled"; order: Order }
  | { kind: "already_cancelled" }
  | { kind: "cannot_cancel" };

export function cancelOrder(order: Order): Cancellation {
  switch (order.status) {
    case "awaiting_shipment":
      return { kind: "cancelled", order: { ...order, status: "cancelled" } };
    case "shipped":
      return { kind: "cannot_cancel" };
    case "cancelled":
      return { kind: "already_cancelled" };
  }
}
```

`routes/` → `use-cases/cancel-order.ts`（未拆用例时用 `service.ts`）→ `order-policy.ts`。用例在 Prisma 事务内加载模型并按判别结果决定是否持久化；只对真实转换做带版本条件的更新，冲突时不按成功处理。Zod schema、Prisma 生成类型及退款调用不进入规则函数。

## 跨功能调用

- 有实际同进程消费者时，SHOULD 通过 `index.ts` 明确导出应用能力及必要业务类型，不导出所有文件。例：`export { reserveStock } from "./use-cases/reserve-stock.ts";`，纯类型用 `export type`。`app.ts` 可直接导入路由注册入口；其他领域 MUST NOT 深导入对方路由、HTTP schema、ORM 或查询。功能内部不反向导入自己的门面。
- 订单通过库存公开能力预留库存，由库存所有者校验和写入。同库原子写入时发起用例开事务，通过显式的事务感知能力共享 `tx`，被调用方不开新事务、不退回根 client；跨服务不共享事务客户端。出现循环就提到上层编排或重划所有权。
- 用 ESLint 导入规则或架构测试覆盖公开入口及越界深导入的正反用例；不要把插件封装当作导入保护。测试布局和真实数据库验证见[验证指南](verification.md)。存量项目局部演进，不为目录统一全量迁移；多包拆分见 [多单元组织](../../../yx-project-init/references/monorepo.md)。
