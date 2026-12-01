# FastAPI 与 Pydantic v2

FastAPI 应用的装配与请求处理规则：`def` 与 `async def` 的选择、lifespan、路由与依赖、请求响应模型、异常映射、版本固定。契约怎么设计、怎么演进归 yx-api-design；Session 与事务见 [SQLAlchemy](sqlalchemy.md)；领域如何分包、三类模型如何分工见 [结构](structure.md)；测试夹具与替身见 [验证指南](verification.md)，本文不重复。文中"实测"均指 FastAPI 0.165.0、Starlette 1.10.0、Pydantic 2.14.4、Python 3.12.13，其他版本按所用版本核实。

## def 与 async def

- 按 I/O 库的能力选择：调用需要 `await` 的异步库用 `async def`；调用同步 I/O 库（多数数据库驱动、同步 HTTP 客户端）用普通 `def`，框架自动把它放进线程池再 await 结果（[Concurrency and async / await](https://fastapi.tiangolo.com/async/)）。
- MUST NOT 在 `async def` 里调用阻塞代码，事件循环被占住后整个进程不再处理其他请求。实测：`async def` 里 `time.sleep(0.2)`，5 个并发请求串行执行共 1.01 秒；改为 `def` 或 `await asyncio.sleep(0.2)` 后约 0.2 秒。
- `def` 路由共享同一个线程池，上限是 anyio 线程限制器的默认值 40。实测：60 个并发请求时最大在途 40，其余排队——一个慢的同步调用会拖住所有 `def` 路由，同步 I/O 必须设超时；CPU 密集任务放进程池或任务队列，见 [asyncio](asyncio.md)。
- 全项目统一一种 Session 类型，MUST NOT 在 `async def` 里使用同步 Session。团队约定：新项目默认 `AsyncSession` + `async def`；存量同步 Session 项目保持 `def` 路由，不混用。

## 生命周期、路由与依赖

- MUST 用 `lifespan`（`asynccontextmanager` + `yield`）创建和关闭 HTTP 客户端、连接池、后台任务，`@app.on_event("startup")` 已弃用（[Lifespan Events](https://fastapi.tiangolo.com/advanced/events/)）。实测：不进入上下文的 `httpx.AsyncClient(transport=ASGITransport(app))` 与 `TestClient(app)` 都不触发 lifespan，`with TestClient(app):` 才触发 startup / shutdown——依赖 lifespan 创建的资源，在测试里也必须这样启动，否则读到的是未初始化状态。
- 领域提供 `APIRouter(prefix=..., tags=..., dependencies=...)` 注册入口，路由较多时可在域内组合子路由；`main.py` 负责装配并调用 `include_router`；prefix MUST NOT 以 `/` 结尾（[Bigger Applications](https://fastapi.tiangolo.com/tutorial/bigger-applications/)）。团队约定：路由统一挂在带版本的前缀下（如 `include_router(router, prefix="/api/v1")`），领域内不重复版本号。
- 依赖按请求缓存（默认 `use_cache=True`）：实测同一路由里两次声明同一依赖，一次请求只执行一次。SHOULD 拆成小依赖并链式复用，不写一个万能依赖（[Sub-dependencies](https://fastapi.tiangolo.com/tutorial/dependencies/sub-dependencies/)）。
- `yield` 依赖的清理时机（[Dependencies with yield](https://fastapi.tiangolo.com/tutorial/dependencies/dependencies-with-yield/)；实测）：默认 `scope="request"`，退出代码在响应发送完毕后执行，流式响应生成期间资源仍可用；`Depends(dep, scope="function")` 在路径函数返回后、响应发送前执行。流式响应里要继续用 Session 的依赖必须保持默认作用域。`scope="request"` 的依赖，其子依赖也必须是 `request` 作用域，否则框架抛 `DependencyScopeError`（实测）；`scope="function"` 的依赖可以依赖两种作用域的子依赖。
- 依赖的退出代码捕获异常后 MUST 重新 `raise`。实测（真实 uvicorn）：吞掉时客户端仍得到 500，服务端只有一条通用的 `FastAPIError: Response not awaited…`，原始异常与堆栈全部丢失；重新 `raise` 后同样 500，但日志里有完整堆栈。文档称此时服务端"没有任何日志"，与实测略有出入，排查线索丢失这一点是一致的。

## 请求与响应模型

- `response_model` 会过滤未声明的字段并再校验一次（[Response Model](https://fastapi.tiangolo.com/tutorial/response-model/)）。实测：路径函数返回模型实例时 `model_validator(mode="after")` 执行 2 次（构造一次、响应校验一次），校验器里不要放副作用或昂贵逻辑。
- 输入、输出、持久化模型分开定义（见 [结构](structure.md)）。实测（OpenAPI 3.1.0）：同一个类既作请求体又作响应时只生成一个 schema，响应里带默认值的字段也被标成非必填，没有出现 [Separate OpenAPI Schemas](https://fastapi.tiangolo.com/how-to/separate-openapi-schemas/) 所描述的 `-Input` / `-Output` 拆分，`separate_input_output_schemas` 保持默认 True 亦然。对客户端代码生成有影响时，输入输出必须分成两个类。
- Pydantic v2 写法：`model_config = ConfigDict(...)`、`@field_validator` / `@model_validator`、`frozen=True`、标准库 `StrEnum`；可复用的校验用 `Annotated` 加 `AfterValidator`（[Config](https://docs.pydantic.dev/latest/concepts/config/)、[Validators](https://docs.pydantic.dev/latest/concepts/validators/)）。默认配置是宽松的：实测 `"123"` 会被转成 `int`，未声明的输入字段被静默忽略，构造后给字段赋非法值也不报错（`validate_assignment` 默认关闭）。严格模式、拒绝未知字段、赋值校验都按契约需要显式开启（[Strict Mode](https://docs.pydantic.dev/latest/concepts/strict_mode/)）。

## 错误处理

- 直接失败用 `raise HTTPException(status_code=..., detail=...)`；业务异常定义自己的异常类，用 `@app.exception_handler()` 集中映射成响应（[Handling Errors](https://fastapi.tiangolo.com/tutorial/handling-errors/)）。覆盖 `HTTPException` 的处理器时 SHOULD 注册 Starlette 的 `HTTPException`：实测只注册 `fastapi.HTTPException` 的处理器接不住 Starlette 或其扩展抛出的同类异常，会回落到默认响应；注册 Starlette 的则两种都能接住。
- 校验失败默认返回 422，`detail` 每项含 `type`、`loc`、`msg`、`input`（实测）。自定义 `RequestValidationError` 处理器时 MUST NOT 把 `exc.body`、原始请求体、内部异常文本或堆栈回传给客户端。团队约定：不做 `{code, data, message}` 响应包裹，用 HTTP 状态码加 `detail`；错误结构、可重试性等契约细节归 yx-api-design。

## 版本与契约

- FastAPI 0.x 的 minor 版本可能不兼容，PATCH 只修缺陷：MUST 把 `fastapi` 固定在 `>=0.x,<0.x+1.0` 区间并提交锁文件，升级（含 minor）必须跑测试；MUST NOT 单独固定 `starlette`；Pydantic 固定 `>=2.7.0,<3.0.0`（[About FastAPI versions](https://fastapi.tiangolo.com/deployment/versions/)）。弃用的端点标 `deprecated=True`（[Deprecate a path operation](https://fastapi.tiangolo.com/tutorial/path-operation-configuration/#deprecate-a-path-operation)）；一个端点的多种响应用 `responses={404: {"model": ...}}` 声明，与 `response_model` 一起进入 OpenAPI（[Additional Responses](https://fastapi.tiangolo.com/advanced/additional-responses/)）。OpenAPI 由代码生成，是契约的视图而不是独立维护的文档。

## 示例

```python
# ---- src/shop/main.py
from fastapi import FastAPI

from shop.orders.router import router

app = FastAPI()
app.state.orders = {}  # 示例用内存字典；真实项目的资源在 lifespan 里创建
app.include_router(router, prefix="/api/v1")

# ---- src/shop/orders/schemas.py
from pydantic import BaseModel, Field


class OrderCreate(BaseModel):  # 请求体
    sku: str = Field(min_length=1)
    qty: int = Field(gt=0)


class OrderRead(OrderCreate):  # 响应：输入字段 + 服务端生成的 id
    id: int

# ---- src/shop/orders/service.py：普通用例函数，依赖显式传参
from dataclasses import dataclass



class DuplicateOrder(Exception): ...


@dataclass(frozen=True)
class OrderPlaced:
    id: int
    sku: str
    qty: int


def place_order(orders: dict[str, OrderPlaced], sku: str, qty: int) -> OrderPlaced:
    if sku in orders:
        raise DuplicateOrder(sku)
    order = OrderPlaced(id=len(orders) + 1, sku=sku, qty=qty)
    orders[sku] = order
    return order

# ---- src/shop/orders/router.py：只做 HTTP 的事
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request

from shop.orders import schemas
from shop.orders.service import DuplicateOrder, OrderPlaced, place_order

router = APIRouter(prefix="/orders", tags=["orders"])


def get_orders(request: Request) -> dict[str, OrderPlaced]:
    orders: dict[str, OrderPlaced] = request.app.state.orders
    return orders


Orders = Annotated[dict[str, OrderPlaced], Depends(get_orders)]


@router.post("", response_model=schemas.OrderRead, status_code=201)
async def create_order(
    payload: schemas.OrderCreate, orders: Orders
) -> schemas.OrderRead:
    try:
        result = place_order(orders, payload.sku, payload.qty)
        return schemas.OrderRead(id=result.id, sku=result.sku, qty=result.qty)
    except DuplicateOrder as exc:
        raise HTTPException(status_code=409, detail="订单重复") from exc
```
