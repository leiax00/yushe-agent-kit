# Go 结构化日志

本篇定义服务日志的装配、字段和边界。日志级别由[启动配置](config.md)决定，请求生命周期见 [HTTP](http.md)。

- 新服务 SHOULD 用标准库 [`log/slog`](https://pkg.go.dev/log/slog)：生产默认 JSON 到 stdout，开发可用文本；由宿主负责采集和轮转。应用在装配点构造 `*slog.Logger`，领域和库接收依赖或由调用方记录，不改全局 logger。已有日志体系不强制替换。
- 用 `With` 添加稳定字段，按作业或请求派生 logger；HTTP 层验证或生成关联 ID，限制外部值的长度和字符，出站只按受控服务约定透传。把客户端 ID 当关联信息而不是身份。`InfoContext` 把 context 传给 handler，不会自动把 context 值写为属性，也不会因为 context 已取消就跳过日志。
- 日志只写必要字段：操作、结果、耗时、关联 ID。MUST NOT 记录完整请求、Cookie、Authorization、数据库连接串或配置对象。用允许列表显式构造安全字段；`ReplaceAttr` 可作补充，不替代选择字段，也不保证清理嵌套对象或错误文本。原始错误里可能包含用户输入与凭据，先检查再记录。
- 在能判断操作失败的边界记录一次；下层返回带原因的错误，不逐层打印。HTTP 访问日志和未知错误日志可分开，但不把同一堆栈重复记三遍。日志事件不是审计系统；审计的数据、访问控制与留存单独设计。

```go
logger := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{
	Level: slog.LevelInfo,
})).With("component", "orders")
logger.InfoContext(ctx, "order placed", "order_id", orderID)
```

验证：以 `bytes.Buffer` 捕获 `JSONHandler`，解析结构而非匹配行文本，确认关联 ID、级别过滤、敏感字段缺失；并发用例确认不同请求的属性不串。
