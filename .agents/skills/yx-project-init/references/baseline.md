# 代码基线

代码基线 = 官方 initializer 生成的可构建、可运行骨架。本参考只给**每个栈的 initializer 选型、版本载体与"生成后调整"清单**；模块目录、分层与命名约定以 yx-backend-architecture / yx-frontend-architecture 为准，这里只指出"调整到哪"，不重定义。多栈仓库只读命中栈的小节。

成熟度（与 yx-backend-architecture 的覆盖度一致）：Java 完整；Node/TypeScript、Python、Go 为基础指南——initializer 命令与版本载体确定，模块级目录约定待对应栈指南充实后再补；移动端只到"版本载体 + 官方入口"一级。不冒充已验证。

## 通用规则

1. **命令先核实再用**：initializer 的参数随版本变化，执行前 `--help`（或官方文档）核对当前版本的参数名；未核实的命令不写成保证。
2. **版本载体置于 0.1.0**：initializer 默认值（如 `0.0.1-SNAPSHOT`、`0.0.0`）统一改为 `0.1.0`，首次发版由 yx-release 执行；Go 无版本文件，跳过；移动端的 build 号另记。
3. **生成后先验证基线**：跑该栈的构建 / 测试命令，失败不进入约定落位。
4. **不预建空目录**：生成器没给的层（如 Java 的 `domain/`、前端的 `features/`）有真实职责时再建；只调整生成结果与 kit 约定冲突之处，不为"整齐"重排。
5. **库与服务分叉点**：服务 `private: true`（Node）/ 不发布；库要有 `files`、`publishConfig`（scoped 包 `access: public`）或 Maven `distributionManagement`，发布门禁由 yx-release 的技术栈参考定义，这里只保证字段在场。
6. **多单元**：≥2 个同栈单元或共享库时的编排层（聚合器 / workspace）、版本线与目录组织见[多单元组织](monorepo.md)，本参考每个单元单独适用。

## Node / TypeScript（pnpm 优先，npm 同理）

成熟度：基础指南。版本载体：`package.json` 的 `version`。

**initializer 选型**

| 单元 | 命令 | 说明 |
|---|---|---|
| 前端应用（React / Vue） | `pnpm create vite <dir> --template react-ts`（或 `vue-ts`） | Vite 官方模板；框架版本取模板当前默认，不指定过时版本 |
| 后端服务 | 所选框架的官方 CLI（如 Nest：`npx @nestjs/cli new <dir>`）；无框架时 `pnpm init` | Node 后端没有统一官方脚手架；无框架时由 agent 按 yx-backend-architecture 的 TypeScript 指南写**最小可运行入口**（一个入口文件 + 对应 scripts），不生成多层目录 |
| 库 / SDK | `pnpm init` | 无官方脚手架；入口、构建与 `exports` 按库的实际消费方式定（ESM 优先，`type: module`） |
| monorepo 容器 | 根 `pnpm init` + `package.json` 声明 `"workspaces": ["apps/*", "packages/*"]`，或 `pnpm-workspace.yaml`；或 Turborepo 官方 `pnpm create turbo <dir>` | 需要任务编排（缓存、依赖图）时才引入 Turborepo；Nx / Lerna 等按团队既有偏好，未选用不引入；单单元不建 |

**生成后调整**

- `package.json`：`name`（库含 scope）、`version` 改 `0.1.0`、`engines.node` 对齐本机 LTS；scripts 至少有 `build`、`test`、`lint`、`typecheck`（发版门禁与 yx-release 的 Node 参考对应）；库补 `files`、`publishConfig`，服务补 `private: true`。
- 前端：路径别名（`@/` → `src/`）在 `tsconfig` 与 Vite 配置里同步；请求适配层、业务模块目录在写第一个请求 / 第一个功能时按 yx-frontend-architecture 的结构参考建立，Vite 模板自带的示例页可删。
- monorepo：各单元 `name` 用 `@<scope>/<unit>`，单元间依赖用 `workspace:` 协议；共享包 `private: true`，有版本号但不单独发版（见[多单元组织](monorepo.md)）；根 scripts 用递归执行（`pnpm -r build`）。
- `pnpm-lock.yaml` 随安装生成，一并提交。

**基线验证**：`pnpm install && pnpm build && pnpm test`（无测试框架时至少 `build` + `typecheck`）。

## Java / Spring Boot（Maven）

成熟度：完整（模块目录见 yx-backend-architecture 的 Java 结构参考）。版本载体：`pom.xml` 的 `<version>`。

**initializer 选型**：Spring Initializr（官方，HTTP 或 IDE 等价）：

```bash
curl -fsSL https://start.spring.io/starter.zip \
  -d type=maven-project -d language=java -d baseDir=<dir> \
  -d groupId=<groupId> -d artifactId=<artifactId> -d name=<name> \
  -d packageName=<groupId>.<artifactId> -d javaVersion=21 \
  -d bootVersion=<当前稳定版> -d dependencies=web,validation,actuator \
  -o <dir>.zip && unzip -q <dir>.zip -d <dir> && rm <dir>.zip
```

- `bootVersion` / `javaVersion` 以 Initializr 当前元数据（`https://start.spring.io/metadata/client`）为准，取本机已装的 LTS；不默认升级本机 JDK。
- 依赖只选基线必需项；MyBatis-Plus 不在 Initializr 清单里，按其官方文档添加与 Boot 版本匹配的 `mybatis-plus-spring-boot3-starter`（版本以官方当前稳定版核实），持久化边界按 yx-backend-architecture 的 MyBatis-Plus 参考。
- 多单元（≥2 个 Java 单元）：每个单元独立跑 Initializr，再把各服务的 `<parent>` 改指向应用线聚合器 `apps/pom.xml`（`relativePath`）；框架线在其自身聚合根下单独建 reactor。根聚合 pom 只做 `<modules>`，不做 parent——结构与 `versions:set` 的作用范围见[多单元组织](monorepo.md)第 4 节。

**生成后调整**

- `<version>` 改 `0.1.0`（去掉 `-SNAPSHOT`；开发期是否用 SNAPSHOT 按团队约定，首次发版前冻结）。
- 包结构：保留 Initializr 的根包与启动类，业务 package 按模块建立（`<module>/api`、`<module>/internal/{web,application,...}`），不为每层建 Maven Module；具体职责与依赖方向读 yx-backend-architecture 的 Java 结构参考。
- 配置：`application.yml` 只保留基线项（端口、应用名、数据源占位），profile 划分与外部化配置按 Spring Boot 参考；不提交真实凭据。
- 测试：保留 Initializr 的 `*ApplicationTests`，确保 `mvn test` 不依赖外部数据库（嵌入式或 mock）。

**基线验证**：`mvn -B -q test`（或 `./mvnw`），需要 JDK 与本机 Maven。

## Python（uv 优先）

成熟度：基础指南。版本载体：`pyproject.toml` 的 `[project] version`（`uv init --package` 默认 `0.1.0`，已是起点）。

**initializer 选型**

| 单元 | 命令 | 说明 |
|---|---|---|
| 库 / SDK | `uv init --package <name>` | 官方 CLI；src 布局 + 构建后端，直接可 `uv build` |
| 服务 / 应用 | `uv init <name>`（不需要构建时）或 `uv init --package <name>`（要打包部署时） | 入口 `main.py` / `src/<name>/` 由 uv 生成；框架（FastAPI / Django）按其官方 CLI 另起时，只保留 uv 的 pyproject 约定 |

- 无 uv 时：`python -m venv` + 手写 `pyproject.toml`（基础指南，不提供模板）；有既有工具链（poetry / hatch）按其官方命令，不在仓库里混用。

**生成后调整**

- `pyproject.toml`：`name`、`version` 0.1.0、`requires-python` 对齐本机；库确认 `[build-system]` 在场；服务补运行入口脚本。
- 开发依赖：`uv add --dev pytest ruff`（按 yx-backend-architecture Python 指南的实际约定增减）；`uv.lock` 一并提交。
- 业务模块目录在写第一个功能时建立，不预建 `api/ domain/ repository/` 空层。

**基线验证**：`uv sync && uv run pytest`（无测试时至少 `uv run python -c "import <pkg>"`）。

## Go

成熟度：基础指南。版本载体：**无版本文件，tag 即版本**（yx-release Go 参考）。

**initializer 选型**

```bash
go mod init <module-path>   # 库用仓库路径 github.com/<org>/<repo>；major ≥ 2 路径带 /vN
```

- 无官方脚手架；`cmd/<binary>/main.go`（服务）或包根入口（库）由 agent 按 yx-backend-architecture Go 指南写最小可运行入口；需要 HTTP 时选团队既有路由方案，不默认引入框架。
- monorepo 内多模块：每个单元各自 `go mod init`，tag 走 per-module 前缀（yx-release Go 参考）。

**生成后调整**

- `go.mod` 的 `go` 指令对齐本机稳定版；依赖用 `go get` 拉取，`go mod tidy` 后提交 `go.sum`。
- 服务与库的目录：服务 `cmd/<binary>/` 放入口、`internal/` 放实现；库以包根导出 API，不建 `internal/` 以外的分层占位。

**基线验证**：`go build ./... && go test ./...`。

## 移动应用（发 App）

成熟度：只到"版本载体 + 官方入口"一级，模块组织待实际栈指南。版本载体随栈而异，**版本号与 build 号是两个字段**；发版渠道见 yx-release 的应用商店参考。

| 栈 | 官方入口 | 版本载体 | 核实点 |
|---|---|---|---|
| Flutter | `flutter create --org <反向域名> --project-name <name> <dir>` | `pubspec.yaml` 的 `version: X.Y.Z+N`（+N 为 build 号） | `flutter create --help`；`flutter --version` |
| React Native（Expo） | `npx create-expo-app@latest <dir>` | `app.json` / `app.config.*` 的 `expo.version`、`expo.android.versionCode`、`expo.ios.buildNumber` | Expo 官方文档的版本字段 |
| React Native（原生 CLI） | `npx @react-native-community/cli init <name>` | Android `versionName` / `versionCode`（模块 `build.gradle(.kts)`）；iOS `CFBundleShortVersionString` / `CFBundleVersion`（`Info.plist`） | CLI 当前版本的 init 参数 |
| 原生 Android | Android Studio 新建项目（无生成 App 模块的官方 CLI） | 同上 Android 两字段 | — |
| 原生 iOS | Xcode 新建项目（无官方 CLI） | `MARKETING_VERSION` / `CURRENT_PROJECT_VERSION`（build settings） | — |

**生成后调整**

- `version` 置 `0.1.0`，build 号从 1 起；两字段都随每次商店提交递增规则由 yx-release 应用商店参考定义。
- 不引入状态管理、网络层、路由库：这些是首个功能任务的决定；模板示例页可删。
- 多单元 monorepo 里的移动应用是 `apps/` 下的普通单元（`apps/mobile`），有自己的 `docs/services/mobile/releases/`，版本线独立于部署型单元。

**基线验证**：Flutter `flutter analyze && flutter test`；RN / Expo `pnpm install && pnpm tsc --noEmit`（或模板自带 `test` 脚本）；原生以 IDE 构建通过为准，无 CLI 时不宣称已验证。

## 边界

- 本参考不替代各栈的架构规范：生成器给的分层、命名与 kit 约定冲突时，以 yx-backend-architecture / yx-frontend-architecture 为准调整，但只调冲突处。
- 不在基线阶段引入 CI 配置、容器化、可观测性等"以后会用"的文件；它们在对应任务里按实际平台建立。
- Gradle、Cargo 等未覆盖的工具链：核实其官方 initializer 与版本载体后按同一模式补充小节，不放占位。
