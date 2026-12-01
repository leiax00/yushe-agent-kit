# Prisma 数据访问

> 受众：TypeScript 后端开发者 ｜ 范围：Prisma 数据访问 ｜ 最后核实：2026-11-29（Prisma / adapter-pg 7.10.1、pg 8.23.1、Node 26.13.1、PostgreSQL 18.7）

本文件是 Prisma 建模、client 生成与实例化、查询、事务边界、并发控制、连接池与错误码映射的权威定义。不覆盖：TS 类型与金额的代码侧规则见[编码基线](coding-style.md)，领域目录见[项目结构](structure.md)，日志接法见[日志](logging.md)，`$disconnect()` 时机见 [Fastify](fastify.md)，响应 schema 与金额的 JSON 表示见 [Zod 校验](validation.md)，迁移命令见 [Prisma Migrate](migrate.md)，表与索引设计原则归 `yx-database-design`。实测版本仅用于说明证据，不是项目版本要求；Prisma 7.10.1 安装时未将 Node 26 列为受支持版本，实际部署以所用版本的[官方支持矩阵](https://www.prisma.io/docs/orm/v7/reference/system-requirements)为准。

## 版本与安装

- 版本选择遵循 [编码基线的版本与锁文件](coding-style.md#版本与锁文件)。安装前核对 CLI、client、adapter 的稳定发布版本；遇到 `latest` 指向预发布时显式选择稳定版本，不盲目裸装。`prisma`（开发依赖）与 `@prisma/client` MUST 保持同版；适配器与驱动按兼容范围选取并用锁文件固定，不能依赖 CLI 或查询成功来证明版本对齐。
- Prisma 7 起 `prisma-client` 生成器不再带 Rust 查询引擎，client 必须配驱动适配器（[升级指南](https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7)）：实测 `prisma version` 只有 `Query Compiler: enabled`，`new PrismaClient({})` 构造即抛 `PrismaClientConstructorValidationError: PrismaClient requires a driver adapter to connect to your database, but none was provided.`

## Schema 建模

```prisma
// ---- prisma/schema.prisma（表列 snake_case 靠 @@map / @map 对齐；另有 Device 模型及 stock 字段）
enum OrderStatus {
  PENDING
  PAID
  CANCELLED
}

model Order {
  id        String      @id @default(uuid(7)) @db.Uuid
  deviceId  String      @map("device_id") @db.Uuid
  quantity  Int
  amountMinor Int     @map("amount_minor")
  status    OrderStatus @default(PENDING)
  version   Int         @default(0)
  createdAt DateTime    @default(now()) @map("created_at")
  updatedAt DateTime    @updatedAt @map("updated_at")
  device    Device      @relation(fields: [deviceId], references: [id])

  @@map("orders")
  @@index([deviceId])
}
```

- 主键：对外暴露的 id SHOULD 用 `@default(uuid(7))` 加 `@db.Uuid`（时间有序，不直接暴露自增计数，但会携带生成时间；这是 Prisma 侧默认值，实测列没有数据库默认值），内部表 MAY 用 `autoincrement()`，其余默认值函数见 [Schema 参考](https://www.prisma.io/docs/orm/v7/reference/prisma-schema-reference)。
- 团队约定：model 用 PascalCase 单数、表列用 snake_case 并靠 `@@map`/`@map` 对齐，理由是 TS 侧随 TS 惯例、DB 侧随 SQL 惯例。`@updatedAt` 由 client 维护：实测迁移里该列 NOT NULL 且无默认值，绕过 Prisma 写 SQL 必须自己填。
- 示例沿用[编码基线](coding-style.md#命名类型与金额)的整数最小单位。`amountMinor Int @map("amount_minor")` 映射到 PostgreSQL `integer`，读出为 `number`；实测 `1250` 可往返，`2147483648` 被拒绝。除了 `Number.isSafeInteger`，还 MUST 校验列的范围（有符号 32 位）和业务范围，例如是否允许负数。
- 超过 `Int` 范围而仍用整数最小单位时可选 `BigInt`，应用保留为 `bigint`；实测 `9007199254740993n` 可无损读回，但不能直接 `JSON.stringify`，须在 DTO 边界按契约编码，例如转十进制字符串。选择定点金额时可用 `Decimal @db.Decimal(18, 2)`；实测 `toFixed(2)` 保留 `12.50`，`toString()` 和 `JSON.stringify` 不保留尾零。MUST NOT 将 `bigint` 或 `Decimal` 转成 `Number` 做金额运算。SQLite 不支持 `@db.Decimal` 原生类型注解（CLI 校验实测为 `P1012`），不可据此推断两个库的精度一致。
- Prisma schema 的 `enum` 在 PostgreSQL 生成 `CREATE TYPE`；SQLite 也接受 schema `enum`，但实测生成 `TEXT` 列，无数据库枚举约束。TS 源码的枚举规则见[编码基线](coding-style.md#命名类型与金额)。`Json` 在 PostgreSQL 默认映射 `JSONB`，本例读回普通对象；数据库外键默认由 `relationMode = "foreignKeys"` 管理，在不支持外键的库才考虑 `"prisma"` 模式（[relationMode](https://www.prisma.io/docs/orm/v7/prisma-schema/data-model/relations/relation-mode)）。索引与约束设计归 `yx-database-design`。

## 生成、配置与实例化

- Prisma 7 起用 `prisma.config.ts` 配置 schema、迁移路径和 CLI 数据源，例如 `defineConfig({ schema: "prisma/schema.prisma", migrations: { path: "prisma/migrations" }, datasource: { url: env("DATABASE_URL") } })`（从 `prisma/config` 导入）。迁移命令需要 CLI 数据源 URL；只生成 client 不需要连接数据库，但加载配置时 `env("DATABASE_URL")` 仍要求该变量存在。团队统一使用 `prisma.config.ts`，见 [Config 参考](https://www.prisma.io/docs/orm/v7/reference/prisma-config-reference)。
- generator 用 `provider = "prisma-client"` 并指定 `output`，路径相对 schema。按本指南的 ESM 源码扩展名约定，可显式配置 `moduleFormat = "esm"`、`importFileExtension = "ts"`，在应用源码写 `import { PrismaClient } from "../generated/prisma/client.ts"`（生产由 tsc 改写说明符，见[运行与构建](coding-style.md#esm运行与构建)及[生成 client](https://www.prisma.io/docs/orm/v7/prisma-client/setup-and-configuration/generating-prisma-client)）。
- 生成目录加入 `.gitignore`，CI 安装依赖后显式执行 `prisma generate`。若把生成放到项目 `postinstall`，须确保该阶段能加载配置并取得生成器所需依赖与环境变量。`migrate dev` 不替代生成步骤，见 [Prisma Migrate](migrate.md)。
- 长驻服务默认每进程复用一个 `PrismaClient`；在 `src/db/client.ts` 创建 `new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 10 }), log: [{ emit: "event", level: "error" }, { emit: "event", level: "warn" }] })`，MUST NOT 每次请求创建实例。`emit: "stdout"` 输出日志，`emit: "event"` 则通过 `$on` 订阅；接入 pino 见[日志](logging.md)，断开时机见 [Fastify](fastify.md)。

## 查询

- 不指定 `select` / `omit` 时默认读取模型标量字段，不自动读取关系（实测含 `metadata`）；大表与敏感字段 MUST 用 `select` 限制投影（关联也按需投影），响应里不该出现的字段靠 `select` 加响应 schema 双重保证（[select 与 include](https://www.prisma.io/docs/orm/v7/prisma-client/queries/relation-queries)）。
- Prisma 没有懒加载，N+1 来自循环里逐条查询：实测 3 条订单逐条取 `device` 发了 4 条 SQL，改 `include: { device: true }` 或嵌套 `select` 后是 2 条（未启用 `relationJoins` 的本例；不同关系加载策略的 SQL 数量另行核实）；开发环境开 `query` 日志数 SQL 条数即可识别。
- 续页示例 `findMany({ take, skip: 1, cursor: { id }, orderBy: { id: "asc" } })`，首屏不传 `cursor` 与 `skip`；这里的 `skip: 1` 只跳过游标本身，不是深偏移分页；分页参数契约归 `yx-api-design`（[分页](https://www.prisma.io/docs/orm/v7/prisma-client/queries/pagination)）。

## 事务与连接池

事务边界由 service 拥有，路由不碰事务；依赖上一步结果的多步写入 MUST 用交互式事务并显式设置 `maxWait` 与 `timeout`（[事务](https://www.prisma.io/docs/orm/v7/prisma-client/queries/transactions)）。

```ts
// ---- src/features/orders/use-cases/place-order.ts（事务节选；此处库存和订单由同一模块持有，调用方已校验正整数 quantity 和 amountMinor 的业务及列范围）
export async function placeOrder(
  prisma: PrismaClient,
  input: { deviceId: string; quantity: number; amountMinor: number },
) {
  return prisma.$transaction(
    async (tx) => {
      const deducted = await tx.device.updateMany({
        where: { id: input.deviceId, stock: { gte: input.quantity } },
        data: { stock: { decrement: input.quantity } },
      });
      if (deducted.count === 0) throw new OutOfStockError(input.deviceId);
      return tx.order.create({ data: input });
    },
    { maxWait: 5_000, timeout: 10_000 },
  );
}
```

- 默认值实测：`timeout` 5000ms 到期抛 `P2028`（`Transaction API error: A commit cannot be executed on an expired transaction...`，`meta` 为 `{ operation: "commit", timeout: 5000, timeTaken: 6008 }`）；`maxWait` 默认 2000ms，连接池被占满时同样抛 `P2028`（`Unable to start a transaction in the given time.`，`meta` 为空）。事务里 MUST NOT 做慢 I/O 或长计算，超时按事务内实际工作量设。
- 回调内 MUST 用 `tx`，MUST NOT 用外层 `prisma`：实测外层写入不在事务里，回调抛错后 `tx` 的改动回滚而外层的改动已提交；验证回滚要在事务外重读。
- 需要更强隔离时显式 `isolationLevel: Prisma.TransactionIsolationLevel.Serializable`；实测两个 Serializable 事务读改同一行，后者抛 `P2034`（驱动错误中观察到 PostgreSQL SQLSTATE `40001`），捕获后重读重试或返回冲突。
- 纯写入的批量操作可用数组形式 `prisma.$transaction([...])`：实测第二步 `P2003` 失败后第一步已回滚；不要用 `Promise.all` 代替原子事务，它不提供整体回滚。升级 Prisma 后复测本节超时与错误码。
- 连接池由适配器背后的驱动管理：实测 URL 里的 `?connection_limit=1` 被忽略（6 个并发查询耗时不变），`pg.PoolConfig` 的 `max: 1` 才生效（6 个并发被串行化到 3s，6 个并发事务因 `maxWait` 抛 `P2028`）；`pg` 默认 `max` 为 10，默认 `connectionTimeoutMillis` 为 0（不设驱动取连接超时，不等于 Prisma 事务没有 `maxWait`）（[连接池](https://www.prisma.io/docs/orm/v7/prisma-client/setup-and-configuration/databases-connections/connection-pool)）。`max` 按 PostgreSQL `max_connections` 除以进程数规划，每个实例一个池，serverless 按并发实例数收敛。

## 并发控制

- 乐观锁：带 `version` 条件的 `updateMany({ where: { id, version }, data: { version: { increment: 1 } } })`，`count === 0` 即冲突，再查一次区分不存在与版本过期；实测 10 个并发取消同一订单恰好 1 个 `count` 为 1。唯一性靠数据库唯一约束兜底并处理 `P2002`，不用“先查再插”。
- 库存扣减用原子条件更新 `updateMany({ where: { id, stock: { gte: qty } }, data: { stock: { decrement: qty } } })`：实测 PostgreSQL 上库存 3 份、10 个并发恰好 3 个成功、库存归 0；MUST NOT 用“先读再写”。
- 悲观锁靠 `$queryRaw` 写 `SELECT ... FOR UPDATE`（[Raw SQL](https://www.prisma.io/docs/orm/v7/prisma-client/using-raw-sql/raw-queries)）：实测 PostgreSQL 上两个事务串行拿到锁；不要用 SQLite 代替 PostgreSQL 验证行锁行为。冲突后重读状态再判定业务规则，不盲目重放；证据选择见[验证指南](verification.md)。

## 错误码与映射

MUST 捕获具体的 `Prisma.PrismaClientKnownRequestError` 并在 service 内按 `code` 翻译成领域错误（找不到记录 → `OrderNotFoundError`，唯一冲突 → 对应的领域冲突错误），不让它穿透到路由；HTTP 状态码映射见 [Fastify](fastify.md)。以下是 PostgreSQL + `adapter-pg` 实测形态；`meta` 内嵌细节仅用于诊断，不作为跨版本契约：

| code | 场景 | `meta` 里的定位信息 |
|---|---|---|
| `P2002` | 唯一约束冲突 | 无 `meta.target`，索引名在 `meta.driverAdapterError.cause.constraint.index` |
| `P2003` | 外键冲突 | 同上，`cause.kind` 为 `ForeignKeyConstraintViolation` 或 `RestrictViolation` |
| `P2025` | `findUniqueOrThrow`/`update` 找不到记录 | `{ modelName, operation }` |
| `P2034` | 写冲突 / 序列化失败 | `meta.driverAdapterError.cause.originalCode` 为 `40001` |
| `P2028` | 事务超时或拿不到连接 | 超时有 `timeout`/`timeTaken`，拿不到连接为空 |
| `P1001` | 连不上数据库 | `meta.driverAdapterError.cause.kind` 为 `DatabaseNotReachable`，含 host/port |
