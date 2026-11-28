# 未发布

## 新增

- `yx-project-init` skill：新项目初始化流程——判定仓库形态（单服务 / monorepo / 独立发布库 / 移动应用）与交付形态（发服务 / 发 App / 发库），用官方脚手架（Spring Initializr、create-vite、uv init、go mod init、flutter create / create-expo-app 等）生成代码基线，再按 kit 约定落位 git、`.agents/`（经 yak 项目级安装）、AGENTS.md、docs 最小集、版本起点 0.1.0 与发版记录；多单元组织参考给出 `apps/` + `packages/` 角色轴、`<领域>-<角色>` 命名、平铺 → 按领域分组 → 拆仓的规模阶梯、每种栈的编排层（Java 每条版本线一个聚合器 + parent、pnpm / uv workspace、go.work）、多线版本模型、前端与服务对应关系与网关 / BFF 触发点、前后端拆仓判据；决策一次问全，只建有内容的文件，不 tag 不发版
- `yx-release` 应用商店型发版参考：发 App 的版本语义（版本号 + build 号，商店提交不可复用、不可回滚）、独立版本线与 `mobile/vX.Y.Z` tag、渠道流程（构建 → 内测 → 商店提交 → 核验）、商店文案取自发版记录的变更记录、升级路径写最低系统版本与服务端兼容窗口

## 修复

## 优化

- `yx-release` 版本决策新增"多线 + 固定组"模型：部署型单元作为固定组 lockstep，App 线、框架线独立，私有包有版本号但不单独发版；发布操作与服务部署型发版同步多线清单与依赖传播规则
- `yx-docs` 布局补充 monorepo 领域分组规则：`apps/<领域>/<unit>/` 时 docs 同层镜像 `docs/services/<领域>/<unit>/`，单元名保持全局唯一、tag 仍按单元名；私有包不建 `releases/`
