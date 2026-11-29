# Alembic 迁移

本文件是迁移生成、审阅与执行纪律的权威定义。不覆盖：改哪张表、加什么索引、回填与扩缩容策略归 `yx-database-design`；ORM 用法见 [SQLAlchemy](sqlalchemy.md)。实测环境：Alembic 1.20.1、SQLAlchemy 2.1.9、SQLite。生产用 PostgreSQL 时，SQLite 的结论 MUST NOT 外推。

## 初始化

- `alembic init -t async`：Alembic 自身没有异步 API，`env.py` 用 `async_engine_from_config` 加 `run_sync` 包在 `asyncio.run` 里（[Cookbook](https://alembic.sqlalchemy.org/en/latest/cookbook.html#using-asyncio-with-alembic)）。实测（1.20.1）：生成的 `env.py` 从 `sqlalchemy` 导入 `pool`，不是从 `alembic`。
- 迁移目录随源码维护并提交；`target_metadata` 指向应用的 `Base.metadata`；连接串来自配置，MUST NOT 写死在 `env.py`。
- SQLite MUST 在 `context.configure` 里开 `render_as_batch=True`，否则多数 `ALTER` 不可用；PostgreSQL 上它退化为普通 `ALTER`，官方认为可以全局开启（[Batch](https://alembic.sqlalchemy.org/en/latest/batch.html)）。
- 日常命令：`alembic revision --autogenerate -m "..."`、`alembic upgrade head`、`alembic downgrade -1`。

## autogenerate 只是草稿

MUST 人工审阅每一份自动生成的迁移后再执行；官方也说明它并非完美（[Autogenerate](https://alembic.sqlalchemy.org/en/latest/autogenerate.html#what-does-autogenerate-detect-and-what-does-it-not-detect)）。实测（1.20.1）它会漏掉或做错：

| 模型里的变化 | autogenerate 的结果 |
|---|---|
| 列改名 | 生成“加列 + 删列”，不是改名，数据不会跟着走 |
| 给已有表新增 CHECK | 生成空迁移；CHECK 比较是 opt-in 插件 `alembic.ext.checkconstraint_byname` |
| 删除匿名约束 | 完全检测不到；定义 `naming_convention` 后才检出 `remove_constraint` |
| 批模式重建带无名 CHECK 的表 | CHECK 丢失，只有一条 `UserWarning` |
| 删除带匿名 UNIQUE 的列 | 升级时报 `Constraint must have a name` |
| 写在 `mapped_column(...)` 里的列级 CHECK | `create_table` 里没有它 |

列类型变更默认会比较；server default 的比较需显式开启 `compare_server_default`。

## 命名约定与 op.f()

- MUST 在 `Base.metadata` 上定义命名约定，让约束名可预测、可定位（[Naming](https://alembic.sqlalchemy.org/en/latest/naming.html)）：

```python
CONVENTION = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}
```

- `%(constraint_name)s` 取短名：`CheckConstraint("price >= 0", name="non_negative")`。实测：传 `ck_team_non_empty` 这样的完整名会被再套一层，得到 `ck_team_ck_team_non_empty`。
- 手写迁移里传**完整**约束名时用 `op.f()` 或 `batch_op.f()` 包裹，表示“已是最终名”。实测：未包裹时 Alembic 再套一次命名约定，报 `No such constraint`。
- 批模式内 `batch_op.create_check_constraint(name, condition)` 不传表名，表名已隐含。

## SQLite 批模式的边界（实测）

批模式用“建新表、拷数据、删旧表、改名”模拟 `ALTER`，由此有三条边界：

- 外键开关开启（`PRAGMA foreign_keys=ON`）且子表有数据时，重建被引用的父表报 `FOREIGN KEY constraint failed`；子表为空时成功。
- 被约束引用的列改名，只改名会失败（`no such column`）：MUST 先删约束、改名、再按新列名重建。下面这份迁移实测可运行，升级与降级都保留数据：

```python
def upgrade() -> None:
    with op.batch_alter_table("team") as batch_op:
        batch_op.drop_constraint(batch_op.f("ck_team_non_empty"), type_="check")
        batch_op.alter_column(
            "name", new_column_name="title", existing_type=sa.String(50)
        )
        batch_op.create_check_constraint("non_empty", sa.text("title <> ''"))


def downgrade() -> None:
    with op.batch_alter_table("team") as batch_op:
        batch_op.drop_constraint(batch_op.f("ck_team_non_empty"), type_="check")
        batch_op.alter_column(
            "title", new_column_name="name", existing_type=sa.String(50)
        )
        batch_op.create_check_constraint("non_empty", sa.text("name <> ''"))
```

- 改名后基于列名的约束名不会跟着变（`uq_team_name` 仍指向 `title`），下一次 autogenerate 会提示删旧建新，属预期；失败的批操作可能残留 `_alembic_tmp_*` 中间表（实测：`table _alembic_tmp_team already exists`），修正后需人工清理。

PostgreSQL 原生支持这些 `ALTER`，但锁行为与耗时不同：大表加列带默认值、建索引等操作按所用版本核实。

## 纪律

- 已应用的迁移 MUST NOT 修改，修正用新的迁移。这是社区通行纪律，Alembic 官方文档没有对应原文。
- 每份迁移 MUST 在与生产同版本的数据库上同时测试 `upgrade` 与 `downgrade`；autogenerate 生成的降级同样要审阅。
- 部署顺序：先发向后兼容的迁移（加可空列、加索引），再切代码，最后用后续迁移清理（删列、加约束）；数据迁移与结构迁移分成不同的迁移（[数据迁移](https://alembic.sqlalchemy.org/en/latest/cookbook.html#data-migrations-general-techniques)）。

## 审阅清单

生成或手写迁移后逐项核对：改名是否被识别成增删；新增与删除的约束是否都有名字；可空性与默认值是否符合预期；是否需要数据回填；索引是否需要并发创建；`downgrade` 是否可逆、有数据时是否安全；语句在目标方言上是否可执行。
