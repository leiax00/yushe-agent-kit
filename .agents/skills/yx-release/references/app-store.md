# 应用商店型发版（发 App）

仓库的交付物是**安装包**（iOS / Android，原生或跨端框架），经应用商店（App Store / Google Play / 国内各安卓商店）或内测分发（TestFlight / Play 内部测试 / 蒲公英 / firebase distribution）交给用户。库与服务参考里的"版本载体 → tag → 包管理器"路径在这里不适用：版本号由商店约束，发布不可即时撤回，release note 面向的是最终用户。

成熟度：基础指南（版本语义与渠道流程确定；各商店后台操作以官方当前文档为准）。

## 分工

- **版本落位**（载体字段与升版命令）按移动端栈的载体规则：Flutter `pubspec.yaml` 的 `version: X.Y.Z+N`、Expo `app.json` 的 `expo.version` + `versionCode` / `buildNumber`、原生 Android `versionName` / `versionCode`、iOS `MARKETING_VERSION` / `CURRENT_PROJECT_VERSION`。落地细节见 yx-project-init 的代码基线参考；本参考只管版本语义与渠道。
- 本参考负责**发布形态特化**：版本线、tag、渠道与记录在"发 App"下的约定。

## 版本语义

- 两个数字、两套语义：**版本号 `X.Y.Z`** 面向用户（商店里显示的），semver 级别按 yx-release 版本决策判定；**build 号** 面向商店，同一版本号下每次提交商店审核 MUST 递增，商店用它区分构建，不允许复用。
- 商店不接受曾经上传过的版本号 + build 号组合：发错的构建不能覆盖，只能递增 build 号重新提交。
- 版本号与 build 号都是对外可感知的事实，定稿发版记录时写进元信息行（`**版本**：1.2.0｜**build**：7｜**日期**：…`）。

## 版本线与 tag

- 发 App 的单元总是**独立版本线**：跟商店节奏走，不与部署型单元 lockstep（多线模型见[版本决策](version.md)）。
- 单 App 仓库 tag `vX.Y.Z`；monorepo 内 tag 带 App 单元名前缀（`mobile/vX.Y.Z`）。
- tag 标记的是**一次商店提交**：同一版本号下的多次 build 不重复打 tag，build 号记在发版记录里；只有版本号变化才打新 tag。

## 渠道发布

渠道 = 构建产物 + 分发平台，不是包管理器；按平台顺序推进，每一步 MUST 显式授权：

1. **构建**：按栈的正式构建命令产出签名产物（Flutter `flutter build appbundle` / `ipa`，Expo `eas build`，原生 Gradle / Xcode archive）；签名证书与密钥由 CI 的密钥管理提供，MUST NOT 入库。
2. **内测分发**（可选，SHOULD）：TestFlight / Play 内部测试 / 其他内测渠道，收集一轮真实设备反馈后再提审。
3. **商店提交**：上传产物与商店文案（见下），进入审核；审核被拒按商店反馈修正后递增 build 号重提。
4. **发布后核验**：商店后台状态为"已发布 / 分阶段发布"，拉取线上版本号与 build 号与发版记录一致。

- 灰度：商店的分阶段发布（Play 的 staged rollout、App Store 的 phased release）就是灰度；比例推进按平台后台操作，不在仓库里记状态。
- **回退**：商店不能"回滚到旧版本"——分阶段发布可暂停或 halted，已全量发布只能发更高版本号修复；回退方案 = 补一个 patch 版本，发版记录的"已知问题与限制"要写明这点。

## 记录

- 发版记录按 yx-docs 模板，**「变更记录」三组就是商店文案的素材**：商店的"新功能"字段取「新增」与「优化」的用户可感知条目，技术细节不进商店文案；「已知问题与限制」不进商店文案但必须在记录里。
- 「契约变更」对 App 通常是**无**；若 App 内含对外的 deeplink / URL scheme / widget / 推送 payload 约定，写在这里。
- 「升级路径」写：最低系统版本要求是否变化、是否强制升级、服务端兼容窗口（App 与后端 API 版本的对应关系——老版本 App 还会活很久，这是发 App 区别于发服务的核心）。

## 边界

- 本参考不规定签名与证书的申请流程、不替代各商店后台的操作文档；写进流程的只有"仓库侧能做的事"：版本号与 build 号、tag、发版记录、构建命令。
- 跨端框架（Flutter / RN）的原生侧版本号由框架配置生成，不手改 `Info.plist` / `build.gradle` 里的对应字段，以栈的载体规则为准。
- App 内的服务端 API 兼容性属于 yx-api-design 的演进规则；这里只要求发版记录写明兼容窗口。
