# Go PostgreSQL 迁移：goose 参考

> 受众：Go 后端开发者与发布维护者 ｜ 范围：goose SQL 文件、发布执行与失败后的检查 ｜ 最后核实：2026-11-30（见验证范围）

维护已有项目 SHOULD 沿用现有迁移工具。没有既有方案的新 Go/PostgreSQL 项目可参考 goose；用 goose 不要求应用改用 `database/sql`，迁移工具和 [应用数据访问](postgres.md) 分开选。团队不统一锁死版本；每个项目 SHOULD 为开发、CI 与发布固定同一经验证的工具版本，升级时复测。

本篇只规定工具接法。变更风险、兼容窗口、回填及恢复方案由 `yx-database-design` 的 [可演进迁移](../../../yx-database-design/references/migrations.md) 定义。

## 目录与 SQL 格式

- 迁移目录随服务源代码版本化，例如服务根目录 `migrations/`；具体目录尊重 [项目结构](structure.md) 和已有布局。
- SHOULD 默认用 SQL 迁移：便于审查实际 DDL、数据修改与事务边界，也便于用同一产物部署。确需 Go 迁移时要在项目自己的 goose runner 注册并验证，不能只丢 `.go` 文件到通用 CLI 的目录里。
- 迁移文件名用数字版本前缀和描述。`goose create create_tenant sql` 默认生成时间戳版本；已用顺序号的项目继续同一方案，合并时检查重复编号和先后依赖。
- 一份 SQL 文件恰有一个 `-- +goose Up`；`-- +goose Down` 可选，若有必须在其后。普通语句以 `;` 结束；过程体等含内部 `;` 的整条语句用 `-- +goose StatementBegin` / `-- +goose StatementEnd` 包住。

```sql
-- +goose Up
CREATE TABLE tenant (
    id bigint PRIMARY KEY,
    slug text NOT NULL UNIQUE
);

-- +goose Down
DROP TABLE tenant;
```

`Down` 这里只展示语法，在有租户数据时会删除数据。生产环境不把 `goose down` 当作应用的一键回滚；是否编写/执行 `Down` 取决于上游的恢复设计。不要用空操作伪装成可逆迁移。

## 执行入口

以下命令从服务根执行。发布环境由机密注入提供 `GOOSE_DBSTRING`，不把完整 DSN 写入仓库、命令参数或日志。执行有数据库访问的命令前，先确认目标环境和授权。

```sh
export GOOSE_DRIVER=postgres
export GOOSE_MIGRATION_DIR=./migrations

goose validate  # 文件和注解检查；不执行 SQL
goose status    # 连目标库确认已应用与待执行版本
goose up        # 应用待执行迁移
goose status    # 再查状态，并检查关键对象和数据
```

- `validate` 是离线结构检查，不能发现所有 PostgreSQL SQL 错误，也不能证明能从存量库升级。指定目标版本时用 `goose up-to VERSION`；核对版本与实际发布产物一致。
- 团队默认由单一发布任务串行执行，不让所有应用副本启动时抢跑迁移。MUST 明确排他机制（例如发布平台对目标库串行化），不能把 goose 版本表当作互斥锁；若自行嵌入 Provider，按项目版本核对 locker 支持并显式启用和测试。
- 迁移任务使用具备必要 DDL 权限的独立角色；应用运行角色不为迁移长期提权。固定使用同一迁移目录与版本表；如改表名或 schema，先核对历史记录如何接续，不能换表后直接 `up`。

## 事务与失败处理

- goose 默认按迁移文件用事务执行，不是一次 `up` 的所有文件共用一个事务：后续文件失败，不代表此前已成功的文件被撤回。
- 某些 PostgreSQL 命令不能在事务块内运行，例如 `CREATE INDEX CONCURRENTLY`。确需时把这类操作单独放进一份文件，用 `-- +goose NO TRANSACTION`；它作用于整份 SQL 文件，Up 和 Down 都受影响。

```sql
-- +goose NO TRANSACTION
-- +goose Up
CREATE INDEX CONCURRENTLY tenant_slug_lookup_idx ON tenant (lower(slug));

-- +goose Down
DROP INDEX CONCURRENTLY tenant_slug_lookup_idx;
```

- 非事务迁移可能在未记为已应用时已留下副作用。失败后 MUST 同时核对 goose 状态和实际数据库对象；并发建索引还要确认索引是否有效，再按批准的方案处理。MUST NOT 为让 CI 变绿而盲目重跑、补版本记录，或用 `IF NOT EXISTS` 掩盖同名对象的定义或状态差异。
- 默认不要打开 `-allow-missing` 或 `-no-versioning` 绕过版本问题。遇到缺失或乱序，先比较发布记录和产物，判断是分支合并冲突还是库的状态漂移。

## 验证与来源

- CI SHOULD 在实际支持的 PostgreSQL 上验证空库 `up`、从代表性旧版本带数据升级、再次 `up` 无待执行项；对明确可逆的迁移再独立验证 `down` 与重跑。断言真实对象与数据，不只看退出码。其余证据选择见 [Go 验证](verification.md)。
- 实测（goose v3.30.2、Go 1.27.4、PostgreSQL 18.7）：在专用容器运行 `validate`、`status`、空库 `up-to 1`、插入样本后 `up`；重复 `up` 无待执行项，索引迁移 `down` 后重跑恢复有效索引，样本在升级后保留。另注入除零错误：默认事务撤回前置建表；加 `NO TRANSACTION` 时前置建表残留，两种失败均未记为已应用。
- 未实测：Go 迁移注册、自定义 locker、多任务争用、生产权限和大表迁移；未模拟并发索引失败后留下无效索引。
- 官方来源：[goose 上游 CLI 与 SQL 格式](https://github.com/pressly/goose)、[goose Provider API](https://pkg.go.dev/github.com/pressly/goose/v3)、[PostgreSQL CREATE INDEX](https://www.postgresql.org/docs/current/sql-createindex.html)。
