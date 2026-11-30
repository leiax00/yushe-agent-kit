# TypeScript 验证指南

> 受众：TypeScript 后端开发与评审者 ｜ 范围：测试证据与合入门禁 ｜ 最后核实：2026-11-29（工具链与数据库 fixture）

改动小就跑相关用例；涉及风险边界时按下表增加行为验证。编码规则与脚本在[编码基线](coding-style.md)定义；本指南不把编译或 lint 当作运行验证。

## 测试入口

- 团队约定：用 Vitest，`tests/` 按领域组织，文件名以 `.test.ts` 结尾；使用 `vitest run` 跑一次。测试公开入口，不锁定内部函数和调用顺序。
- 运行测试与类型检查是两道门禁：`vitest run` 验证行为，`tsc --noEmit -p tsconfig.json` 检查源码、测试和纳入的工具配置；`vitest --typecheck` 不替代项目的 `typecheck` 脚本。
- 启用覆盖率时，让 `@vitest/coverage-v8` 与 Vitest 兼容，显式限定应用源码并排除生成产物；阈值按项目实际设定。覆盖率帮助发现遗漏，不能证明业务正确。

## HTTP 与外部边界

- Fastify 路由用 `app.inject()` 验证状态码、响应头或响应体；用例结束 `await app.close()` 释放应用资源。它不经过 socket；停机、连接和信号要起真实监听端口并驱动请求。
- 单测可替换时钟、出站 HTTP 等外部边界，不 mock 被测逻辑。出站 HTTP 替身应拒绝未登记请求并在结束时还原；若测真实集成，则单独配置目标与凭证。

```ts
it("不存在的订单返回 404", async () => {
  const app = buildApp();
  try {
    const res = await app.inject({ method: "GET", url: "/orders/o_nope" });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ message: "order o_nope not found" });
  } finally {
    await app.close();
  }
});
```

## 持久化与隔离

- 持久化用例 MUST 用真实数据库，不以 mock Prisma client 代替。涉及列约束、并发、锁、隔离级别或迁移，MUST 在与生产同主版本的 PostgreSQL 上验证；SQLite 回滚夹具不代表 PostgreSQL 行为。
- 若用事务回滚隔离数据，测试体必须通过该事务的 `tx` 读写；测试体成功后抛专用哨兵，外层只认同一个哨兵并重新抛出其他错误。事务边界见 [Prisma](prisma.md)。
- 并发用例不能靠单事务夹具证明。用隔离的测试库或 schema，建立独立事务并确保用例结束后清理；迁移需要从代表性的旧结构和数据开始。

```ts
const rollback = new Error("rollback fixture");

async function withTx(body: (tx: Prisma.TransactionClient) => Promise<void>) {
  try {
    await prisma.$transaction(async (tx) => {
      await body(tx);
      throw rollback;
    });
  } catch (err: unknown) {
    if (err !== rollback) throw err;
  }
}
```

## 按风险选择可观察结果

| 变化 | 应观察的结果 | 规则出处 |
|---|---|---|
| 事务回滚 | 后续步骤失败后，事务外重读确认无部分写入 | [Prisma](prisma.md) |
| 并发扣减、幂等写入 | 独立事务并发争用时不超卖；同一幂等键只产生一笔业务记录 | [Prisma](prisma.md)、[Fastify](fastify.md) |
| PATCH 缺失与 `null` | 分别验证保持原值、清空或拒绝，按契约断言 | [Zod 校验](validation.md) |
| 越权 | 跨租户资源不可见或拒绝，请求体不能覆盖可信范围 | [Fastify](fastify.md) |
| 查询次数（N+1） | 列表查询数不随结果行数线性增长 | [Prisma](prisma.md) |
| 迁移与恢复 | 目标数据库部署前后校验结构和存量数据，并演练既定恢复路径 | [迁移](migrate.md) |
| 优雅停机 | 真实进程收到 `SIGTERM` 后停止接新连接、处理在途请求并释放连接 | [Node.js 运行时](nodejs.md) |

## CI 命令清单

```bash
pnpm install --frozen-lockfile
pnpm exec prisma generate  # 仅 Prisma 项目；先于任何引用生成 client 的检查
pnpm run format           # prettier --check .，不写入工作树
pnpm run lint
pnpm run typecheck         # 检查用配置：源码、测试与工具配置
pnpm run test
pnpm run build             # 构建用配置：仅应用源码及其依赖
```

- npm 项目用 `npm ci` 安装，生成命令用 `npx prisma generate`，脚本用 `npm run <脚本>`。CI 不更新锁文件或自动修复格式。
- 需要数据库的 CI 测试，先初始化隔离数据库，再执行测试。生成 client 不是迁移；生成目录仍要参与编译，但按[编码基线](coding-style.md#eslint-与-prettier)从 lint 和 format 排除。
- pre-commit 可执行相关快检；合入以 CI 为准。交付时记录实际命令、结果和未覆盖项，不把 fixture 结果外推为部署验收。

## 本次实测与资料

- HTTP fixture：Node 26.13.1、TypeScript 7.0.2、Fastify 5.12.8、Vitest 5.1.2。应用注入用例通过；生产构建将源码相对 `.ts` 说明符改写为 `.js`。
- 工具链配置：生成目录在 lint 与 format 的扫描范围外，构建仍产出其中的 TypeScript 模块；测试与 Vitest 配置未进入 `dist/`。
- SQLite fixture：Prisma 7.10.1 先生成 client，再验证事务内可见、事务外回滚、用例隔离与业务异常传播。安装脚本曾提示 Node 兼容限制，本次用例通过不等于上游承诺支持该组合。
- PostgreSQL 专题的数据验证使用 PostgreSQL 18；具体复测行为以 [Prisma](prisma.md) 与[迁移](migrate.md)为准，不从 SQLite 结果外推。
- 工具入口：[Vitest 测试类型](https://vitest.dev/guide/testing-types)与[覆盖率](https://vitest.dev/guide/coverage)、[Fastify 测试](https://fastify.dev/docs/latest/Guides/Testing/)。
