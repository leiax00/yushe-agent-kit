# Prisma Migrate

> 受众：TypeScript 后端开发者 ｜ 范围：Prisma 迁移与验收 ｜ 最后核实：2026-11-29（Prisma 7.10.1、Node 26.13.1、PostgreSQL 18.7）

本文件是迁移生成、审阅、漂移检测、各环境命令边界、演进策略与 seed 的权威定义。不覆盖：建哪张表、加什么索引、回填与锁的通用原则归 `yx-database-design`，client 与事务见 [Prisma](prisma.md)，CI 命令清单见[验证指南](verification.md)。实测版本只说明证据，Node 支持状态见 [Prisma](prisma.md#版本与安装)；官方依据为 [Prisma Migrate](https://www.prisma.io/docs/orm/v7/prisma-migrate)。

## 迁移文件与日常流程

迁移目录随源码入库：`prisma/migrations/<timestamp>_<name>/migration.sql` 加 `migration_lock.toml`（文件头写着 "It should be added in your version-control system"）。根据 schema diff 生成的 `migration.sql` 是草稿，MUST 人工审阅后再应用（[自定义迁移](https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/customizing-migrations)）。

```text
# ---- prisma/migrations/
20261129035132_init/migration.sql
20261129035400_add_constraints/migration.sql   # 手写 SQL 也在同一目录
migration_lock.toml                            # provider = "postgresql"
```

- 开发用 `prisma migrate dev --name add_order_version`：它在 shadow 库重放历史检测漂移，应用未应用的迁移，再为 schema 变化生成并应用新迁移；实测输出 `Applying migration ...` 后以 `Your database is now in sync with your schema.` 结束。Prisma 7 起不再顺带 `prisma generate`（实测应用迁移后仍无生成物），MUST 另跑生成命令。
- 漂移时 `migrate dev` 提示需要重置；实测 stdin 非终端时退出 130、未重置。重置会清库，`migrate dev` MUST NOT 指向共享库或生产库（[开发与生产](https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/development-and-production)）。
- 先用 `migrate dev --create-only` 生成新迁移草稿，审阅或手改 SQL 后再用 `migrate dev` 应用。实测新草稿未应用，此时 `migrate status` 退出 1；`--create-only` 不是只读检查，仍会执行开发迁移流程。
- 迁移 SQL 绑定 provider：SQLite 与 PostgreSQL 的迁移文件不通用，开发与生产用不同数据库时 MUST 各维护一套历史，`migration_lock.toml` 不一致时 Prisma 拒绝执行（[已知限制](https://www.prisma.io/docs/orm/v7/prisma-migrate/understanding-prisma-migrate/limitations-and-known-issues)）。

## shadow database

- shadow 库用来重放迁移历史，是漂移检测与新迁移生成的基准（[shadow database](https://www.prisma.io/docs/orm/v7/prisma-migrate/understanding-prisma-migrate/shadow-database)）。未显式配置 shadow 库时，Prisma 在 PostgreSQL 上自动管理临时库；要求用户是超级用户或有 `CREATEDB`，否则 `migrate dev` 报 `P3014: Prisma Migrate could not create the shadow database`。托管库不给该权限时在 `prisma.config.ts` 配 `datasource.shadowDatabaseUrl` 指向独占的临时用途库，MUST NOT 复用开发或生产库的 URL；Prisma 会重置指定的 shadow 库。
- `prisma migrate diff` 只要一侧是 migrations 目录（`--from-migrations`/`--to-migrations`）也要 shadow：实测报 `You must set datasource.shadowDatabaseUrl in your prisma.config.ts if you want to diff a migrations directory.`
- SQLite 的临时库管理依连接器而异，不套用 PostgreSQL 的 `CREATEDB` 要求。

## 自定义 SQL 与已应用迁移

schema 表达不了的对象（如 `CHECK` 约束、列注释和触发器）用 `--create-only` 生成迁移后补写 SQL 并审阅。部分索引也可写 SQL；若要用 Prisma schema 声明，按所用版本核对 [`partialIndexes` 支持状态](https://www.prisma.io/docs/orm/v7/prisma-schema/data-model/indexes#configuring-partial-indexes-with-where)。本例未启用该特性：SQL 中的约束、索引、注释和触发器均生效，但删掉手写的部分索引后 `migrate dev` 仍报 `Already in sync`，`migrate diff` 也未报告差异。对未纳入 Prisma 比较范围的对象另做数据库目录查询或行为检查。

```sql
-- ---- prisma/migrations/20261129035400_add_constraints/migration.sql
ALTER TABLE "devices"
  ADD CONSTRAINT "devices_stock_non_negative" CHECK ("stock" >= 0);

CREATE INDEX "orders_pending_idx"
  ON "orders" ("created_at")
  WHERE "status" = 'PENDING';

COMMENT ON COLUMN "orders"."amount_minor" IS '订单金额，最小货币单位（如分）';
```

- 已应用到共享库的迁移文件 MUST NOT 再改（[迁移历史](https://www.prisma.io/docs/orm/v7/prisma-migrate/understanding-prisma-migrate/migration-histories)）：实测把已应用迁移里的 `VARCHAR(200)` 改成 `300` 后，`migrate dev` 报 `The migration ... was modified after it was applied.` 并要求重置。删除已应用目录也会破坏历史；本例删掉初始迁移后，shadow 重放后续迁移直接报 `P3006`。修正一律用新迁移。

## 漂移检测与 CI 门禁

- `migrate status` 比对本地迁移目录与 `_prisma_migrations`，不比对实际表结构：实测手工加列、库里多出本地已删的迁移，它都报 `Database schema is up to date!`，不能当漂移检测用。未应用或失败的迁移实测退出 1；失败时会给出 `migrate resolve` 指引，也不能把退出 1 限定为单一成因。
- `migrate diff` 比较真实结构：`--from-config-datasource --to-schema prisma/schema.prisma --exit-code` 无差异退出 0、有差异退出 2（实测手工加列后输出差异），不需要 shadow。CI 在 `migrate deploy` 之后跑它做门禁，检查 Prisma 能比较的结构，不替代对自定义对象与数据的验收；`--script` 输出可执行 SQL 供审阅（[CLI 参考](https://www.prisma.io/docs/orm/v7/reference/prisma-cli-reference)）。

## 环境与命令边界

| 命令 | 用在哪 | 对数据的影响 |
|---|---|---|
| `migrate dev` | 本地开发 | 漂移时要求重置，同意即清库；需要 shadow 权限 |
| `migrate deploy` | CI、生产 | 只应用未应用的迁移，不重置、不检测漂移 |
| `migrate status` | 任何环境 | 比对本地迁移与数据库迁移历史，不验证结构 |
| `migrate diff --exit-code` | CI 门禁 | 配置数据源对比 schema 时不写目标库；若对比迁移目录则会重放到 shadow 库 |
| `migrate resolve` | 修复历史 | 只改 `_prisma_migrations`，不执行 SQL |
| `migrate reset` | 本地开发 | 清库并重放，MUST NOT 对共享库用 |
| `db push` | 原型 | 不写迁移历史，丢数据需 `--accept-data-loss` |

- CI 与生产用 `migrate deploy`：只应用未应用的迁移，不生成、不重置、不检测漂移（实测库有漂移与数据时输出 `No pending migrations to apply.`，数据保留）；不需要 shadow 权限，实测无 `CREATEDB` 的用户也能跑。
- 迁移失败：实测迁移执行无效 SQL 报 `P3018`、退出 1 并记为失败；再次 `deploy` 报 `P3009: migrate found failed migrations in the target database, new migrations will not be applied.`。按[补丁与热修](https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/patching-and-hotfixing)处理：人工回退已执行的部分后 `migrate resolve --rolled-back <name>` 再 deploy，或人工补完剩余步骤后 `migrate resolve --applied <name>`。两种 `resolve` 都只登记历史，不替你回滚或执行 SQL。
- `migrate reset` 清空并重放全部迁移（`--force` 跳过确认），MUST NOT 对共享库或生产库用。
- `db push` 只同步 schema，不生成也不更新迁移历史（[原型模式](https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/prototyping-your-schema)）：实测删掉有非空值的 `note` 列会报告数据丢失，非交互下直接失败，`--accept-data-loss` 才执行，`--force-reset` 先清库。团队约定：只用于原型或一次性演示，MUST NOT 进 CI 与生产，理由是它没有可审阅的历史。
- 已有数据库第一次接入迁移历史时做 baseline（[baselining](https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/baselining)）：实测对非空库直接 `deploy` 报 `P3005: The database schema is not empty.`，对每个已存在的迁移跑 `migrate resolve --applied <name>` 标记为已应用后 status 干净。前提是库结构与迁移历史真的一致：实测 `db push` 建出的库缺 CHECK、额外索引和额外表，`status` 照样干净；先用 `migrate diff --script` 核对可比较的结构，再独立检查未覆盖的对象，补齐后才登记。

## 无降级迁移与演进

Prisma Migrate 不生成 down 迁移（[生成 down 迁移](https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/generating-down-migrations) 只是 shadow 库加 diff 的变通），回滚策略是前滚修复加备份，应用回滚与数据恢复分开考虑。schema 演进用扩展/收缩（官方称 expand and contract）：先加新列或新表并双写，发布；分批回填并核对；切读，发布；观察后再发布删除旧结构的迁移。破坏性变更拆法：删列分两次发布（先停止写入与读取，确认无依赖后再删）；改类型先加新列双写回填再切读删旧列；重命名视同加列加回填，不用会丢数据的 `DROP COLUMN + ADD COLUMN`。

## 数据迁移与大表 DDL

- 数据迁移与结构迁移分成不同的迁移文件，回填按稳定主键分批，批次与锁的通用原则归 `yx-database-design`。
- 不要假定迁移文件整体原子提交。实测未显式开启事务时，建表和插入成功后第三条 SQL 失败（`P3018`），前两步仍已落库。失败后 MUST 核对实际结构和数据再 `resolve`；重跑前验证幂等条件，不把 `IF NOT EXISTS` 当成对象定义正确的证明。
- 本例 `CREATE INDEX CONCURRENTLY` 写在独立迁移中可成功应用并产生有效索引；MUST NOT 放进 `BEGIN`/`COMMIT`（PostgreSQL 规定它不能在事务块里执行，[CREATE INDEX](https://www.postgresql.org/docs/18/sql-createindex.html)）；大表加列、加索引的耗时与锁按所用版本核实。

## seed 与验收

- Prisma 7 的 seed 命令配在 `prisma.config.ts` 的 `migrations.seed`（如 `"tsx prisma/seed.ts"`），`prisma db seed` 原样执行它（[Seeding](https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/seeding)）；实测显式执行 `db seed` 两次仍只有一条种子记录，`migrate reset --force` 之后未自动运行 seed。seed 用 `upsert` 保证可重复。团队约定：seed 只用于开发与演示，生产的数据变更走迁移，理由是 seed 不在迁移历史里、无法审计与重放。
- 验收：`migrate status` 干净、`migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` 退出 0、关键路径用例在真实库通过（见[验证指南](verification.md)）；只生成脚本时报告未执行，不说迁移成功。升级工具或数据库后复测关键行为与退出码，不依赖提示原文。
