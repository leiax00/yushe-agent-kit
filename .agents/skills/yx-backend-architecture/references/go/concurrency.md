# Go 并发、取消与停机

> 受众：后端开发与评审者 ｜ 范围：标准库 Context、goroutine 所有权和 HTTP 排空 ｜ 最后核实：2026-11-30（实测版本见文末）

改动并发、后台任务、出站 I/O 或停机流程时读本篇。入站绑定见 [HTTP](http.md)；测试层级见 [验证](verification.md)。以下 SHOULD/MUST 是工程建议，标准库事实以所链接文档为准。

## 取消是信号，不是等待

- 请求工作 SHOULD 从 `r.Context()` 派生，向下作为首参 `ctx context.Context` 显式传递，不长期存在业务结构体里。`WithCancel`/`WithTimeout` 返回的 `cancel` MUST 在所有返回路径调用（通常立即 `defer cancel()`），以释放派生资源。
- HTTP 服务端请求的 Context 会在客户端连接关闭、HTTP/2 请求取消或 `ServeHTTP` 返回时取消。不得把它或 `ResponseWriter` 交给响应后继续运行的任务；确需异步交接，使用独立且有所有者的任务生命周期与显式输入。
- `cancel()` 不杀 goroutine，也不等它退出。启动方 MUST 明确谁发取消、谁等待完成以及谁释放资源。阻塞的 channel 收发按需 `select` 监听 `ctx.Done()`；I/O 用支持 Context 或可设截止时间的接口。
- 出站 HTTP SHOULD 复用 `http.Client`/`Transport`，用 `NewRequestWithContext` 传入预算。`Do` 成功返回后调用方 MUST 关闭 `resp.Body`（非 2xx 同样）；只在大小与时限可控时读到 EOF，避免为了复用连接无界地读响应。

## 有界工作队列

- 按下游容量定 worker 数和队列上限；明确队列满时阻塞、拒绝还是移交。先起无限 goroutine、再在内部抢令牌，只限活跃 I/O，不限等待 goroutine。
- 由发送方或协调者在所有发送完成后关闭输入 channel；接收方不关闭它。共享可变状态交给单一所有者或同步原语；`go test -race` 只能发现实际执行路径上的数据竞争。
- 下面固定 `n` 个 worker（调用方保证 `n > 0`）；输入队列容量由调用方决定。调用方关闭 `jobs` 做正常排空，或发取消让生产者与消费者共同退出。`runWorkers` 返回表示 worker 全部退出，不表示所有任务都成功。

```go
package example

import (
	"context"
	"sync"
)

func runWorkers(ctx context.Context, jobs <-chan int, n int, work func(context.Context, int)) {
	var wg sync.WaitGroup
	wg.Add(n)
	for i := 0; i < n; i++ {
		go func() {
			defer wg.Done()
			for {
				select {
				case <-ctx.Done():
					return
				case job, ok := <-jobs:
					if !ok || ctx.Err() != nil {
						return
					}
					work(ctx, job) // 开始后仍需协作取消；错误/重试由调用方设计。
				}
			}
		}()
	}
	wg.Wait()
}
```

`select` 不赋予取消分支优先级；取到任务后再查一次 `ctx.Err()`，仍不能保证取消到达与开始执行之间没有竞态。它也可能取出任务但不执行，因此只适合取消时允许放弃未完成输入的场景；需要保留的任务由队列所有者负责确认、重投或移交。不能把取消当作「绝无副作用」的凭据。

## `http.Server.Shutdown` 的边界

1. 停机触发后用**未取消的父 Context**派生有界 drain Context（通常 `context.Background()` + `WithTimeout`），不要直接复用已被信号取消的 Context。
2. `Shutdown` 关闭监听器和空闲连接，并等待普通活跃连接完成；不会主动中断正在跑的 handler。`Serve`/`ListenAndServe` 会先返回 `http.ErrServerClosed`，主流程 MUST 等 `Shutdown` 返回再退出。
3. drain 到期时 `Shutdown` 返回 Context 错误，**不会因此强关活跃连接**。若策略要求强制收尾，再调用 `srv.Close()` 关闭普通连接；它也不保证 goroutine 退出。若用 `Server.BaseContext` 传播应用取消，需要排空就不要在其开始时先取消该 Context。
4. `Shutdown` 和 `Close` 都不管理 hijacked 连接（如通过 HTTP/1 升级的 WebSocket）。单独记录、通知并等待这类连接；`RegisterOnShutdown` 可触发协议级停机，但回调不承担等待。后台 worker 同样单独取消/排空并等待；待使用者退出后再释放共享资源。

## 证据与来源

- 实测（Linux，Go 1.26.4 / 1.27.4）：两 worker 的在途数量不超过 2；取消前不退出，合作处理返回后才完成等待。无接收者的普通发送不会被 `cancel` 解阻；监听 `Done` 后可退出。
- 用 `net.Listen("tcp", "127.0.0.1:0")` + `srv.Serve` 和标准库客户端实测：活跃 handler 能正常排空；超时返回 `DeadlineExceeded` 时活跃 handler 未取消，随后 `Close` 关闭连接，handler 观察到取消；hijack 连接在 `Shutdown` 和 `Close` 之后仍可通信。
- 生命周期测试 SHOULD 用 channel 同步「handler 已进入／已释放」，用有限测试超时兜底，不用 `Sleep` 猜顺序。`httptest.ResponseRecorder` 不经过真实连接，不能证明 drain 行为。
- 来源：[context](https://pkg.go.dev/context)、[并发管道与取消](https://go.dev/blog/pipelines)、[WaitGroup](https://pkg.go.dev/sync#WaitGroup)、[Request.Context](https://pkg.go.dev/net/http#Request.Context)、[Server.Shutdown](https://pkg.go.dev/net/http#Server.Shutdown)、[Server.Close](https://pkg.go.dev/net/http#Server.Close)、[竞态检测](https://go.dev/doc/articles/race_detector)。
