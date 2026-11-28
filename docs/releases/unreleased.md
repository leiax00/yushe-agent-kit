# Unreleased

## Added
- yak CLI（`bin/yak.js`，零依赖）：`install <target>` / `list` / `update` / `doctor`；registry 为目标映射唯一权威，未核实目录约定的目标拒绝安装；软链优先复制兜底
- 协作规则体系：`.agents/rules/`（交互原则、git 规范、文档底线），DSH 经 kit 整体插件注入、Claude Code 原生机制注入
- `yx-docs` skill：文档体系（分形布局、读写协议、决策记录、发版记录、何时写对照表）
- skill 命名统一 `yx-` 前缀
- `yx-task-kickoff` skill：任务启动流程（迭代/大任务/小任务/修 bug/继续任务 + 开分支与 worktree 操作流程）
- `yx-task-wrapup` skill：任务收尾流程（正常完成/中止不合入/迭代收尾 + 分支与 worktree 清理，含文档同步检查清单）
- `yx-release` skill：发版流程（semver 版本决策与版本策略判定、发版记录迁移、tag 与渠道发布；版本落位分技术栈参考 npm/Maven/Python/Go，发布形态覆盖发库与微服务服务级部署）
- kit 整体插件：一个 npm 包通过子路径组件提供 DSH 插件，skills provider（rank 600，项目/用户级同名可覆盖）+ 双层 rules 注入 + 预设行；Plugin Manager 中显示为 **语枢套件** 及其下的 **语枢套件 · 技能**、**语枢套件 · 规则**、**语枢套件 · Agent 预设** 三个组件行（中文界面）并独立开关
- Claude Code 插件市场通道：本仓库即单插件市场（`.claude-plugin/{plugin,marketplace}.json`，`skills` 指向 `.agents/skills/`），`claude plugin install yushe-agent-kit@yushe-agent-kit` 一步装全套 skills；rules 不走该通道（插件组件无 rules 形态），仍由 yak CLI 提供；发版时同步 bump `plugin.json` 版本
- DSH 领域智能体预设：`yx-backend` / `yx-frontend` / `yx-docs` 三个预设声明（`src/dsh/presets-*` 代码构建），persona 引导加载对应 yx- 技能 + 官方插件基座；技能与规则仍经 Host 级组件行提供，预设内不重复挂 provider；新开会话可选、可设默认，也可被子智能体（`allowedAgentPresets`）、squad 成员与任务板卡片引用
- 预设行改用包根名加载（浏览器半的机制要求：client-modules 只认包根行），同包新增 Web 浏览器半（`./client`），模型路由经插件页的配置卡片编辑（`plugins.bundle.config` 座位；官方 volatile 设置通道 configForms）。Config 两节改为 `.volatile()`，配置中心行监听 `settings/document-updated` 与 `loader/volatile-update`（后者是 volatile 就地提交的直接信号，不依赖设置面板是否重读）广播新快照，预设行据此重注册：先解析新路由再换装，快照与已注册内容一致时不动作，解析失败时保留现有预设；保存即时生效、预设行无需重启
- 模型路由支持继承与候选链：`provider: 'inherit'`（UI 选择框首项"跟随会话模型"）让该预设的子智能体省略 `agentOptions`、合并父会话模型路由（spawn provider 原生语义）；每条路由支持 `candidates` 候选链，预设行注册时经宿主 `llm.listModels` 探测选第一个可用候选（目录读不出则信任首选），链尾自动补 `inherit` 兜底——模型下线/未配置时自动退回跟随会话
- 插件级统一配置中心（web-all 同构）：重组为"包根配置中心行 + skills/rules/presets 三组件行"（组件代码按 `src/dsh/{config,skills,rules,presets}/` 目录拆分）；配置中心行（id `yushe-agent-kit`）持有全 kit 的 volatile Config（按组件分节，现 `presets` 节）并以 `ctx.provide('kitConfig')` 服务向组件行分发快照与变更广播；预设行经软 `ctx.inject` 消费服务，配置中心行关闭时回退内置默认。配置 UI 按组件分页、数据同源（configForms 活表单）：插件页的配置卡片（`plugins.bundle.config` 座位，点插件进入后、简介之下、组件列表之上）与设置面板 `settings.section` 顶级导航节是带页签的三页（「基础配置」占位、「技能配置」「Agent 预设配置」；没有记过页签时默认落在「技能配置」），技能行 / 预设行的"配置"按钮只打开各自那一页（`plugins.row.config` 座位，不画页签，标题与描述由插件页自己画）；与套件同名的配置中心行没有配置入口；「Agent 预设配置」页页首是通用默认路由，下面是 Agent 卡片；页签栏与设置里「Web 扩展」页同一套分段式样式（浅色轨道铺满内容宽、页签等宽、高亮块随选中项滑动，方向键 / Home / End 切换），有未保存修改的页在文字后带一枚圆点。「Agent 预设配置」每个 Agent 一张卡片（一行两张，窄容器自动退回一张），可按名称 / 预设 id / 专线工具名 / 简介即时筛选（带匹配计数与清除；只影响显示，保存的仍是整张路由表，被筛选隐藏的 Agent 未填全时保存栏会点明）：名称与简介取自已注册的预设名册（`remote.agentPresets.list()`，与预设定义同源），另显示预设 id、专线工具名、「启用」开关与预设注册异常提示。模型用下拉选择：选择框宽度始终不变，浮层与选择框等宽、底色不透明（半透明皮肤下也可读），搜索框在浮层里（不在选择框上输入）；候选按提供方（账号）分组，小标题吸顶，每个模型一行、选中的那一行右侧带对勾，与会话里的模型选择器同一套排布，首项「跟随会话模型」自成一行；搜索框无边框，带搜索词时右侧出现清除按钮；输入即时过滤（模型名 / 标识 / 账号，忽略大小写），方向键选择、Enter 确认、Escape 只收起浮层并把焦点还给选择框；目录取不到时退回的手填输入在半栏卡片里逐行排布；移动端点开不自动调起软键盘（要筛选再点搜索框）；浮层只在选中一项、点到别处、Escape / Tab 时收起，失焦、页面滚动、窗口缩放、软键盘弹出与收起都不收起，只是跟着选择框重新定位（按 visualViewport 算可视区，空间不够就向上展开并压矮列表，选择框被滚出可视区时夹回可视区内）；目录与对话里的模型选择器、官方子智能体设置卡片同源（`remote.session.modelCatalog()`，经 scoped inject 在使用时取）；配置里有而目录中没有的路由原样显示并标注，目录服务不在场或读取失败时退回手填提供方 / 模型（可重试）。加载 / 不可用 / 只读分别明示；已有候选链的路由锁定选择并说明；预设行显示名恢复（新增 `./presets/locale`）
- 预设智能体的人设提示词抽到 `src/dsh/components/presets/prompts.ts`（共用底线、主力预设、三个领域预设、计划模式规则分段集中），人设文本未变；计划模式那段由照抄宿主的英文改为中文，`skeleton.ts` 只负责装配
- DSH 宿主半目录整理：三个组件行归入 `src/dsh/components/{skills,rules,presets}/`，各组件的词典就近放在自己目录下（包的导出路径 `./skills` 等不变）
- 浏览器半重写为与 we-portal 同构的前端工程（`src/dsh/client/`：JSX、Tailwind v4、app / features / shared 分层、类型对齐的中英词典），由 `npm run build:client` 编成单文件 `client.js` 入库；界面与行为不变，颜色改用宿主主题 token（错误提示原先引用的 token 宿主并未定义、从未真正显示为红色，现改用 `--dsw-alias-state-error-primary`）
- 技能逐个开关：配置新增 `skills` 节（`items` 只保存与默认值不同的行——`enabled` / `modelInvocable` / `userInvocable`，默认三项全开），技能 provider 每次列目录时按它过滤并设置调用策略（关闭的技能不再出现；只关「模型可调用」的仍可用 `/技能名` 手动调用），配置变更即让技能注册表重新发现目录，无需重启。技能配置页列出套件自带的技能（名称、简介；加载不了的说明原因），一个技能一张卡片流式排布（简介至多两行，超出省略，被截断的悬停浮出气泡看全文），启用为拨杆开关、调用方式收进一个「调用方」下拉（全部 / 模型调用 / 用户调用；两布尔都关的旧值只作显示，不再可选），可筛选；技能清单来自配置中心行的只读 route `GET /yushe-agent-kit/catalog`（HEAD 同路径，其余方法 405；设置不经它写），一时加载不了的技能也算在册、它的设置在保存时原样保留；技能目录整体读不了按读取失败处理（provider 报告本次发现不完整，清单 route 答 500），页面可重试，不会报成「没有技能」。项目 / 用户目录里的同名技能来自别的 provider，不受这里的开关影响；包升级后消失的技能留下的旧行在下次保存时清掉。宿主半未重启（Config 尚无 `skills` 节）时技能页提示重启，预设页照常可用

## Changed
- 配置页按组件拆分：预设行的"配置"只打开「Agent 预设配置」页，原先单独一页的「通用默认路由」并入该页页首；技能行的"配置"打开新增的「技能配置」页；插件页的配置卡片（`plugins.bundle.config` 座位，两个页签）与设置面板的"语枢套件"节保留。与套件同名的配置中心行不再有"配置"按钮与详情页（与插件页卡片重复）；卡片改读官方 configForms 通道，自建的 `/yushe-agent-kit/config` 读写 route 移除——设置只经官方通道读写
- 配置改为自动保存：去掉保存按钮，改完立即生效。写入时若配置刚在别处改过，按最新值重试一次（只落这一下改动，不整页覆盖别处的修改）；手填路由停手或失焦才存，没填全时先不存（点名是哪条）并在页签上点圆点；宿主连续两次不接受则撤回改动，状态行单起一行写明并给「重试」「放弃这次修改」，直到用户拿主意。保存状态区常驻（改动自动保存 / 保存中 / 已保存 / 没填全），同一节的各入口同步。写入不带显式版本号（交给表单按写队列记版本）；修改按路由标识而非下标重放，路由表在别处被重排也不会改错行
- 浏览器半的界面文案改经宿主 locale 服务注册（`ctx.locale.register` / `bind`），随界面语言切换重绘；最后看的页签按入口各记一份（设置面板与插件页互不影响）。模型下拉的样式表随每个编辑页挂载（不带页签的预设组件页同样需要搜索框的字号与触屏规则）；焦点在浮层里的「清除搜索」按钮上时，回车不再被当成选中模型；加载不了的技能的开关指向页面上确实画出的错误行；清除筛选后焦点回到筛选框
- 套件的默认模型路由全部改为「跟随会话模型」：通用 subagent 的兜底路由与后端 / 前端 / 文档三条领域专线都不再默认指定模型，子智能体沿用发起会话的模型；需要固定模型的在套件配置里自行选择（此前默认 `zai-coding-cn / glm-5.3`）。已保存过的显式配置不受影响
- git-workflow 规则新增合入方式约定：单笔或少量简单提交快进合并（`--ff-only`），多提交且各提交有意义时保留 merge 节点；wrapup 收尾参考同步
- `yx-api-design` 明确 API schema 以 OpenAPI 源文件为载体：源文件唯一、design-first 默认、布局引用 yx-docs、错误结构入可复用 schema
- `docs-management` 规则瘦身为底线并指向 `yx-docs` skill
- 文档结构重组为 usage/tech/standards/releases + glossary + AUTHORING（原 USAGE.md/AUTHORING.md 拆分迁移）
- git 分支模型改为"任务分支沙箱"：门禁后移至合入前、允许 checkpoint 提交、同机并行用 worktree 隔离、提交授权分两级
- 安装模型：DSH 收敛为整体插件单一通道（`install dsh` = 确保插件已装）；CLI 支持 `install <target> <path>` 项目级整体落位；Claude Code 用户级软链 + 项目级相对软链双模式
- rules 注入引擎（scan/engine/render/frontmatter/glob）并入包内 `src/plugin/rules-engine/`，`yushe-user-rules` 独立插件退役（`.agents/dsh/` 目录移除）
- DSH 侧目录重组：`src/plugin/` 更名 `src/dsh/`，Cordis 声明收拢至 `src/dsh/cordis/`（`components.patch.yml` 组件行 + `presets/` 预设文件），`dsh.bundle.patch` 改为文件数组引用；package.json 入口与 files 同步指向 `dist/dsh` 与 `src/dsh/`

## Fixed
- 组件行的中文标题此前在 zh 词条里写成了英文（Yushe Agent Kit Skills 等），插件页上不显示中文；现改为「语枢套件 · 技能」「语枢套件 · 规则」「语枢套件 · Agent 预设」，套件本身为「语枢套件」，描述同步反映新增的开关与路由配置
