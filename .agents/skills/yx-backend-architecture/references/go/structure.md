# Go 项目结构：部署单元、module 与仓库

先区分三件事：**服务**是运行与交付的边界，**module** 是 Go 依赖及版本解析的边界，**仓库**是源码协作的边界。一个 module 可以构建多个独立部署物；一个 monorepo 也不一定有多个 `go.mod`。这里管 Go 的 module 与入口布局，服务内部依赖读[包分层](packages.md)。

| 场景 | 默认建议 | 何时改变 |
|---|---|---|
| 单仓单服务 | 一个根 `go.mod`；小程序可用根 `main.go`，服务包增多后可用 `cmd/<binary>/main.go` | 新增 worker 或 CLI 不等于要拆 module |
| 同仓多个 Go 服务，共用依赖基线 | 一个根 `go.mod`，每个服务有入口、自己的内部包与部署配置 | 出现模块需独立消费、依赖约束要真正隔离等明确需求时，评估拆 module |
| 多 module monorepo | 每个需要独立依赖解析或独立供消费者使用的单元有自己的 `go.mod`；联合开发按需用 `go.work` | mod 拆分后仍可以统一交付；不要用工作区成功代替独立构建 |
| 多服务分仓 | 每仓独立构建，跨仓靠版本化契约或已发布库 | 访问控制或独立治理确有收益再拆仓；独立部署本身不要求分仓 |

## 单服务

```text
shop/
├── go.mod
├── cmd/shop-api/main.go
├── internal/
│   ├── orders/             # 订单模块，内部目录见包分层
│   └── inventory/          # 库存模块（有对应业务才建）
└── migrations/             # 本服务拥有的迁移（按需）
```

API 与 worker 若只是同一服务的两个进程，可加 `cmd/shop-worker/`，仍共享同一服务的 `internal/`。不要给每个二进制建一个 module。

## 单服务内的领域结构

先按业务能力划包，再按真实依赖拆 HTTP、存储或子能力包。[包分层](packages.md)定义对象归属、跨包调用和何时使用嵌套 `internal/`；不要求每个业务包复制同一套子目录。

## 同仓多服务：先从一个 module 开始

```text
shop/
├── go.mod
├── apps/
│   ├── order-api/
│   │   ├── cmd/order-api/main.go
│   │   ├── internal/        # 订单服务私有，device-api 无法导入
│   │   └── migrations/      # 订单所有的迁移
│   └── device-api/
│       ├── cmd/device-api/main.go
│       └── internal/
└── internal/                # 已有明确复用需求的仓内公共代码（可选）
```

- `internal` 的可见范围是它**父目录对应的包路径树**，不是 module 或仓库本身。把私有包放在 `apps/order-api/internal/`，不要放在根 `internal/order/` 后期待编译器阻止仓内其他服务导入（[Go internal 规则](https://pkg.go.dev/cmd/go#hdr-Internal_Directories)）。
- 每个服务可独立构建，如 `go build ./apps/order-api/cmd/order-api`。跨服务调用通过既定 API / 事件契约，不越界读写对方管理的数据；同进程的业务包调用不因此变成 RPC。

## 多 module monorepo：有明确理由才拆

```text
shop/
├── go.work                 # 需要联合构建/联调才建，非发布清单
├── apps/
│   ├── order-api/           # go.mod、cmd/、internal/、本地迁移
│   └── device-api/          # go.mod、cmd/、internal/
└── packages/
    └── orderclient/         # 有真实消费者的共享/发布 module，含 go.mod
```

- `go.work use` 列含 `go.mod` 的实际成员；没有根 module 时，MUST NOT 默认在仓库根用 `go test ./...` 代替逐成员测试。`go.work` 负责选用本地 module，不替消费方声明依赖。[Go workspace 教程](https://go.dev/doc/tutorial/workspaces)
- 若目标是可独立交付，在各成员目录用 `GOWORK=off go test ./...` 和 `go build ./...` 验收，确认用的是已发布或可获取的依赖，不靠仅本地可用的 `replace`。仓内联合交付的私有 module 如依赖 workspace，CI/构建镜像 MUST 带齐成员并验证真实构建路径，不声称成员可独立构建。
- 混合语言 monorepo 中，Go workspace 只列 Go module；前端等走各自工具。目录分组、跨栈编排与版本归属见 [多单元组织](../../../yx-project-init/references/monorepo.md)，不在本篇再定义发布与 tag 规则。

## 多服务分仓

例如 `order-service/` 和 `device-service/` 各自使用上面的单服务布局，各有 `go.mod`、CI 和迁移历史。需要共享客户端时，经已发布的 module 版本或契约产物引用，不提交指向兄弟仓库的本地 `replace` 来满足正式构建。临时跨仓联调可以在本机另建 workspace，发布验收仍按各仓独立执行。

以上为团队默认布局，不是 Go 强制目录模板；存量布局能清楚表达所有权、构建与发布边界时不搬目录。[Go 官方模块布局](https://go.dev/doc/modules/layout)
