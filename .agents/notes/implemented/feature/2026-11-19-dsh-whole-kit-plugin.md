# DSH 整体插件：一个包装齐 skills + rules

## 背景与问题

kit 此前对 DSH 的安装要走 CLI：skills 软链到用户 skills 根 + 单独安装 yushe-user-rules 插件注入 rules。两步、两处，且"插件能否携带 skills"长期存疑。

调研结论（2026-11-19，依据 DSH 源码 `packages/skill/skill-filesystem`、`packages/skill/skill-office` 及 dsh-blender 插件）：

1. `ctx.skills` 是 provider registry，插件可实现自己的 SkillProvider（skill-office 即官方参考实现）；
2. 插件包可通过 `package.json` 的 `dsh.bundle.patch` 声明 bundle 层，包根插件成立；
3. npm 包的 `files` 可携带内容目录，插件代码从 `packageDir` 直接读取，无需构建期同步。

## 决策

单包整体插件，不拆多包、不建 workspace：

- kit 包根即插件：包根行是配置中心行（id `yushe-agent-kit`，`main` → `dist/dsh/index.js`），持有全 kit 的 volatile Config 并携带浏览器半；skills / rules / presets 是三个子路径组件行，各自独立开关（`src/dsh/cordis/components.patch.yml`）。配置中心行与套件同名的原因、以及为何不为它拆包，见下文“配置中心行的取名与拆包”；
- skills 以 provider 注册，rank 取 600（bundled 同级），使项目（200）与用户级（400）同名 skill 可覆盖 kit 副本——覆盖优先级与文件系统发现顺序一致；
- rules 复用 yushe-user-rules 的注入引擎（重构导出 `makeRuleInjector`/`scanRules`/`scanRulesDir`），单注入器覆盖两层：项目规则根先到先得 + 包内默认规则，同名文件项目侧胜出；
- 零运行时依赖（link: 安装不装依赖）；
- CLI 与插件是同一内容的两个分发通道，DSH 上二选一：CLI 检测 profile 依赖含本包时跳过用户级安装，doctor 对既有双源告警。

## 放弃的替代方案

- 拆 `apps/dsh-plugin` 独立包 + pnpm workspace：版本对齐问题大于收益，单包内插件入口即可（曾试 `apps/cli` 目录化，因单包无多制品回退）。
- 插件只注 skills、rules 维持双插件：用户要的"一步装齐"落空，且双插件同开会把项目规则注入两遍。

## 配置中心行的取名与拆包（2026-11-27）

Plugin Manager 的套件卡片下有四行，其中包根行与套件同名（都显示为 "Yushe agent kit"），看上去像一个多余的重复组件。评估后保留现状，依据是 DSH 0.2.2-rc.5 的三条限制（读源码核实）：

1. 套件标题与组件行标题都由 `readPluginMeta` 按"模块名"读该包的 `locale/*.json`（`packages/boot/app-boot/src/package-meta.ts`）。包根行的模块名就是包名，所以它必然与套件同名——给它换一套词条做不到，换了套件标题会跟着变。
2. 浏览器半只提供给"模块名恰为包名"的包根行（`packages/client/modules/src/index.ts` 的 `exactPackageSpecifier`，子路径行不算 client row）。设置面板里的配置入口靠的就是这半，所以它必须挂在包根行上。
3. 官方客户端没有消费 `autoGenerate`，没有为普通组件行自动生成配置表单的代码。去掉自定义界面，配置就只能手改 YAML。

放弃的做法：

- 只给包根行换词条：见限制 1，不可行。
- 把配置中心拆成第二个包、由套件补丁挂成一行（web-all 全家桶的做法）：能同时做到"设置有入口、四行名字各不相同、配置行可单独关闭"，但要多发布一个 npm 包、本机多装一个并重启、已保存的配置要迁移；与"单包"的主决策冲突，暂不做。将来确需独立分发配置或组件数继续增长时再评估。
- 去掉自定义界面，配置行降为普通的 `Configuration` 子路径组件：设置里没有入口，否决。

后果：Plugin Manager 里保留一行与套件同名的配置中心行。它只做配置管理，关掉后预设回落到内置默认路由（全部跟随会话模型）。

## 后果与验证

- 已实测（2026-11-19，profile `web`，DSH 0.2.2-rc.3）：`remove` 后 `add link:` 完成依赖与 bundle 注册，`--dump-config` 出现组装行；profile 内 peer 警告均来自 `@linxin666/*` 系列（宿主注入型 peer，静态分析看不见，预期噪音），kit 零贡献。
- 安装语义坑：`dsh plugin install` 不触发 bundle 注册；reconcile 只认"本次新增依赖"，依赖已存在时 `add` 也不补注册，需先 remove 再 add（已写入 install.md）。
- yushe-user-rules 与整体插件勿同开（项目规则双注入）；文档已注明，web profile 已移除 yushe-user-rules。
- 后续若出 Claude 市场插件等第二制品，再评估 workspace 化。
