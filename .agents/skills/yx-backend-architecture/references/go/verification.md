# Go 验证指南

本篇按风险选择验证，不把编译、静态分析或测试替身当作部署验收。生产依赖的行为用同类真实组件验证。

## 本地与 CI

```bash
# 运行于约定工具链及目标模块根目录
# gofmt -l 仅列出待格式化文件；CI 要检查其输出，不能只看退出码。
go vet ./...
go test -count=1 ./...
go build ./...
# 并发改动或 CI 专项：在支持 race detector 的环境运行。
go test -race -count=1 ./...
```

- `go test` 默认只执行部分 vet 分析；独立 `go vet` 有额外价值。`-race` 只发现实际执行路径中的数据竞争，不证明没有死锁、泄漏或业务竞态（[Race Detector](https://go.dev/doc/articles/race_detector)）。
- 测试就近用 `*_test.go`；公开行为优先从消费者边界断言。用子测试组织输入矩阵，用 `t.Cleanup` 释放资源，不依赖执行顺序或固定 sleep 做同步。`t.Setenv` 改的是进程环境，不能用于并行测试及有并行祖先的测试（[`testing`](https://pkg.go.dev/testing)）。
- 对外部输入的解析可追加 fuzz：用种子覆盖空值、重复、边界等，再按预算执行 `go test -fuzz='^FuzzDecodePatch$' -fuzztime=10s ./internal/httpapi`（目标和时长为示例），保留失败输入作为回归样本（[Go fuzzing](https://go.dev/doc/security/fuzz/)）。

## 按风险选择证据

| 变化 | 优先观察 |
|---|---|
| 纯用例、配置校验 | 表驱动单测覆盖成功、拒绝与边界；测试替身只替代 I/O |
| 路由、JSON、错误与授权 | `httptest` 验证状态、响应和不泄露；真实跨租户查询另测 |
| 取消、并发与停机 | 用 channel 协调可重复时序，加 race；真实端口验证超时和在途响应，信号注册用子进程验证 |
| SQL、事务与迁移 | 隔离 PostgreSQL，生产同主版本及所需扩展；事务外重读、并发争用、迁移前后比较数据与结构 |

不要以 SQLite 或 SQL mock 替代 PostgreSQL 对约束、锁与隔离级别的验证。全新数据库和带代表性历史数据的升级路径分别测试；生产负载及多实例部署不由本地回环用例覆盖。交付时区分已运行、跳过与不适用，避免绿色但实际跳过了所有集成测试。
