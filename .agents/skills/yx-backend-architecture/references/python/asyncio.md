# asyncio 并发与外部调用

无 Web 框架的长连接服务（WebSocket、消息队列消费者、后台 worker）与所有异步代码共用本文件：任务与取消、阻塞隔离、背压限流、外部 HTTP、消息队列、优雅停机与事件循环。HTTP 路由与 `lifespan` 写法见 [FastAPI](fastapi.md)，数据库 Session 见 [SQLAlchemy](sqlalchemy.md)；超时、重试、一致性等跨语言原则在[通用原则](../common/common.md)，本文只写 asyncio 与具体库的落法。

实测环境：Python 3.12.13、httpx 0.29.0（httpcore 1.0.9）、aio-pika 10.2.3、uvicorn 0.55.0、FastAPI 0.165。标注"来源"的条目只核对了官方文档或已安装源码，未在本机运行。

## 任务与取消

- **MUST NOT 吞掉 `CancelledError`**：捕获后只做清理，再 MUST 重新 `raise`。实测：协程吞掉取消后，外层 `asyncio.timeout(0.1)` 不抛 `TimeoutError`、静默返回；被 `task.cancel()` 的任务以正常结果完成，`task.cancelling()` 残留为 1。
- 并发子任务 SHOULD 用 [`asyncio.TaskGroup`](https://docs.python.org/3/library/asyncio-task.html#asyncio.task.Group)（3.11+）。实测：一个子任务失败即取消其余兄弟并抛 `ExceptionGroup`；`asyncio.gather` 抛出首个异常，但不取消其余任务。
- [`create_task`](https://docs.python.org/3/library/asyncio-task.html#creating-tasks) 的返回值 MUST 保存强引用：官方文档警告事件循环只持有弱引用，任务可能在完成前被回收（3.12.13 上 200 个任务加 `gc.collect()` 未复现丢失）。
- 超时用 [`asyncio.timeout()`](https://docs.python.org/3/library/asyncio-task.html#asyncio.timeout)（3.11+）：`TimeoutError` 在 `async with` 之外捕获，块内捕获不到（实测）；与 `wait_for` 二选一，全项目统一。
- [`shield`](https://docs.python.org/3/library/asyncio-task.html#protecting-against-cancellation) 只用于保护必须完成的内部清理；它不改变调用方被取消的事实，被保护的任务同样要保存引用。

```python
async def fetch(client: httpx.AsyncClient) -> bytes:
    try:
        async with asyncio.timeout(2):  # TimeoutError 只能在 with 之外捕获
            resp = await client.get("https://api.example.com/orders")
        resp.raise_for_status()
        return resp.content
    except TimeoutError:
        raise UpstreamTimeout("upstream timed out") from None
    except asyncio.CancelledError:  # 清理后必须重新抛出
        await release_resources()
        raise
```

## 阻塞隔离

- `async def` 里 MUST NOT 直接执行阻塞调用。实测（FastAPI，进程内 ASGI，5 个并发请求）：`time.sleep(0.2)` 被串行化为 1.02 秒，`await asyncio.to_thread(time.sleep, 0.2)` 为 0.23 秒。
- IO 密集的阻塞调用用 [`asyncio.to_thread`](https://docs.python.org/3/library/asyncio-task.html#asyncio.to_thread)；纯 Python 的 CPU 密集任务用[进程池](https://docs.python.org/3/library/concurrent.futures.html#processpoolexecutor)，因为 [GIL](https://docs.python.org/3/glossary.html#term-GIL) 保证同一时刻只有一个线程执行 Python 字节码。会释放 GIL 的扩展运算可放线程池，但共享可变状态 MUST 自行加锁；各库是否释放 GIL 按所用版本核实。
- 排查手段：开发与测试用 `asyncio.run(main(), debug=True)`，超过 `slow_callback_duration`（默认 0.1 秒）的回调输出 `Executing … took … seconds` 告警（[调试模式](https://docs.python.org/3/library/asyncio-dev.html#asyncio-debug-mode)；实测捕获到 0.200 秒的告警）。生产环境不开。

## 背压与限流

- 生产者与消费者之间 SHOULD 用有界 [`asyncio.Queue(maxsize=N)`](https://docs.python.org/3/library/asyncio-queue.html)。实测：超出 `maxsize` 时 `put_nowait()` 抛 `QueueFull`，`await put()` 一直等到有 `get()`；不设 `maxsize` 即无界，上游快于下游时内存持续增长。
- 并发上限用 [`Semaphore` / `BoundedSemaphore`](https://docs.python.org/3/library/asyncio-sync.html#asyncio.Semaphore)，先按下游容量定预算，不靠无界任务堆积。

```python
queue: asyncio.Queue[bytes] = asyncio.Queue(maxsize=100)  # 有界


async def consumer() -> None:
    while True:
        item = await queue.get()
        await handle(item)
        queue.task_done()
```

## 外部 HTTP（httpx）

- MUST 复用 `httpx.AsyncClient`：服务启动（或 [lifespan](fastapi.md)）时创建、结束时 `aclose()`；每次请求新建客户端会丢掉连接池。
- MUST 显式设置超时。实测默认 connect / read / write / pool 各 5 秒，`timeout=None` 才整体禁用；取值方法见[超时说明](https://www.python-httpx.org/advanced/timeouts/)。
- 4xx / 5xx 默认不抛异常（实测 500 正常返回），MUST 调 `response.raise_for_status()`（抛 `HTTPStatusError`）或显式检查状态码（[Quickstart](https://www.python-httpx.org/quickstart/)）。
- 只重试幂等操作（[RFC 9110 §9.2.2](https://www.rfc-editor.org/rfc/rfc9110.html#name-idempotent-methods)），指数退避加抖动并设总预算（如 [tenacity](https://tenacity.readthedocs.io/en/latest/)）。传输层 `AsyncHTTPTransport(retries=N)` 只覆盖连接建立失败，默认 0，退避为 0、0.5、1 秒……（来源：[httpcore `_async/connection.py`](https://github.com/encode/httpcore/blob/master/httpcore/_async/connection.py)）；实测连接被拒时 3 次尝试间隔 0 与 0.5 秒，对 HTTP 500 只请求 1 次。MUST NOT 与应用层重试叠成多层放大。

## 消息队列（aio-pika）

本机无 RabbitMQ，以下均为来源（官方文档与已安装源码），未实测。

- 一条 `connect_robust` 连接对多数场景足够：AMQP 在一条连接上以多信道复用，只有实测到单连接成为瓶颈才考虑连接池（[aio-pika 快速上手](https://docs.aio-pika.com/quick-start.html#fastapi-example)）；信道 SHOULD 长期复用，不按条打开（[RabbitMQ Channels](https://www.rabbitmq.com/docs/channels#basics)）。
- 重连后旧消息失效：消息属于投递它的信道，信道关闭后 `ack()` / `reject()` / `nack()` 抛 `ChannelInvalidStateError`，`connect_robust` 不会让旧消息在新信道上有效，未确认消息会被重新投递。消费逻辑 MUST 幂等，用 `async with message.process()`，不在 `finally` 里无条件 `ack()`（[来源](https://docs.aio-pika.com/quick-start.html#messages-interrupted-by-a-disconnection)）。
- 发布确认默认开启：`await exchange.publish()` 等待 broker 的 `Basic.Ack`，收到 `Nack` / `Reject` 抛 `DeliveryError`（来源：aio-pika 10.2.3 `exchange.py`）。逐条等待时确认延迟可达数百毫秒、吞吐有限，高吞吐 SHOULD 批量发布后等待未决确认（[RabbitMQ Confirms](https://www.rabbitmq.com/docs/confirms#publisher-confirms-latency)）。

## 优雅停机

- `asyncio.run()` 下 SIGINT 会取消主任务：在 `except CancelledError` 里清理后 MUST 重新抛出。实测：重新抛出时清理钩子执行、进程以 SIGINT 信号退出；吞掉不抛时进程以 0 退出并走到"正常结束"，中断被伪装成成功。
- 信号处理 MUST 在主线程的事件循环上注册：其他线程调用 `loop.add_signal_handler()` 抛 `RuntimeError: set_wakeup_fd only works in main thread`（实测）。
- ASGI 服务用 `lifespan` 管理启动与关闭，见 [FastAPI](fastapi.md)。

## 事件循环

- `uvicorn[standard]` 默认 `loop="auto"`：uvloop 可导入就用 uvloop，否则回退标准循环（来源：uvicorn 0.55 `loops/auto.py`）。Linux / macOS 上安装 `uvicorn[standard]` 即带 [uvloop](https://github.com/MagicStack/uvloop)，MAY 采用；Windows 无 uvloop 自动回退，PyPy 支持按 uvloop 版本核实。
- free-threading（[PEP 703](https://peps.python.org/pep-0703/)）是可选构建，默认构建带 GIL，并有单线程性能、内存占用等已知限制（来源：[free-threading 指南](https://docs.python.org/3/howto/free-threading-python.html)，未实测）；采用前 SHOULD 评估 C 扩展兼容性与性能。

上述规则各自需要什么证据见[验证指南](verification.md)；拆分并发代码的可读性取舍见[简洁设计](../common/clean-design.md)。
