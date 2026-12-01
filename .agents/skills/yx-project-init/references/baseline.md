# 代码基线

按确认的技术栈选本页对应小节。目标是生成一个能验证的最小入口，不是填满业务分层。框架自己的生成器负责起步；没有适用的生成器时才写最小入口。多单元的编排参考[多单元组织](monorepo.md)。

## 使用前提

- 先核实工具链、生成器版本、参数和目标路径，说明联网、下载安装或运行脚本的影响。若生成器可自行创建 Git 或提交，按已获授权关闭这些行为；做不到时先停，不用事后删除历史来补救。
- 在已确认的新目录生成。已有生成结果不要再次运行 initializer；只按[目录预检](landing.md#目录预检)确认后的范围补缺。
- 把实际使用的工具、版本、执行过的命令和结果写入交付说明；命令示例、目录检查和成功下载都不能替代构建测试。
- 示例起始发布版本为 `0.1.0`；Go 不造版本文件，移动应用另有 build 号。初始化不打 tag、不发版。
- 已实测的范围（2026-11-28）：JDK 21 / Boot 4.2.0 的 Initializr 归档、两个服务消费同仓框架的 Maven 根 `verify`；Node 24 / pnpm 11 中两个按领域分组的 Web 从同仓 UI 导入后做 Vite 生产构建。不等于各栈 initializer、部署或发布渠道都已验证。
- 不预建业务模块、API、数据库或框架层；发生真实业务需求时加载对应架构 skill。

## Node / TypeScript

版本载体是 `package.json` 的 `version`。前端起步可用 Vite 官方 `pnpm create vite <dir> --template react-ts` 或 `vue-ts`，使用与本机 Node 兼容、经确认的模板版本。后端选已确认的框架 initializer；无框架的服务或库可用 `pnpm init`，加一个真实可运行或可 import 的入口。后端服务的 Node 版本下限、锁文件、lint、测试与项目结构的约定由 yx-backend-architecture 的 TypeScript 专题定义，生成后调整以它为准。

- npm 的 `package.json#workspaces` 与 pnpm 的配置**不可互换**。选择 pnpm 时在根 `pnpm-workspace.yaml` 声明成员；按目录深度和实际成员选择 glob 或显式路径，验收方法见[多单元组织](monorepo.md)的编排层一节。
- 应用和禁止发布的同仓 UI 包设 `private: true`。scope 只表示命名空间，不决定是否公开。要发包时另行确认 registry、访问权限、消费者及 `exports`/`files`；不得把 `access: public` 当通用默认。
- pnpm 同仓消费方在自己的 dependencies 声明形如 `"@team/ui": "workspace:*"`；由实际代码 import 并构建验证。共享包要不要单独发版由发布策略决定。
- `engines.node` 按选定的兼容范围；有 TypeScript 路径别名时，工具和运行时/打包器配置保持一致。保留所选包管理器的锁文件，不混用锁。
- **验证**：运行模板实际提供的 build、test、typecheck 等有意义的命令。无测试时注明，不造永远返回成功的 script。workspace 根构建前先比对成员清单；否则“构建成功”可能只是漏掉了应用。

## Java / Spring Boot（Maven）

架构细则由 yx-backend-architecture 的 Java 指南提供。**架构规范的覆盖度不等于某个 Boot/JDK/生成器组合已经验证。** 版本载体是服务项目的 Maven 版本；有 parent 时区分项目版本与 parent 版本。

**Spring Initializr 示例**：单元/目录名与 artifactId 是 `order-api`，Java 包名另取合法标识符 `ai.yushe.order.api`。先从 `https://start.spring.io/metadata/client` 核实能生成的稳定 Boot 版本、Java 版本和依赖 id，并确认联网，再执行。在 Bash 中设置 `BOOT_VERSION` 为商定版本、`ZIP` 为本次独占临时目录内未使用的归档路径、`DEST_PARENT` 为目标单元的已确认父目录（如 `apps/order`）。

```bash
# baseDir 已在归档内生成 order-api/；解压到父目录，而不是再解压到 order-api/。
(
  set -eu
  : "${BOOT_VERSION:?}" "${ZIP:?}" "${DEST_PARENT:?}"
  test -d "$DEST_PARENT" && test ! -e "$DEST_PARENT/order-api" || exit 1
  test ! -e "$ZIP" && test ! -L "$ZIP" && test ! -L "$DEST_PARENT/order-api" || exit 1
  curl -fsSL -G https://start.spring.io/starter.zip \
    --data-urlencode type=maven-project --data-urlencode language=java \
    --data-urlencode baseDir=order-api --data-urlencode groupId=ai.yushe \
    --data-urlencode artifactId=order-api --data-urlencode name=order-api \
    --data-urlencode packageName=ai.yushe.order.api --data-urlencode version=0.1.0 \
    --data-urlencode javaVersion=21 --data-urlencode "bootVersion=$BOOT_VERSION" \
    --data-urlencode dependencies=web -o "$ZIP"
  unzip -q "$ZIP" -d "$DEST_PARENT"
  test -f "$DEST_PARENT/order-api/pom.xml"
  test -d "$DEST_PARENT/order-api/src/main/java/ai/yushe/order/api"
)
```

- 同理，`device-api` 可用 `ai.yushe.device.api`。不可直接把含 `-` 的 artifactId 拼入 Java 包名。`web` 仅为 HTTP 服务示例；不初始化无需求的持久层与数据源。
- 保留启动类和示例测试。Maven wrapper 存在时，在**生成的单元根**用 `./mvnw -B test`；wrapper 可能首次联网，不要求同时安装系统 Maven。多单元在根构建前分开决定聚合、parent/BOM、升版组，见[多单元组织](monorepo.md)。
- **分别记录**元数据可访问、ZIP 可生成、源码路径和坐标正确、Maven 根构建、服务测试与框架消费。生成器网络失败时，手写 reactor 能验证聚合，但不能据此称 Spring Initializr 成功。

## Python（uv）

本节只管初始化入口。库用 `uv init --package <name>`；不需要打包的服务可用 `uv init <name>`；已选 Django 等框架则按其官方入口，不混用项目管理工具。版本一般在 `pyproject.toml` 的 `[project].version`；动态版本按所选构建后端核实。版本下限、锁文件、lint、测试与项目结构的约定由 yx-backend-architecture 的 Python 专题定义，生成后调整以它为准。

- `requires-python` 与实际运行时兼容，包需要可用的构建后端。开发依赖放 `[dependency-groups]`，不为齐全引入框架。
- 建 workspace 是为了联合解析/联调，不决定一起或独立升版。共享包由实际消费者在依赖中声明；若联调不需 workspace，保持独立项目即可。
- **验证**：`uv sync` 后运行真实 pytest，或者运行已生成的脚本/对可安装包做导入检查。无测试不能报告为“测试通过”。

## Go

本节只管初始化入口。先确定是一份 module 下的多个程序，还是需要单独依赖或分发的多个 module；不为每个二进制强建一个 `go.mod`。后端的版本选择、目录与验证细则见 [Go 后端专题](../../yx-backend-architecture/references/go/guide.md)。

- 新 module 用 `go mod init <module-path>`，服务可在 `cmd/<binary>/` 建最小运行入口，库提供可 import 的 API；`go mod tidy` 后保留实际生成的 `go.sum`。
- 本地联调可用 `go.work`，并不规定产品版本策略。可供外部 `go get` 的嵌套 module 与内部服务 tag 的区别见[多单元组织](monorepo.md)；发模块时按 yx-release 的 Go 参考检查 major 后缀和目录前缀。
- **验证**：在各 module 根运行 `go build ./...` 与 `go test ./...`，不要把不含 `go.mod` 的聚合目录当成单一 module 根。

## 移动应用（发 App）

基础导航，只覆盖官方入口与常见版本载体，不代表已验证签名、真机或上架。CLI 参数、SDK 要求按所选版本核实。

| 栈 | 官方入口 | 核对版本载体 |
|---|---|---|
| Flutter | `flutter create`（先核实 org、project name、平台） | `pubspec.yaml` 的 `version: X.Y.Z+N` |
| React Native（Expo） | `create-expo-app` | Expo 配置中的 `version`、Android `versionCode`、iOS `buildNumber`；是否由构建服务管理需确认 |
| React Native（原生 CLI） | `@react-native-community/cli init` | Android 模块 `versionName` / `versionCode`，iOS 的版本与构建号 |
| 原生 Android / iOS | Android Studio / Xcode 新建项目 | Android 同上；iOS `MARKETING_VERSION` / `CURRENT_PROJECT_VERSION` 或项目已有版本源 |

初始版本 `0.1.0` 与 build 号分别记录；商店发布与兼容策略由 yx-release 承载。验收按模板提供的测试、构建与模拟器/设备运行分别报告，不把 TS 类型检查当作原生构建，也不为了验证初始化而上传安装包。
