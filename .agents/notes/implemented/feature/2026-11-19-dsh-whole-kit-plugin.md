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

Plugin Manager 的套件卡片下有四行，其中包根行与套件同名（中文界面下都显示为「语枢套件」，英文界面下同为 Yushe agent kit），看上去像一个多余的重复组件。评估后保留现状，依据是 DSH 0.2.2-rc.5 的三条限制（读源码核实）：

1. 套件标题与组件行标题都由 `readPluginMeta` 按"模块名"读该包的 `locale/*.json`（`packages/boot/app-boot/src/package-meta.ts`）。包根行的模块名就是包名，所以它必然与套件同名——给它换一套词条做不到，换了套件标题会跟着变。
2. 浏览器半只提供给"模块名恰为包名"的包根行（`packages/client/modules/src/index.ts` 的 `exactPackageSpecifier`，子路径行不算 client row）。设置面板里的配置入口靠的就是这半，所以它必须挂在包根行上。
3. 官方客户端没有消费 `autoGenerate`，没有为普通组件行自动生成配置表单的代码。去掉自定义界面，配置就只能手改 YAML。

放弃的做法：

- 只给包根行换词条：见限制 1，不可行。
- 把配置中心拆成第二个包、由套件补丁挂成一行（web-all 全家桶的做法）：能同时做到"设置有入口、四行名字各不相同、配置行可单独关闭"，但要多发布一个 npm 包、本机多装一个并重启、已保存的配置要迁移；与"单包"的主决策冲突，暂不做。将来确需独立分发配置或组件数继续增长时再评估。
- 去掉自定义界面，配置行降为普通的 `Configuration` 子路径组件：设置里没有入口，否决。

后果：Plugin Manager 里保留一行与套件同名的配置中心行。它只做配置管理，关掉后预设回落到内置默认路由（全部跟随会话模型）。

## 配置页按组件拆分（2026-11-27）

用户要求（原话："现在插件行中已经会显示统一配置, 组件Yushe Agent Kit详情页我认为可以不要了"；被做反之后的纠正："Yushe Agent Kit组件详情页不应该有配置表单, Yushe Agent Kit插件行才应该有配置表单呀"）：套件（插件）自己的页面上要有配置表单；与套件同名的那个组件行不要配置入口；「通用默认路由」并入「Agent 预设配置」页，预设行进去只看这一页；配置页按组件拆；技能行要能列出技能、逐个开关；组件名要显示中文。

用词对照（用户的"插件 / 组件"与宿主座位的关系，读 `PluginManagerPage.tsx` 核实）：**插件** = 套件这个包，列表里的一张卡片，点标题进入它的页面（`PackageDetail`）；**组件** = 套件页面「包含的组件」里的一行，行名前有箭头的可以点进该行的详情页（`RowDetail`）。首次实现把这两个词理解反了——去掉了插件页上的卡片、保留了配置中心行的配置页，按纠正改回。

### 决策

1. 配置入口三处，都读写配置中心行的 volatile Config（官方 configForms 通道）：
   - 插件页的配置卡片（`plugins.bundle.config` 座位，key = 包名）：点插件进入后、简介之下、组件列表之上，带页签的两页（技能配置 / Agent 预设配置），是套件整体的配置；
   - 技能行、预设行的「配置」：只打开各自那一页（该组件的详情页，`plugins.row.config` 座位）；
   - 设置面板的「语枢套件」节：带页签的两页。

   与套件同名的配置中心行不注册行配置页：它没有「配置」按钮，也就没有详情页（与插件页卡片重复）。自建的 `/yushe-agent-kit/config` 读写 route 删除，卡片改读 configForms。
2. 技能设置只记"与默认值不同的行"（`skills.items`，默认三项全开：启用 / 模型可调用 / 用户可调用）。技能清单来自包内发现而不是配置：包升级新增的技能自动按默认开启，消失的技能留下的旧行在下次保存时清掉。
3. 技能清单经配置中心行的只读 route `GET /yushe-agent-kit/catalog` 下发；设置不经它写。一时加载不了的技能也算在册，保存时它的设置原样保留；只有目录确实不在（清单里没有）才算消失。
4. 编辑期间服务端值变了（别处保存、保存被拒后的重读）不作废草稿：保留用户当时的整页修改并明示冲突，由用户选"放弃"或"按我的修改保存"——后者以用户开始编辑时看到的那一页为准（整节覆盖），不做字段级合并。冲突说明单独一行，不盖住拦截原因与「按我的修改保存」自己的失败反馈。保存进行中按节锁定**所有**入口（草稿是共享的：只锁发起入口的话，用户能在请求返回前换入口接着改同一节，保存成功会把后来的修改清掉——独立评审发现，补了回归用例）；保存成功只撤掉这次提交的那一份草稿。
5. 浏览器半的文案改经宿主 locale 服务注册（`ctx.locale.register` / `ctx.locale.bind`，pet / market 等插件同款），移除原先手写的语言判断。
6. 四行的 zh 词条标题改为中文：「语枢套件」「语枢套件 · 技能」「语枢套件 · 规则」「语枢套件 · Agent 预设」。此前不显示中文不是机制问题——用宿主自己的 `readPluginMeta`（`packages/boot/app-boot/src/package-meta.ts`）实测，zh 词条读得到，只是词条里的标题本身写的是英文。

### 实现中核实的事实（DSH 0.2.2-rc.5）

- 两种配置座位的落点（`PluginManagerPage.tsx`）：`plugins.bundle.config` 由 `PackageDetail` 在插件页渲染于简介与组件列表之间，页面只传 `{ view: 'page' }`、**不传表单**，卡片要自己取活表单（`configForms.get(配置中心行 id)`）；`plugins.row.config` 给组件行加「配置」按钮，点开是该行的详情页 `RowDetail`，页面为它注入 `form`。页面按 `plugins.bundle.config` 条目的 key（= 包名）判定"该插件带配置"才画配置节，按 `plugins.row.config` 的 key（`<包名>#<行 id>`）判定哪些行有「配置」按钮（`config-ledger.ts`）。
- `remote.skills.list` 不适合设置页：它按会话寻址（要 sessionId）、只返回用户可调用的技能、不带 provider（`packages/api/session-controller/src/skill-catalog.ts`）。本包零运行时依赖，没有自己的 remote 通道，所以走宿主半自建的 HTTP route。
- 行配置页的标题与描述由插件页自己画（`PluginManagerPage.tsx` 的 `RowDetail`：先画行标题，描述缺省时才用座位的 `view: 'summary'`），面板里不再重复一遍。
- 官方 slot 渲染器在 locale 版本变化时重绘已挂载的出口、设置外壳重新取导航标签，所以面板不需要自己订阅语言变化。
- 技能注册表没有 TTL，只能由 provider 调用注册时拿到的 `control.invalidate()` 让它重新发现目录；技能行经软 `ctx.inject` 订阅 `kitConfig`，每次广播都调一次，启动时也同步一次。
- 只挂载当前页签的编辑器，筛选词如果放在编辑器里会随切页签丢掉——筛选词、保存状态与草稿都提到页面层：草稿按节共享（预设、技能各一份，带版本号的模块级存储），页签上的"未保存"圆点对未挂载的页签同样生效。
- 官方 `ConfigForm.mutate` 在写入被拒后会重读（`recover` → `mirror.load()`），表单快照随之变化（`packages/client/ui-settings/src/client/config-form.ts`）。所以"服务端值变了就作废草稿"会把用户正要重试的修改悄悄丢掉。
- 技能注册表区分"发现失败"与"确认不存在"（`packages/skill/skill/README.md`）：provider 读不了技能根目录时必须报告本次发现不完整，不能返回空目录冒充"没有技能"。

### 放弃的替代方案

- 把 `client.js` 物理拆成多个组件文件：客户端模块加载器每个包只提供一个 `./client` 产物（`packages/client/modules`），不经构建拆不了；引入打包器会改变"改完刷新即生效"的开发方式。组件化落在产品结构（按组件分页）与文件内的函数组件划分上。
- 在界面里修改技能的描述或正文：技能内容是包内（仓库内）的文件，从设置界面改正文会形成第二份事实来源，与"单一事实来源"冲突。"可修改"落在调用策略的三个开关上。
- 给规则行也加配置页：规则没有可配置项，加了点进去是空的，暂不加。

### 后果与验证

- 从旧版升级须重启宿主（Config 多了 `skills` 节、route 是新加的）；宿主半未重启时技能页提示"尚未就绪"，预设页照常可用。
- 验证：jsdom harness（真实 cordis / Host SettingsForms / ConfigForms）297 项通过，含宿主半的配置解析、逐技能覆盖、坏技能目录、清单 route、保存进行中的跨入口锁定；宿主 `readPluginMeta` 复核四行 zh 标题。落位另用宿主真实的插件页组件跑过一遍（DSH 仓库的 vitest 台架：真实 `SlotRegistry` / 配置账本 / 设置通道 + 本包真实的浏览器半）：插件页上恰好一节配置卡片（两个页签，位于简介与组件列表之间），配置中心行与规则行没有「配置」按钮，技能行与预设行各有一个、点开是只含本组件编辑器的详情页，全程无控制台报错。明暗主题下的实际观感未验证（本机无浏览器控制）。

## 后果与验证

- 已实测（2026-11-19，profile `web`，DSH 0.2.2-rc.3）：`remove` 后 `add link:` 完成依赖与 bundle 注册，`--dump-config` 出现组装行；profile 内 peer 警告均来自 `@linxin666/*` 系列（宿主注入型 peer，静态分析看不见，预期噪音），kit 零贡献。
- 安装语义坑：`dsh plugin install` 不触发 bundle 注册；reconcile 只认"本次新增依赖"，依赖已存在时 `add` 也不补注册，需先 remove 再 add（已写入 install.md）。
- yushe-user-rules 与整体插件勿同开（项目规则双注入）；文档已注明，web profile 已移除 yushe-user-rules。
- 后续若出 Claude 市场插件等第二制品，再评估 workspace 化。
