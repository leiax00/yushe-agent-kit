# Go 服务配置

本文管启动配置与依赖装配前的校验，日志字段与脱敏见[日志](logging.md)。配置从启动入口传入，不在包初始化时读环境或连接数据库。

- 团队约定：部署差异从环境和启动参数注入；同一个键支持两种来源时，显式参数 > 环境 > 安全默认值。使用 [`flag`](https://pkg.go.dev/flag) 可将校验后的环境值作为 flag 默认值；如要求显式参数能覆盖非法环境值，应先选择原始来源，再统一解析，不能提前解析失败。不要让库调用全局 `flag.Parse()`。
- 以 `os.LookupEnv` 区分未设置与显式空字符串（[`os` 文档](https://pkg.go.dev/os#LookupEnv)）；必填项两者都拒绝，可选项的空值语义由配置契约决定。先解析字符串为端口、时长、布尔等，再校验范围和组合条件；配置错误应在监听端口前退出。
- 只在边界读取一次环境，为每个构造函数传它需要的配置。默认不引入支持动态重载的配置框架；确需重载时明确哪些字段能重载、如何原子替换及失败保留旧值。
- 密钥从部署侧的环境或受控文件注入，示例只含占位符，不记录原始值或数据库连接串。解析敏感变量失败时只报字段名与原因，不直接附上可能包含原值的解析错误；测试传入 lookup 函数而不是改共享的进程环境。

```go
func readTimeout(lookup func(string) (string, bool)) (time.Duration, error) {
	raw, set := lookup("REQUEST_TIMEOUT")
	if !set {
		return 5 * time.Second, nil
	}
	d, err := time.ParseDuration(raw)
	if err != nil || d <= 0 {
		return 0, errors.New("REQUEST_TIMEOUT must be a positive duration")
	}
	return d, nil
}
```

示例用 `os.LookupEnv` 注入生产配置；五秒只是样例，不替代业务时延预算。验证未设置、空值、非法值与有效值，端到端确认配置错误不会开启监听。
