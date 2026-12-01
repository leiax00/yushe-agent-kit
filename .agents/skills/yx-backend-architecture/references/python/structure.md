# Python 项目结构与模块边界

本文定义 FastAPI + SQLAlchemy 服务的目录、对象归属和模块公开面。路由行为见 [FastAPI](fastapi.md)，事务见 [SQLAlchemy](sqlalchemy.md)，迁移见 [Alembic](alembic.md)，跨语言原则见[通用原则](../common/common.md)。不把本约定套到 Django 等其他框架。

## 默认按业务包组织

[FastAPI 大型应用指南](https://fastapi.tiangolo.com/tutorial/bigger-applications/)示范 `APIRouter` 与 `include_router`，不规定业务层或 ORM 的布局。[FastAPI 社区实践](https://github.com/zhanymkanov/fastapi-best-practices#project-structure)给出按领域放 `router.py`、`schemas.py`、`service.py` 和 `models.py` 的做法；[Netflix Dispatch 的 incident 包](https://github.com/Netflix/dispatch/tree/main/src/dispatch/incident)展示了普通模块与 `priority/`、`severity/` 等子能力包并存。以下是在这些做法上制定的团队默认，不是 FastAPI 要求。

```text
shop/
├── pyproject.toml
├── src/shop/
│   ├── main.py                   # 应用装配、include_router
│   ├── core/                     # 配置、Session 工厂等跨域技术设施
│   ├── orders/
│   │   ├── router.py             # APIRouter、HTTP 错误映射
│   │   ├── schemas.py            # Pydantic 请求／响应
│   │   ├── service.py            # 应用函数、业务输入／结果与用例错误
│   │   └── models.py             # SQLAlchemy 映射
│   └── inventory/                # 另一业务包
├── migrations/
└── tests/
    ├── orders/
    └── inventory/
```

新建多业务域服务 SHOULD 按业务分包，不把不同域的逻辑归到全局 `services/` 或 `models/`。单一资源的小服务 MAY 直接采用 [FastAPI 官方示例的入口组织](https://fastapi.tiangolo.com/tutorial/bigger-applications/)。只建有内容的模块，普通包所需的 `__init__.py` 在树中省略。

## 业务增长时怎么拆

当同一职责需要按资源或用例拆成多个模块时，SHOULD 把它们移进可预测的子包，而不是在域根堆 `return_router.py`、`return_service.py` 等文件。各组独立演进，不要求一次把所有文件改成目录：

```text
orders/
├── api.py                        # 有跨域调用者且需稳定门面时才建
├── routers/
│   ├── __init__.py               # 可只汇集本域子路由
│   ├── orders.py
│   └── returns.py
├── schemas/
│   ├── orders.py                 # 订单 HTTP 输入／输出
│   └── returns.py                # 退货 HTTP 输入／输出
├── services/
│   ├── place_order.py            # 输入、结果与编排跟随用例
│   └── approve_return.py
├── persistence/
│   ├── models.py                 # ORM 映射
│   └── queries.py                # 同域数据访问和映射
└── domain/                       # 仅当规则值得独立测试和演进
    └── return_policy.py
```

若退货的路由、模型、规则总是一起变化且能形成内聚能力，可优先归到 `orders/returns/`，而非在每个职责包下各拆一个退货文件。外部 SDK 客户端按提供方放 `integrations/`，消息消费者按用途放 `consumers/`，不预建统一的 `_internal/` 或 `infrastructure/`。

## 调用与对象归属

| 代码 | 依赖方向与限制 |
|---|---|
| `router.py` / `routers/` | Pydantic 请求转换为应用输入 → 调 `service.py` / `services/` → 把业务结果投影成响应。FastAPI `Request` 和 `Depends` 留在入口。 |
| `service.py` / `services/` | 编排业务规则，显式接收 Session，可用本域 ORM 或 `persistence/`；不导入 HTTP schema，也不自行提交请求事务。多步骤、业务不变量或多入口复用 MUST 走用例。 |
| `models.py` / `persistence/` | 存储模型、查询与映射归数据所有者；不回调业务编排。简单查询不用先加 Repository 或 UoW。 |
| `domain/`（可选） | 放有行为的实体、值对象、规则与领域错误，不依赖 FastAPI、Session、ORM 或 SDK。 |

请求、响应和持久化模型 MUST 分离（[Extra Models](https://fastapi.tiangolo.com/tutorial/extra-models/)）。业务输入／结果靠近用例，可用 dataclass，不因字段相同就复用 HTTP schema 或为每层机械复制对象。下单时由请求依赖提供 Session，`place_order(session, input)` 写本域数据并返回业务结果，路由组装响应，事务见 [SQLAlchemy](sqlalchemy.md)。消息消费者也调用用例，不传消息封包。

## 跨业务包

- 跨包 MUST 只调对方明确公开的业务函数及业务类型。简单模块可直接指定 `inventory.service.reserve_stock` 为公开入口；实现已拆到多个模块或需要稳定导入路径时，才加 `inventory.api` 显式导出。`api.py` 不是 HTTP router，域内路由不绕门面。显式再导出 MUST 声明 `__all__`，不使用 `import *`；这些都不阻止深导入，可用架构测试守住边界。
- 订单编排，库存校验并写自己的数据；需要同库原子性时显式传同一个 Session，不在中途提交。跨服务不共享 Session；有循环依赖就提取上层编排或重划归属。不要访问其他域的 ORM、HTTP schema 或内部查询。
- `core/` 只放跨域技术设施，不放共享名义下的业务逻辑。配置在装配处读取并注入，见[配置管理](config.md)。

## DDD 示例：取消订单

[领域划分指南](../common/domain-modeling.md)定义订单、库存、支付的语义和所有权。这里仅演示订单规则：在 `orders/domain/order.py` 用不可变 dataclass 表达状态转换；简单时也可留在 `orders/order.py`。示例省略订单行等字段。

```python
from dataclasses import dataclass, replace
from enum import Enum


class OrderStatus(Enum):
    AWAITING_SHIPMENT = "awaiting_shipment"
    SHIPPED = "shipped"
    CANCELLED = "cancelled"


class OrderCannotBeCancelled(Exception): ...


@dataclass(frozen=True)
class Order:
    id: str
    status: OrderStatus

    def cancel(self) -> "Order":
        if self.status is OrderStatus.CANCELLED:
            return self
        if self.status is not OrderStatus.AWAITING_SHIPMENT:
            raise OrderCannotBeCancelled(self.id)
        return replace(self, status=OrderStatus.CANCELLED)
```

`router.py` → `services/cancel_order.py`（未拆服务包时用 `service.py`）→ `order.cancel()`。用例用注入的 Session 经 `persistence/` 加载和写回，只对真实转换执行写入；持久化侧用加载时的版本或锁保护并发，事务仍由请求依赖管理。Pydantic 和 SQLAlchemy 不进入 `Order`，释放预留也不写进 `cancel()`。

## 布局与测试

库 MUST 使用 `src` 布局，服务 SHOULD 使用 `src` 布局（团队默认；见 [PyPA](https://packaging.python.org/en/latest/discussions/src-layout-vs-flat-layout/)），用 editable 安装，避免测试误导入开发副本。存量应用能清楚表达职责就不强迁。测试放独立 `tests/` 并按业务包镜像；SHOULD 固定 `--import-mode=importlib`，避免默认模式下的同名文件冲突，详见[验证指南](verification.md)。多包 monorepo 见 [多单元组织](../../../yx-project-init/references/monorepo.md)。
