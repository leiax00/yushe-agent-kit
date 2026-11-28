# 安装

> 受众：使用本 kit 的开发者 ｜ 范围：把 kit 安装到各 agent CLI ｜ 最后核实：2026-11-20

## 三条通道

| 通道 | 命令 | 内容位置 | 适合 |
|---|---|---|---|
| DSH 整体插件 | `dsh plugin add @leiax00/yushe-agent-kit` | 包内（`dist/dsh` 读包内 `.agents/`） | DSH 用户一步装齐、随包升级 |
| Claude Code 插件市场 | `claude plugin install yushe-agent-kit@yushe-agent-kit` | 插件副本（市场刷新随发版更新） | 只要 skills 的 Claude Code 用户 |
| yak CLI | `npx @leiax00/yushe-agent-kit install <target>` | 按目标工具映射 | Claude Code（含 rules）、项目级落位 |

DSH 侧**只有插件一条内容通道**：CLI 的 `install dsh` 也只是确保插件已装（见下）。

## DSH：整体插件

```bash
dsh plugin add @leiax00/yushe-agent-kit    # 发布后；开发期 dsh plugin add link:<kit 仓库>
```

行为：

1. skills 以 provider 注册（rank 600），项目 `.agents/skills/`（200）与用户 `~/.dsh/skills`（400）的同名 skill 优先于它；
2. rules 单次注入覆盖两层：项目规则根（`.agents` > `.claude` > `.opencode` > `.cursor`，先到先得）+ 包内 `.agents/rules/` 默认规则，同名文件项目侧胜出；
3. 一个包装四个行：配置中心行 `yushe-agent-kit`（包根导出，显示 **语枢套件**，持有全 kit 配置并以 `kitConfig` 服务分发）+ 三个组件行——`yushe-agent-kit-skills`（**语枢套件 · 技能**）、`yushe-agent-kit-rules`（**语枢套件 · 规则**）、`yushe-agent-kit-presets`（**语枢套件 · Agent 预设**），在 Plugin Manager 各自独立开关（以上为中文界面下的显示名，英文为 Yushe agent kit skills 等）；
4. 配置页按组件分页，数据同源（都是配置中心行的 volatile Config，经官方 configForms 通道读写），**改一下存一下，没有保存按钮**，存上即生效并按新路由重新注册预设，无需重启 Web：
   - **插件页的配置卡片**（点插件「语枢套件」进入，位于简介之下、「包含的组件」之上；小标题「套件配置」，说明里交代了下方那个与套件同名的组件只承载配置、本身没有设置项）与**设置面板**的"语枢套件"节（在设置导航里排在「通用」之后、「模型」之前）：带页签的三页——「基础配置」（占位，排在首位：一句话说明将来放什么，目前没有设置项；打开时默认落在「技能配置」）、「技能配置」「Agent 预设配置」，是套件整体的配置；
   - 技能行 / 预设行的**"配置"按钮**：只打开各自那一页（该组件的详情页），不画页签（标题与描述由插件页自己画）；
   - 与套件同名的配置中心行没有「配置」按钮，也就没有详情页：它只承载配置与开关。

   各页的内容：
   - **技能配置**：套件自带的技能一个一张卡片，流式排布（放得下几张排几张，同一行等高）——技能名、简介（至多两行，超出省略；被截断的悬停浮出气泡看全文）、「启用」开关（拨杆式；关闭后模型看不到它，也不能用 `/` 调用）与底部一个「调用方」下拉（全部 / 模型调用 / 用户调用，一条虚线与简介隔开）——「全部」即模型与用户都可调用，「仅模型」时仍可用 `/技能名` 手动调用。配置里只保存与默认值（三项全开）不同的行，改回默认值即从配置里移除；包升级后消失的技能留下的旧行在下次保存时清掉。项目 `.agents/skills/` 与用户 `~/.dsh/skills` 里的同名技能不受这里的开关影响（它们来自别的 provider）。技能清单来自宿主半的只读 route `GET /yushe-agent-kit/catalog`（HEAD 同路径；其余方法 405），一时加载不了的技能也算在册、它的设置原样保留；技能目录整体读不了才算读取失败（可重试；读取中与失败时不能修改，不会报成「没有技能」）。关掉某个技能、或两个调用方式都关掉时，技能名下一枚小标签写明后果（全文在悬停提示里，读屏也能读到）；关闭技能组件行则整套技能停用，配置保留；
   - **Agent 预设配置**：页首是「通用默认路由」（通用 subagent 未另行指定模型时用），下面每个领域 Agent 一张卡片（「启用」开关 + 模型）。默认路由全部是「跟随会话模型」（子智能体沿用发起会话的模型），需要固定模型的在这里自己选。Agent 卡片一行两张，可按名称 / 标识 / 简介筛选；模型从下拉里选择——搜索框在下拉浮层里（选择框宽度不变，浮层与它等宽），候选按提供方分组、每个模型一行（同会话里的模型选择器），首项"跟随会话模型"，其余与对话里的模型选择器同源，输入即时过滤（浮层只在选中一项或点到别处时关闭；移动端点开不会自动调起软键盘）；

   自动保存：改完立刻显示改后的值并写入，编辑器顶上一行说明状态（「保存中…」→「已保存，…」）。保存途中继续改，后面的修改排在前面那次之后依次写入；手填的提供方 / 模型停手片刻（或输入框失焦）才存，没填全时先不存（状态行点名是哪条路由，页签上点一枚圆点），填全即存。写入时发现配置刚在别处改过（另一个浏览器、CLI、手改 profile）：自动按最新值重试一次，你的这一下改动落在最新值上，别处的改动保留，不会整页覆盖。宿主连续两次不接受：改动撤回（开关回到已保存的样子），状态行单起一行写明「有一处修改没能保存」，带「重试」「放弃这次修改」，一直留到你拿主意（期间改别处不影响它）；只被拒绝一次时你察觉不到，结果就是「已保存」。页签栏与设置里「Web 扩展」页同一套分段式样式；每个入口各记自己最后看的页签。关闭配置中心行时预设回退内置默认路由、全部技能恢复开启。规则行没有设置项，没有「配置」按钮；

注意事项：

0. 从不含技能配置的版本升级后 MUST 重启宿主：Config 多了 `skills` 节、清单 route 是新加的，浏览器半刷新即生效但宿主半要重启才加载；未重启时技能页提示"尚未就绪"，预设页照常可用；
1. 用 `add` 子命令，MUST NOT 用 `install` 或尾部跟路径参数——注册 bundle 的 reconcile 只在"本次新增的依赖"上生效，依赖已存在时 `add` 也不会补注册，需先 `remove` 再 `add`；
2. 注册后**新开会话**才装载（已开的会话保留启动时的插件状态）；关闭组件行则对应能力移除，新会话即失效；
3. 历史 `yushe-user-rules` 插件与 rules 组件行勿同开（项目规则会被注入两遍）；该插件已并入本包（`src/dsh/components/rules/`），不再单独存在；
4. 旧版 CLI 装过的用户级 skills 软链（`~/.dsh/skills/yx-*`）会覆盖插件同名 skill，doctor 会告警建议删除。

## Claude Code：插件市场（仅 skills）

本仓库自身即一个单插件市场（`.claude-plugin/{marketplace,plugin}.json`，插件 source 为仓库根），GitHub 镜像匿名可克隆（2026-11-20 核实）：

```bash
claude plugin marketplace add leiax00/yushe-agent-kit
claude plugin install yushe-agent-kit@yushe-agent-kit
# 新版 Claude Code（≥ v2.1.292）可一步：claude plugin install yushe-agent-kit --marketplace leiax00/yushe-agent-kit
```

行为与边界：

1. `plugin.json` 的 `skills` 指向包内 `.agents/skills/`，全套 9 个整体分发，不可拆分（skill 间相对路径引用依赖全套在位）；
2. **rules 不走此通道**：Claude Code 插件组件没有 rules 形态，需要 rules 时用 yak CLI（用户级 `install claude` 或项目级 `install claude .`）；
3. 与 yak CLI 的 skills 通道**二选一**：同开 = 同名 skill 双源（插件副本 + `~/.claude/skills/` 软链并存），doctor 只诊断 yak 侧现场；
4. 更新：`claude plugin marketplace update yushe-agent-kit` 刷新市场目录，`claude plugin update yushe-agent-kit` 更新插件；本仓库发版时同步 bump `.claude-plugin/plugin.json` 的 `version`（Claude Code 以该字段变化判定用户侧更新，漏 bump 用户停在旧版）；
5. 本机无 claude CLI，`claude plugin validate` 未实跑；两份清单已按 2026-11-20 官方 marketplace/manifest 参考核对，`marketplace.json` 另通过 schemastore 官方 JSON Schema 本地校验。

## yak CLI

发布后（未发布前用仓库直跑，见下节）：

```bash
npx @leiax00/yushe-agent-kit install dsh        # 确保 DSH 整体插件已装（link: 开发期 / 包名发布后）
npx @leiax00/yushe-agent-kit install claude     # Claude Code：skills 软链 ~/.claude/skills + rules 复制 .claude/rules
npx @leiax00/yushe-agent-kit install claude .   # 项目级：kit 全量落位 .agents/，.claude/{skills,rules} 相对软链指向它
npx @leiax00/yushe-agent-kit doctor             # 诊断：遮蔽、双源、失效软链、命名不一致
npx @leiax00/yushe-agent-kit list               # 资源与映射清单
```

安装模式：

1. **默认用户级**（装一次对全部项目生效）：dsh = 确保整体插件已装；claude = skills 软链 + rules 复制；
2. **项目级**用 `install <target> <path>`（`.` 或绝对/相对路径，等价 `--project`）：kit 全量复制到该项目 `.agents/`（随 git 走、团队同版本）——Claude Code 软链 `.claude/{skills,rules}` 指向它；DSH 下项目内容以更高优先级覆盖插件（skills rank 200 > 600，rules 同名文件项目侧胜出）；
3. `--copy` 强制复制替代软链；工具目录下的实体内容判 conflict 不覆盖；重复 install 幂等；项目级是整体安装（skill 相对路径引用依赖全套在位），不提供部分安装。注意：项目级 `.agents/` 下同名的 kit **实体副本**会直接刷新，不会与本地定制合并——初始化新项目前先按[目录预检](../../.agents/skills/yx-project-init/references/landing.md#目录预检)检查；

## 开发期（仓库直跑）

```bash
npm install
npm run dev -- install dsh    # tsx 直跑源码
npm run build && node dist/bin/yak.js …   # 构建产物（dist/dsh 是插件入口，构建后 link 安装生效）
```

npm run build:client   # 编译浏览器半（src/dsh/client/ 工程 → 单文件 client.js，产物入库）
npm run dev:client     # 监听源码改动重编
npm run check:client   # 浏览器半类型检查（strict）

## 未支持的目标

opencode/codex/gemini 的目录约定未核实，CLI 会拒绝安装并说明原因；核实后在 `src/cli/targets/registry.ts` 登记映射（该文件是映射的唯一权威）。

## DSH 发现机制与排障

见 [dsh-discovery.md](dsh-discovery.md)。不要同时把 skills 复制到同一项目的 `.dsh/skills/` 与 `.agents/skills/`——`.dsh` 优先级更高，会造成同名双源。
