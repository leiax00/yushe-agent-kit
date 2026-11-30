# Node.js 运行时与并发

> 受众：Node.js 服务维护者 ｜ 范围：事件循环、并发、出站超时与重试、进程异常和停机 ｜ 最后核实：2026-11-29（Node 26.13.1、Fastify 5.12.8；真实回环 HTTP）

出现阻塞、出站超时或停机问题时读本文。构建与 ESM 扩展名见[编码基线](coding-style.md)，应用资源清理归 [Fastify](fastify.md)，日志归[日志](logging.md)。版本只作证据，不把观察到的默认值外推到其他版本或服务器协议。

## 事件循环与并发预算

- 请求热路径 MUST NOT 做同步文件 I/O 或长时间计算；改用异步 I/O、流式处理或将 CPU 任务交给 `worker_threads`/独立进程。`async` 不会并行执行同步代码。回环 fixture 中读取 64 MiB 时，小请求延迟同步约 100 ms、异步约 9 ms；只是阻塞复现，不是性能基准（[Don't Block the Event Loop](https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop)）。
- CPU 工作优先复用有界 worker 池，不为每个请求创建线程；限制队列、区分任务超时和线程回收，处理 `error` 与异常退出。ESM 可用 `new Worker(new URL("./worker.js", import.meta.url))` 指向实际构建产物；本例 `.js` 是运行时 URL，不是 TypeScript import 说明符。实测编译产物中 worker 与主线程哈希一致，worker 有启动开销但主线程定时器仍可运行（[Worker threads](https://nodejs.org/api/worker_threads.html)）。
- 独立且都必须成功的有限任务用 `Promise.all`；需要收齐每项结果时用 `allSettled`。实测快失败不会取消已启动的同批任务，后续副作用仍发生。要取消，必须把同一个 `AbortSignal` 传给每项并让其响应取消；有顺序依赖不要并发。
- 对数据库、出站请求和 worker 分别设并发上限与队列上限；大批任务分批或通过有界队列，不用 `items.map(doWork)` 一次启动全部。任务失败也要归还并发槽位。实测 10 项经上限 3 的夹具峰值为 3，一项失败不阻塞其余任务；该实验未验证负载下的公平性或背压。

## 超时、取消、重试

- 出站 I/O MUST 有超时；把调用方取消信号与超时组合（[AbortSignal](https://nodejs.org/api/globals.html#class-abortsignal)）。每次尝试需要新的尝试信号，已 abort 的信号不能复用；整条链路还需独立总预算，包含退避与消费 body。实测默认 `abort()` 抛 `AbortError`、`AbortSignal.timeout()` 抛 `TimeoutError`；自定义取消理由可不同，先检查调用方信号是否已取消。接到响应头不代表 body 读取完成，实测慢 body 也可超时。

```ts
async function fetchJson(url: string, callerSignal: AbortSignal): Promise<unknown> {
  const signal = AbortSignal.any([callerSignal, AbortSignal.timeout(2_000)]);
  const response = await fetch(url, { signal });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`下游 HTTP ${response.status}`);
  }
  return response.json();
}
```

- 实测内置 `fetch` 的 503 返回 `Response`，不是拒绝；连接拒绝则为 `TypeError` 并在 `cause.code` 观察到 `ECONNREFUSED`。不要以异常文本或任一 5xx 作为通用重试依据。未消费的响应体 SHOULD 消费或取消（[Undici](https://undici.nodejs.org/#/?id=garbage-collection)）。
- 只对语义幂等且可重放的请求重试，或服务端有明确幂等保证的写操作。只重试允许列表中的暂时错误（例如契约允许的 429/503、暂时断连），限制尝试次数，指数退避加抖动，按契约解析 `Retry-After`（整数秒或 HTTP 日期）并受总预算约束。调用方取消后不再重试，退避本身也要能取消。原夹具验证了断连和 503 重试、404 不重试、调用方取消时不重试，但其小数 `Retry-After` 是合成输入，不是合法协议示例。

## 进程错误与优雅停机

- 未捕获异常不是恢复点。MUST NOT 注册只打日志后继续跑的 `unhandledRejection` 或 `uncaughtException`；可用 `uncaughtExceptionMonitor` 观察而不改变退出行为。Node 26.13.1 在未覆盖退出策略时，未处理拒绝和未捕获异常均以 1 退出；核对运行参数，不把该结果当所有模式的保证（[process](https://nodejs.org/api/process.html#event-uncaughtexceptionmonitor)）。
- 团队约定：`server.ts` 收 `SIGTERM`/`SIGINT` 后只启动一次停机：停止接受新连接 → 等在途请求在预算内完成 → 在 `onClose` 断开应用拥有的资源。应用若有后台消费者也须停止拉取新工作，并在关闭依赖前排空；编排器的强杀窗口必须大于应用预算。
- 实测 HTTP/1.1：Fastify 开始关闭后，已建立连接上的新请求可得到 503，新连接则可被拒绝；在途请求仍可返回 200。关闭开始时尚活跃的 keep-alive 连接，变空闲后可能继续拖住 `close()`；实测短间隔调用 `closeIdleConnections()` 可清走它们，`forceCloseConnections: true` 则可中断在途请求。不要承诺每个客户都收到 503，也不把此方案套用到 HTTP/2 或升级连接（[Node HTTP Server](https://nodejs.org/api/http.html#servercloseidleconnections)）。

```ts
// server.ts 片段：app 已装配，onClose 中注册资源清理；此示例针对 HTTP/1.1。
let closing = false;
async function shutdown() {
  if (closing) return;
  closing = true;
  // 即使清理 Promise 没有活动句柄，也保留硬截止。
  const deadline = setTimeout(() => process.exit(1), 10_000);
  const drain = setInterval(() => app.server.closeIdleConnections(), 100).unref();
  try {
    await app.close();
  } catch (err) {
    app.log.error({ err }, "shutdown failed");
    process.exitCode = 1;
  } finally {
    clearInterval(drain);
    clearTimeout(deadline);
  }
}
process.on("SIGTERM", () => void shutdown());
process.on("SIGINT", () => void shutdown());
```

## 检查项

- 真实端口与子进程验证：等请求确实进入 handler 后发信号，观察旧连接与新连接、在途响应、`onClose`、重复信号和强退预算。本例实测在途响应完成、`onClose` 只执行一次，清理卡住时约 10 秒以 1 退出。
- 在数据库集成场景另测连接确已释放，桩只能证明清理调用与顺序。未验证 HTTP/2、升级连接或真实数据库停机。选证据见[验证指南](verification.md)。
