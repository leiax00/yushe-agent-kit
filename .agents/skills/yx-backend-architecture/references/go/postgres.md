# Go PostgreSQL 数据访问

> 受众：Go 后端开发者 ｜ 范围：pgx 连接池、显式 SQL、事务与错误边界 ｜ 最后核实：2026-11-30（见验证范围）

团队默认：没有既有数据访问基线的新 PostgreSQL 服务 SHOULD 用 `pgxpool` 与显式参数化 SQL。存量 `database/sql` 或 GORM 项目 SHOULD 保留现有方案，不为采纳本指南另开连接池或重写仓储。以下 `pgx` 行为以项目实际依赖为准，示例版本不是团队门槛。

这里定义 Go 调用边界；表、索引、隔离级别选择与并发策略由 `yx-database-design` 定义。迁移工具另见 [Go 迁移](migrations.md)。

## 池的装配与生命周期

- 在进程装配处用 `pgxpool.ParseConfig` 解析 DSN，再用 `pgxpool.NewWithConfig` 创建池。同一数据源默认复用一个池；MUST NOT 为每次请求创建池。DSN 注入和日志脱敏分别见 [配置](config.md) 与 [日志](logging.md)。
- 建池成功不代表可连库。若数据库是启动必需依赖，SHOULD 用独立的有界启动 context 调用 `pool.Ping`；失败时关闭池并返回错误。不要用启动 context 替代后续请求 context。
- `MaxConns` SHOULD 按数据库连接上限、服务副本数、任务进程和维护余量计算，不照抄单进程默认值。根据压测和运行观测再调空闲时间、连接寿命及抖动；池满时观察获取连接耗时、取消次数和占用量（`pool.Stat()`）。
- 关闭服务时先停止接收工作并收敛在途请求、后台任务，再 `pool.Close()`；它会等待借出的连接归还。需要手动 `Acquire` 时成功后立即安排 `Release`；普通单次查询直接用池即可。

## 查询和错误边界

- SQL 的值 MUST 用 `$1`、`$2` 等绑定参数；不得把输入拼进 SQL。参数不能替代标识符、关键字或排序方向；可变结构从程序内固定白名单选择 SQL 片段，不直接使用请求文本。
- 读列显式列出，`Scan` 顺序与列一致，nullable 列显式表达 NULL。`QueryRow` 的错误（含 `pgx.ErrNoRows`）在 `Scan` 返回。多行 `Query` 成功后安排 `defer rows.Close()`，迭代结束 MUST 检查 `rows.Err()`；提前退出也要关，以便池及时回收连接。
- 对 `Exec` 用 `RowsAffected()` 判断条件写入是否匹配；对 `RETURNING` 用 `QueryRow(...).Scan(...)`。零行是否为不存在、状态冲突或幂等成功由用例定义，而不是驱动默认值。
- 错误加操作上下文并保留 `%w`。用 `errors.Is(err, pgx.ErrNoRows)` 识别无记录；服务层按用例语义翻译，HTTP 层不直接暴露驱动错误。取消或超时也不等同于无记录。`database/sql` 对应的无记录哨兵为 `sql.ErrNoRows`。
- 需要识别数据库拒绝原因时，用 `errors.As` 提取 `*pgconn.PgError` 再读 `Code`；如 `23505` 是唯一约束冲突，存在多个唯一约束时可按 `ConstraintName` 区分。不得匹配本地化错误文本，或把 SQL、参数和约束细节原样返回调用方。

## 事务由用例收口

- 用例确定原子范围；仓储通过消费方所需的最小查询方法接收当前执行者。同一事务内所有查询 MUST 经同一个 `tx`，不能混用外层池（外层操作不参与回滚，池满时还可能等不到连接）。
- `pgxpool.BeginTx` 的 context 约束取连接和 `BEGIN`，不会在 context 取消时自动回滚。MUST 显式提交或回滚；事务内查询使用当前请求或其子 context。回滚用独立且有上限的清理 context，保留请求值但不继承取消与截止时间。不要把这条 pgx 语义套用到 `database/sql.BeginTx`，后者会在传入 context 取消时回滚。
- 只有 `Commit` 成功才报告事务成功。若提交时断连或超时导致结果未知，先按业务唯一键或幂等键核实，不盲目重放。回滚异常不得覆盖原始错误；可以合并或单独记录，已关闭事务的 `pgx.ErrTxClosed` 除外。

下面用一个很薄的事务封装展示资源归属；项目已有等价封装时复用，不要求通用仓储框架。

```go
import (
    "context"
    "errors"
    "fmt"
    "time"

    "github.com/jackc/pgx/v5"
    "github.com/jackc/pgx/v5/pgxpool"
)

func inTx(ctx context.Context, pool *pgxpool.Pool, fn func(pgx.Tx) error) (err error) {
    tx, err := pool.BeginTx(ctx, pgx.TxOptions{})
    if err != nil {
        return fmt.Errorf("begin transaction: %w", err)
    }
    defer func() {
        cleanup, cancel := context.WithTimeout(context.WithoutCancel(ctx), 2*time.Second)
        defer cancel()
        if rbErr := tx.Rollback(cleanup); rbErr != nil && !errors.Is(rbErr, pgx.ErrTxClosed) {
            err = errors.Join(err, fmt.Errorf("rollback transaction: %w", rbErr))
        }
    }()
    if err := fn(tx); err != nil {
        return err
    }
    if err := tx.Commit(ctx); err != nil {
        return fmt.Errorf("commit transaction: %w", err)
    }
    return nil
}
```

`2*time.Second` 只是示例预算；`context.WithoutCancel` 依赖 Go 1.21 起的标准库 API，较旧项目可用独立有界 context 实现同样的清理语义，不为复制示例强制升级。

## 并发与 sqlc

- 池可供多个 goroutine 使用，单个事务及其底层连接不可当作并发安全的工作队列。同一事务中的调用按序；独立工作才用各自连接或事务，并按 [并发](concurrency.md) 约束并发量和退出。
- Go 侧把事务的读、判断及写保留在同一用例；例如原子条件更新 `UPDATE inventory SET stock = stock - $2 WHERE id = $1 AND stock >= $2`，在入口校验 `$2 > 0` 后读取影响行数。重试 `40001`（序列化失败）、`40P01`（死锁）的前提与边界归 `yx-database-design`；识别 SQLSTATE 后应从事务入口重试，不单独重跑失败的语句。
- MAY 按需引入 sqlc：查询较多且稳定、手写 `Scan` 容易失配时，考虑由 SQL 生成类型化 Go 方法。仍以 SQL 与迁移为输入；项目应明确生成步骤和产物策略。使用 `pgx/v5` 生成模式时，事务内将查询对象绑定到 `tx`（如生成的 `WithTx(tx)`），不使用绑定外层池的对象。
- 不把 sqlc 当作启动门槛，不要求 GORM 或 `database/sql` 项目切换；保持现有参数绑定与事务 API，并验证当前驱动的取消、事务和资源归还语义。

## 验证与来源

- 验证优先使用实际 PostgreSQL：断言事务外观察到的最终状态和池可用性；模拟仓储仅覆盖用例分支。场景选择见 [Go 验证](verification.md)。
- 实测（Go 1.27.4、pgx v5.13.0、PostgreSQL 18.7）：用专用容器运行 `go test -race -count=1`，通过参数化写读、无记录、唯一约束错误、提前关闭行集及示例事务的提交/回滚。取消 Begin 使用的 context 后，单连接池仍被事务占用；用独立清理 context 回滚后，复用同一后端连接且未留下写入。10 个并发条件更新对 3 份库存恰好成功 3 次，余量为 0。
- 未实测：sqlc 生成与 GORM / `database/sql` 路径、死锁或序列化冲突重试、提交结果未知的故障恢复，以及生产副本数下的池容量。
- 官方来源：[pgx 事务与连接](https://pkg.go.dev/github.com/jackc/pgx/v5)、[pgxpool](https://pkg.go.dev/github.com/jackc/pgx/v5/pgxpool)、[pgconn](https://pkg.go.dev/github.com/jackc/pgx/v5/pgconn)、[Go database/sql](https://pkg.go.dev/database/sql#DB.BeginTx)、[PostgreSQL SQLSTATE](https://www.postgresql.org/docs/current/errcodes-appendix.html)、[sqlc 与 pgx](https://docs.sqlc.dev/en/stable/guides/using-go-and-pgx.html)。
