# Java / Maven 适配

## 版本号探测

- 多模块 reactor：聚合器的 `<modules>` 只定义构建范围；按实际 parent、模块坐标与发布约定识别版本线。纯聚合根的版本不代表所有服务。
- 多服务单仓先确认服务是独立升版还是属于固定组；不同 parent 不一定代表不同版本线。
- 库 / 框架独立版本线的仓库：先确认哪些模块跟随聚合版本、哪些自成一线（看父 POM 指向与仓库规范），分别探测。
- 注意 `SNAPSHOT`：开发期常见 `<下一版本>-SNAPSHOT`，发布时冻结为正式版；发布后开启下一轮开发时升回 SNAPSHOT。仓库规范有明确约定的以其为准。

## 统一升版

仓库已确认使用 Versions 插件时，从目标版本线对应的 POM 执行，例如：

```bash
mvn versions:set -DnewVersion=X.Y.Z -DgenerateBackupPoms=false
```

- 按实际插件版本与配置核对变更范围，包括目标模块版本与 parent 引用；不要假定所有 reactor 成员都应改版。
- `-DgenerateBackupPoms=false` 避免 `pom.xml.backup` 残留。
- **双版本线仓库**：先在干净工作树验证升版范围，库线单独升版并核对消费方 pin。若 diff 碰到另一条版本线，停下调整目标与插件参数，不用整目录还原掩盖越界。
- 已采用 `revision` 属性 + flatten 插件方案的仓库，只改根 pom 的 `<revision>` 属性，其余遵循该仓库既有约定。
- 完整性验证：`mvn -B -f <聚合pom> test-compile` 确认 reactor 无字面量旧版本残留导致的解析失败。

## 渠道发布

- 私服（Nexus / Artifactory）：`mvn deploy`（`distributionManagement` 已配置时）。
- Maven Central：central-publishing 插件或门户上传；签名与坐标要求以仓库既有配置为准。
- SNAPSHOT 不得作为发布版本 deploy 到 release 仓库。

## 边界

- 测试门禁在发布操作的通用前置检查里执行，本参考只管版本落位与渠道。
