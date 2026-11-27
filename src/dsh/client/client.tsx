/**
 * yushe-agent-kit 浏览器半：按组件拆分的配置页，改一下存一下。数据同源——
 * 都是配置中心行 `yushe-agent-kit` 的 volatile Config（`presets` / `skills`
 * 两节）。
 *
 * 页面 = 两个编辑器 + 一个占位页 + 一个外壳：
 * - `SkillsEditor`「技能配置」：套件自带的技能一张卡片，流式排布，简介至多两行
 *   （启用 / 模型可调用 / 用户可调用）；
 * - `PresetsEditor`「Agent 预设配置」：通用默认路由，加每个领域 Agent 一张
 *   卡片（名称与简介取自已注册的预设名册 `remote.agentPresets.list`）；
 * - `BasicEditor`「基础配置」：占位，一句话说明将来放什么；
 * - `ConfigPage` 外壳：标题、说明、页签栏（多于一个编辑器时才画）；
 * - `Tip`：轻提示气泡（悬停 / 聚焦弹一句话，可选只在截断时弹）；
 * - `Select`：下拉选择（按钮 + portal 菜单，menuitemradio 语义）。
 *
 * 入口三处，都读写官方 configForms 活表单（volatile 设置通道）：
 * - `plugins.bundle.config`（key = 包名）：插件页的配置卡片——点插件行进入后、
 *   组件列表之上，带页签，是套件整体的配置（`BundlePanel`）；
 * - `plugins.row.config`（key = 包名#行 id）：技能行 / 预设行的「配置」按钮，
 *   只有各自那一页，不画页签栏（页面自己已经画了标题与描述，面板里不再重复）；
 * - 设置面板的「语枢套件」节：带页签。
 * 与套件同名的配置中心行不注册行配置页：它没有「配置」按钮，也就没有详情页
 * （在插件管理器里，套件的配置入口只在插件页的卡片里；各组件行各有一页）。
 * 保存即热更新：配置中心行广播新快照，预设行按新路由重新注册，技能行让技能
 * 注册表重新发现目录。
 *
 * 自动保存（见 `autosave`）：没有保存按钮，改一下存一下。界面显示的是排队中的
 * 修改作用在服务端当前值上的结果；保存按节在所有入口间共用单飞队列，保存途中
 * 再改只是往后排。没填全的路由先不存（页签上点圆点），保存失败则撤回修改、
 * 状态行说明原因并给「重试」。
 *
 * 技能清单（名称、简介、哪个加载不了）没有对应的宿主 remote，走宿主半自建的
 * 只读 route `/yushe-agent-kit/catalog`；设置本身不经它写。模型下拉与对话里
 * 的模型选择器同源（`remote.session.modelCatalog()`）。这些数据源与本插件
 * 并列装配，经 scoped inject 在使用时才取；取不到时分别退回「读不到清单」
 * （可重试，此时不能保存）与手填提供方 / 模型。
 *
 * 文案经宿主 locale 服务注册（`ctx.locale.register`），按界面语言取词；
 * 界面语言切换时，已挂载的面板随 locale 版本重绘，导航标签重新取词。
 *
 * 格式与构建说明：浏览器产物是 DSH 客户端模块加载器的专用格式
 * （`window.__ModuleLoader__.load`），React 等外部依赖由加载器注入。本文件
 * `client.tsx` 是 TypeScript 源码，经 esbuild 编译成同目录的 `client.js`
 * （`npm run build:client`；产物入库，宿主只认编译后的 JS）——不要直接改
 * `client.js`。React 的类型经 `typeof import('react')` 取得（运行时仍是加载器
 * 注入的那一份）；只用主题 token 与原生元素，不引入宿主客户端包。
 */
declare global {
  interface Window {
    __ModuleLoader__: { load(module: { id: string; factory: (require: (id: string) => any) => any }): void }
  }
}
window.__ModuleLoader__.load({
  id: '@leiax00/yushe-agent-kit',
  factory(require: (id: string) => any) {
    const React = require('react') as typeof import('react')
    const { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } = React
    const { createPortal } = require('react-dom') as typeof import('react-dom')

    /** 本 bundle 的 npm 包名：行配置座位 key 的前缀。 */
    const BUNDLE_NAME = '@leiax00/yushe-agent-kit'
    /** 配置中心行（包根行）的行 id，也是 settings 的 namespace。它只承载配置
     *  与浏览器半，自己没有配置入口：套件整体的配置在插件页的卡片里。 */
    const CONFIG_ROW_ID = 'yushe-agent-kit'
    /** 有「配置」按钮的两个组件行：技能行、预设行，各自打开哪些编辑器（只有
     *  一个，不画页签栏），`summary` 是该行缺描述时的一句简介。规则行没有
     *  设置项，不在此列。 */
    const ROWS = [
      { id: 'yushe-agent-kit-skills', panels: ['skills'], summary: 'summarySkills' },
      { id: 'yushe-agent-kit-presets', panels: ['presets'], summary: 'summaryPresets' },
    ]
    /** 插件页卡片（套件整体的配置）放哪些编辑器：顺序即页签顺序。 */
    const KIT_PANELS = ['basic', 'skills', 'presets']
    /** 宿主半自建的只读 route：套件自带的技能清单。 */
    const CATALOG_ROUTE = '/yushe-agent-kit/catalog'
    /** locale 词典 namespace。 */
    const NS = 'yushe-agent-kit'
    /** 「跟随会话模型」在配置里的写法（提供方与模型都为空是同一含义）。 */
    const INHERIT = 'inherit'

    /** 文案：扁平键值（`{name}` 占位由 locale 服务替换），经宿主 locale 服务注册。 */
    const DICTS = {
      zh: {
        settingsNav: '语枢套件',
        sectionTitle: '语枢套件',
        sectionDesc: '技能与 Agent 预设的配置。改动自动保存，保存后即时生效。',
        configTitle: '套件配置',
        cardDesc: '技能与 Agent 预设的套件配置，改动自动保存、即时生效。下方与套件同名的组件只承载这份配置，本身没有设置项。',
        summarySkills: '套件自带技能的开关与调用方',
        summaryPresets: '通用 subagent 与各领域 Agent 的模型路由',
        tabBasic: '基础配置',
        tabSkills: '技能配置',
        tabPresets: 'Agent 预设配置',
        basicPlaceholder: '套件级通用设置（如各类总开关）将放在这里，目前暂无可配置项。',

        // ---- Agent 预设
        noRoutes: '暂无领域专线',
        fallback: '通用默认路由',
        fallbackHint: '通用 subagent 未另行指定模型时使用',
        agents: '领域 Agent',
        inherit: '跟随会话模型',
        inheritHint: '不指定模型，跟随发起派发的会话所用的模型',
        provider: '提供方',
        model: '模型',
        enabled: '启用',
        enabledHint: '关闭后该专线不出现在主力预设的派发工具里',
        emptyRoute: '未填写时仍跟随会话模型',
        incompleteNamed: '有路由没填全（提供方与模型要同时填写），填全后自动保存：{names}',
        chainKept: '含候选链（{n} 个候选，按序探测）：此时提供方 / 模型不生效，本面板不编辑候选链',
        rules: '所选模型不在宿主模型目录中时（例如后来被移除），该路由自动退回「跟随会话模型」。',
        presetBroken: '预设注册异常：',
        filterAgents: '筛选 Agent 预设',
        clearFilter: '清除筛选',
        agentCount: '匹配 {m} / {n} 个 Agent',
        noMatchAgents: '没有匹配的 Agent 预设，换个关键词试试',
        incompleteHidden: '（有未填全的 Agent 被筛选隐藏了）',
        'domain.yx-backend': '后端工程',
        'domain.yx-frontend': '前端工程',
        'domain.yx-docs': '文档与交付',
        savedPresets: '已保存，预设已按新路由重新注册',

        // ---- 模型下拉
        catalogLoading: '正在读取模型目录…',
        catalogEmpty: '模型目录为空：可在「模型」设置里添加或获取可用模型',
        catalogFailed: '模型目录读取失败，可直接填写提供方与模型：',
        retry: '重试',
        notListedSuffix: '（不在当前模型目录中）',
        searchModels: '搜索模型',
        clearSearch: '清除搜索',
        pickModel: '选择模型',
        noMatch: '没有匹配的模型',

        // ---- 技能
        skillsLoading: '正在读取技能清单…',
        skillsFailed: '技能清单读取失败：',
        skillsEmpty: '套件里没有技能',
        skillsStale: '技能配置尚未就绪：宿主半还是旧结构，重启宿主后可用',
        filterSkills: '筛选技能',
        skillCount: '匹配 {m} / {n} 个技能',
        noMatchSkills: '没有匹配的技能，换个关键词试试',
        skillEnabledHint: '关闭后模型看不到这个技能，也不能用 / 调用',
        modelInvocable: '模型可调用',
        invocationLabel: '调用方',
        optAll: '全部',
        optModel: '模型调用',
        optUser: '用户调用',
        optNeither: '不开放调用',
        skillBroken: '无法加载：',
        skillOffNote: '已关闭：模型看不到这个技能，也不能用 / 调用。调用方式会保留，重新开启后照旧生效。',
        nobodyMayInvoke: '模型与用户都已关闭：这个技能实际上不会出现。',
        offTag: '已关闭',
        nobodyTag: '未开放调用',
        skillsRules: '只关掉「模型可调用」的技能，仍可在输入框里用 / 加技能名手动调用；项目或用户目录里的同名技能不受这里的开关影响。',
        savedSkills: '已保存，技能清单已更新',

        // ---- 通用：自动保存的状态行
        saving: '保存中…',
        saveRejected: '有一处修改没能保存，已恢复为当前已保存的配置',
        dropChange: '放弃这次修改',
        autoSaveNote: '改动自动保存，保存后即时生效',
        saveFailed: '保存失败：',
        tabUnsaved: '有修改还没保存',
        tabFailed: '保存失败',
        loading: '正在读取配置…',
        readonly: '当前配置只读（宿主未开放写入）',
        unavailable: '套件配置暂不可用：承载它的组件「语枢套件」未启用或尚未就绪，可在「插件」里查看它的状态',
      },
      en: {
        settingsNav: 'Yushe agent kit',
        sectionTitle: 'Yushe agent kit',
        sectionDesc: 'Skills and agent presets. Changes are saved automatically and take effect once saved.',
        configTitle: 'Kit configuration',
        cardDesc: 'Kit-wide skills and agent presets; changes are saved automatically and take effect once saved. The component below that carries the kit\'s own name only holds this configuration and has no settings of its own.',
        summarySkills: 'Which shipped skills are on, and who may invoke them',
        summaryPresets: 'Model routes of the generic subagent and each domain agent',
        tabBasic: 'Basics',
        tabSkills: 'Skills',
        tabPresets: 'Agent presets',
        basicPlaceholder: 'Kit-wide settings, such as master switches, will appear here; none are available yet.',

        // ---- Agent presets
        noRoutes: 'No domain agents configured',
        fallback: 'Generic default',
        fallbackHint: 'Used by the generic subagent unless it picks a model itself',
        agents: 'Domain agents',
        inherit: 'Follow session model',
        inheritHint: 'Name no model; follow the model of the session that spawns',
        provider: 'Provider',
        model: 'Model',
        enabled: 'Enabled',
        enabledHint: 'When off, this agent is no longer available in the lead preset\'s delegation tools',
        emptyRoute: 'Falls back to the session model while left blank',
        incompleteNamed: 'Some routes are incomplete (a named route needs both the provider and the model); they save once complete: {names}',
        chainKept: 'Has a candidate chain ({n} candidates, probed in order): provider / model stay unused, and this panel does not edit the chain',
        rules: 'A model missing from the Host catalog (removed later, for example) makes the route fall back to following the session model.',
        presetBroken: 'Preset failed to activate: ',
        filterAgents: 'Filter agent presets',
        clearFilter: 'Clear filter',
        agentCount: '{m} of {n} agents',
        noMatchAgents: 'No agent preset matches; try another keyword',
        incompleteHidden: ' (a filtered-out agent is incomplete)',
        'domain.yx-backend': 'Backend',
        'domain.yx-frontend': 'Frontend',
        'domain.yx-docs': 'Docs',
        savedPresets: 'Saved; presets re-registered with the new routes',

        // ---- Model picker
        catalogLoading: 'Loading the model catalog…',
        catalogEmpty: 'The model catalog is empty: add or discover models under Models',
        catalogFailed: 'The model catalog could not be read; type the provider and model instead: ',
        retry: 'Retry',
        notListedSuffix: ' (not in the current model catalog)',
        searchModels: 'Search models',
        clearSearch: 'Clear search',
        pickModel: 'Choose a model',
        noMatch: 'No matching model',

        // ---- Skills
        skillsLoading: 'Loading the skill list…',
        skillsFailed: 'The skill list could not be read: ',
        skillsEmpty: 'The kit ships no skills',
        skillsStale: 'Skill settings are not ready yet: the host half still has the old layout; restart the host',
        filterSkills: 'Filter skills',
        skillCount: '{m} of {n} skills',
        noMatchSkills: 'No skill matches; try another keyword',
        skillEnabledHint: 'When off, the model no longer sees this skill and / cannot invoke it',
        modelInvocable: 'Model may invoke',
        invocationLabel: 'Invocation',
        optAll: 'All',
        optModel: 'Model invoke',
        optUser: 'User invoke',
        optNeither: 'Neither',
        skillBroken: 'Cannot be loaded: ',
        skillOffNote: 'Off: the model no longer sees this skill and / cannot invoke it. The invocation switches are kept and apply again once it is back on.',
        nobodyMayInvoke: 'Neither the model nor the user may invoke it: this skill does not show up anywhere.',
        offTag: 'Off',
        nobodyTag: 'Not invocable',
        skillsRules: 'A skill that only turns off "Model may invoke" stays available as / plus its name. Same-name skills in project or user directories ignore the switches here.',
        savedSkills: 'Saved; the skill list is updated',

        // ---- Shared: the auto-save status line
        saving: 'Saving…',
        saveRejected: 'A change could not be saved and was rolled back to the saved configuration',
        dropChange: 'Drop it',
        autoSaveNote: 'Changes are saved automatically and take effect once saved',
        saveFailed: 'Save failed: ',
        tabUnsaved: 'Not saved yet',
        tabFailed: 'Save failed',
        loading: 'Loading configuration…',
        readonly: 'Configuration is read-only (host refused writes)',
        unavailable: 'Kit configuration is unavailable: the component named after the kit, which holds it, is off or not ready yet (see its state under Plugins)',
      },
    }

    /** 样式只用主题 token（带回退值）与原生元素；尺寸、圆角、配色对照宿主
     *  设置表单的输入框与保存按钮，随宿主明暗主题走。 */
    const MENU_FILL = 'var(--dsw-menu-surface-fill, var(--dsw-alias-bg-layer-3, #fff))'
    /** 同一材质色叠三层（连同底色共四层）：0.64 ~ 0.7 的单层不透明度叠出 0.99。 */
    const MENU_FILL_3 = `linear-gradient(${MENU_FILL}, ${MENU_FILL}), linear-gradient(${MENU_FILL}, ${MENU_FILL}), linear-gradient(${MENU_FILL}, ${MENU_FILL})`
    /** 半透明：只读 / 不可用的控件与说明。 */
    const DIM = { opacity: 0.55 }
    const css = {
      panel: { display: 'grid', gap: 12, padding: '4px 0' },
      title: { margin: 0, fontSize: 18, fontWeight: 600, color: 'var(--dsw-alias-label-primary, inherit)' },
      // 插件页卡片的小标题：与该页各节的小标题同一规格（h4，14px / 20px / 500）
      sectionTitle: { margin: 0, fontSize: 14, lineHeight: '20px', fontWeight: 500, color: 'var(--dsw-alias-label-primary, inherit)' },
      desc: { margin: 0, fontSize: 13, lineHeight: 1.6, color: 'var(--dsw-alias-label-tertiary, inherit)' },
      block: { display: 'grid', gap: 8, padding: '12px 0' },
      tabBody: { display: 'grid', gap: 12 },
      blockDivided: {
        display: 'grid', gap: 8, padding: '12px 0',
        borderTop: '1px solid var(--dsw-alias-border-l3, rgba(128,128,128,.25))',
      },
      hidden: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' },
      linkBtn: {
        appearance: 'none', fontFamily: 'inherit', fontSize: 13, padding: 0, margin: '0 0 0 8px', cursor: 'pointer',
        border: 'none', background: 'none', textDecoration: 'underline',
        color: 'var(--dsw-alias-label-primary, currentColor)',
      },
      head: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 13, color: 'var(--dsw-alias-label-primary, inherit)' },
      fields: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
      // 手填的提供方 / 模型：宽时并排，半栏卡片里各占一行（输入框填满）
      routeFields: {
        flex: '1 1 280px', minWidth: 0, display: 'grid', gap: '6px 10px',
        gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
      },
      row: { display: 'flex', alignItems: 'center', gap: 6 },
      label: { fontSize: 13, color: 'var(--dsw-alias-label-secondary, inherit)' },
      badge: {
        fontSize: 12, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        background: 'var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,.15))',
        borderRadius: 'var(--dsw-radius-sm, 6px)', padding: '2px 8px',
      },
      input: {
        height: 34, boxSizing: 'border-box', flex: '1 1 140px', minWidth: 140, padding: '0 12px',
        border: '0.5px solid var(--dsw-alias-border-l4, rgba(128,128,128,.4))',
        borderRadius: 'var(--dsw-radius-md, 8px)', background: 'var(--dsw-alias-bg-layer-3, transparent)',
        fontFamily: 'inherit', fontSize: 13, lineHeight: 1.5, color: 'var(--dsw-alias-label-primary, inherit)',
      },
      trigger: {
        height: 34, boxSizing: 'border-box', width: '100%', padding: '0 12px', cursor: 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, textAlign: 'left',
        border: '0.5px solid var(--dsw-alias-border-l4, rgba(128,128,128,.4))',
        borderRadius: 'var(--dsw-radius-md, 8px)', background: 'var(--dsw-alias-bg-layer-3, transparent)',
        fontFamily: 'inherit', fontSize: 13, lineHeight: 1.5, color: 'var(--dsw-alias-label-primary, inherit)',
        appearance: 'none',
      },
      // 触发按钮里的文字：可收缩、超长省略（卡片只有半栏宽时放不下长模型名）
      triggerLabel: { flex: '1 1 0', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      caret: { fontSize: 10, opacity: 0.6 },
      field: { flex: '1 1 240px', minWidth: 200, maxWidth: 480, position: 'relative' },
      // 卡片里选择框贴底：同一行两张卡片等高，简介长短不一时两个选择框仍然对齐
      cardPicker: { marginTop: 'auto' },
      // 浮层：顶上一条搜索框，下面是按提供方分组的候选列表，宽度严格等于
      // 选择框。卡片、搜索行、分组小标题与选项的尺寸配色都对照会话里的模型
      // 选择器（ui-model-selection）与宿主菜单卡片。底色取宿主下拉菜单的
      // 材质色（--dsw-menu-surface-fill，皮肤也沿用它），同一色叠四层把不
      // 透明度提到 99%——皮肤会把面板各层底色改成半透明，单层会透出后面的
      // 内容；描边与投影同宿主菜单（--dsw-elevation-prominent）。
      popover: {
        position: 'fixed', zIndex: 1001, display: 'grid', padding: 4, boxSizing: 'border-box',
        backgroundImage: MENU_FILL_3, backgroundColor: MENU_FILL,
        border: 0,
        borderRadius: 'var(--dsw-radius-md, 8px)',
        boxShadow: 'var(--dsw-elevation-prominent, 0 0 0 0.5px rgba(128,128,128,.3), 0 8px 24px rgba(0,0,0,.18))',
        color: 'var(--dsw-alias-label-primary, inherit)',
      },
      // 搜索行：无边框，靠占位文字与光标示意，同会话选择器
      searchRow: { position: 'relative', margin: '2px 0 3px' },
      // 只写 padding 的各边（有搜索词时右边给清除按钮让位），简写与单边混用 React 会告警
      // 字号在样式表里（.yak-search）：触屏要用 16px，内联样式会盖住媒体查询
      search: {
        boxSizing: 'border-box', width: '100%', height: 28, paddingTop: 0, paddingBottom: 0, paddingLeft: 7, paddingRight: 7,
        border: 0, borderRadius: 'var(--dsw-radius-md, 8px)', background: 'transparent',
        fontFamily: 'inherit', lineHeight: 'normal', color: 'var(--dsw-alias-label-primary, inherit)',
      },
      searchClear: {
        position: 'absolute', top: '50%', right: 4, transform: 'translateY(-50%)',
        display: 'grid', placeItems: 'center', width: 24, height: 24, padding: 0,
        border: 'none', borderRadius: '50%', background: 'transparent',
        color: 'var(--dsw-alias-label-secondary, inherit)', cursor: 'pointer',
      },
      list: { listStyle: 'none', margin: 0, padding: 0, maxHeight: 320, overflowY: 'auto' },
      // 分组：提供方（账号）小标题吸顶，下面每个模型一行
      group: { marginTop: 2 },
      groupHead: {
        display: 'block', position: 'sticky', top: 0, zIndex: 1, padding: '2px 6px 0',
        fontSize: 10, lineHeight: '15px', fontWeight: 500,
        color: 'var(--dsw-alias-label-tertiary, inherit)',
        // 常态与卡片同色看不出接缝；吸顶时盖住从下面滚过的选项
        backgroundImage: MENU_FILL_3, backgroundColor: MENU_FILL,
      },
      groupList: { listStyle: 'none', margin: 0, padding: 0 },
      // 选项：模型名一行，选中项右侧对勾。取宿主菜单的紧凑档
      // （min-height 24、内边距 2px 6px、11px 字），比会话选择器的标准档紧两档
      option: {
        display: 'flex', alignItems: 'center', gap: 5, boxSizing: 'border-box', minHeight: 24, padding: '2px 6px',
        borderRadius: 'var(--dsw-radius-sm, 6px)', cursor: 'pointer',
      },
      optionTitle: {
        flex: '1 1 0', minWidth: 0, fontSize: 11, lineHeight: '17px', fontWeight: 400,
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
      },
      check: { display: 'grid', placeItems: 'center', flex: '0 0 12px' },
      optionActive: { background: 'var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,.15))' },
      note: { padding: '8px 10px', fontSize: 12, lineHeight: 1.5, color: 'var(--dsw-alias-label-tertiary, inherit)' },
      // 卡片：能放得下就一行两张（设置面板的内容列约 564px），窄容器自动退回一张
      stack: { display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fill, minmax(252px, 1fr))' },
      // 技能卡片：流式排布，放得下几张排几张，宽度有下限，同一行等高
      skillStack: {
        display: 'grid', gap: 12, alignItems: 'stretch',
        gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 228px), 1fr))',
      },
      card: {
        display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 14px',
        border: '1px solid var(--dsw-alias-border-l3, rgba(128,128,128,.25))',
        borderRadius: 'var(--dsw-radius-md, 8px)',
        background: 'var(--dsw-alias-bg-layer-2, transparent)',
      },
      cardHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
      cardMain: { minWidth: 0, flex: '1 1 0' },
      cardTitle: { fontSize: 14, fontWeight: 600, lineHeight: 1.5, color: 'var(--dsw-alias-label-primary, inherit)' },
      // 技能名：标识就是 / 命令里的那串字，长了允许折行；字重放轻，与正文一个字体
      skillName: {
        fontSize: 13, fontWeight: 500, lineHeight: '20px', letterSpacing: '0.01em', overflowWrap: 'anywhere',
        color: 'var(--dsw-alias-label-primary, inherit)',
      },
      // 技能的调用方式：一个下拉（全部 / 仅模型 / 仅用户 / 不开放调用），
      // 一条虚线隔开、压在卡片底部
      invocation: {
        display: 'grid', gap: 6, marginTop: 'auto', paddingTop: 10,
        borderTop: '1px dashed var(--dsw-alias-border-l3, rgba(128,128,128,.25))',
      },
      invocationRow: { display: 'flex', alignItems: 'center', gap: 8 },
      invocationLabel: { flex: 'none', fontSize: 12, lineHeight: '16px', color: 'var(--dsw-alias-label-secondary, inherit)' },
      // 卡片里的简介：至多两行，超出省略（全文在悬停提示里）
      skillDesc: { margin: 0, fontSize: 12, lineHeight: '18px', color: 'var(--dsw-alias-label-secondary, inherit)' },
      // 按行数裁（旧内核退化为不裁，文字完整）
      clamp2: { display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden', overflowWrap: 'anywhere' },
      saveBtn: {
        appearance: 'none', fontFamily: 'inherit', fontSize: 13, lineHeight: 1.5, padding: '5px 14px',
        borderRadius: 'var(--dsw-radius-md, 8px)', cursor: 'pointer', border: '1px solid transparent',
        background: 'var(--dsw-alias-label-primary, currentColor)', color: 'var(--dsw-alias-bg-layer-3, inherit)',
      },
      toolbar: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
      filter: {
        height: 34, boxSizing: 'border-box', flex: '0 1 320px', minWidth: 180, padding: '0 12px',
        border: '0.5px solid var(--dsw-alias-border-l4, rgba(128,128,128,.4))',
        borderRadius: 'var(--dsw-radius-md, 8px)', background: 'var(--dsw-alias-bg-layer-3, transparent)',
        fontFamily: 'inherit', fontSize: 13, lineHeight: 1.5, color: 'var(--dsw-alias-label-primary, inherit)',
      },
      actions: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
      clamp: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
      // 技能行里的小标签（已关闭 / 不可调用），全文在悬停提示与读屏文字里
      rowNote: { display: 'flex', alignItems: 'center', gap: 6, marginTop: 4, overflow: 'hidden' },
      tag: {
        fontSize: 11, lineHeight: '16px', padding: '0 6px', flex: 'none', fontWeight: 400,
        borderRadius: 'var(--dsw-radius-sm, 6px)',
        background: 'var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,.15))',
        color: 'var(--dsw-alias-label-secondary, inherit)',
      },
      status: { margin: 0, fontSize: 13, color: 'var(--dsw-alias-label-secondary, inherit)' },
      hint: { margin: 0, fontSize: 12, lineHeight: 1.6, color: 'var(--dsw-alias-label-tertiary, inherit)' },
      error: { margin: 0, fontSize: 12, color: 'var(--dsw-alias-label-error, inherit)' },
    }

    /**
     * 页签栏：与设置里「Web 扩展」页的分段页签同一套画法——浅色轨道铺满
     * 内容宽，页签等宽，高亮块是一枚随选中项滑动的浅色圆角块。hover /
     * focus-visible / 伪元素 / 过渡内联样式写不了，所以样式以 <style> 元素
     * 随编辑面板渲染，面板卸载即移除（dsh-doc 的组件局部样式做法）。
     * 颜色取主题 token，暗色主题按宿主标记（body[data-ds-dark-theme]）把
     * 高亮块换成半透明白、不带投影，与该页一致。系统强制高对比（Windows
     * 高对比模式）下背景与投影都会被抹掉，选中项改用系统色描边，否则看不出
     * 选的是哪个。类名带 yak- 前缀，不与宿主 / 其他插件撞名。
     */
    const TAB_CLASS = { tabs: 'yak-tabs', tab: 'yak-tab', label: 'yak-tabLabel' }
    const TAB_PILL_RADIUS = 'calc(var(--dsw-radius-sm, 8px) - 1px)'
    const TAB_CSS = `
.yak-tabs{position:relative;display:flex;flex-wrap:wrap;align-items:center;gap:2px;padding:2px;border-radius:var(--dsw-radius-sm,8px);background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent)}
.yak-tabs>*{position:relative;z-index:1}
.yak-tab{appearance:none;flex:1 1 0;min-width:max-content;margin:0;padding:3px 12px;border:0;border-radius:${TAB_PILL_RADIUS};background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:14px;font-weight:500;line-height:18px;text-align:center;white-space:nowrap;cursor:pointer;transition:background-color .12s,color .12s}
.yak-tab:hover:not(:disabled):not([data-active]),.yak-tab[data-active]{color:var(--dsw-alias-label-primary)}
.yak-tabs:not([data-pill])>.yak-tab[data-active],.yak-tabs[data-pill]::before{background:var(--dsw-alias-bg-overlay,var(--dsw-alias-bg-layer-3));box-shadow:0 1px 2px #14141314}
body[data-ds-dark-theme] .yak-tabs:not([data-pill])>.yak-tab[data-active],body[data-ds-dark-theme] .yak-tabs[data-pill]::before{box-shadow:none;background:#ffffff24}
.yak-tabs[data-pill]::before{content:"";position:absolute;top:0;left:0;width:var(--yak-pill-w,0px);height:var(--yak-pill-h,0px);transform:translate(var(--yak-pill-x,0px),var(--yak-pill-y,0px));border-radius:${TAB_PILL_RADIUS};pointer-events:none;transition:transform .24s cubic-bezier(.22,.61,.36,1),width .24s cubic-bezier(.22,.61,.36,1),height .24s cubic-bezier(.22,.61,.36,1)}
@media (forced-colors:active){.yak-tab[data-active]{outline:2px solid Highlight;outline-offset:-3px}}
.yak-tab:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.yak-tabLabel{position:relative}
.yak-tabLabel[data-marked]::after{content:"";position:absolute;top:50%;left:100%;width:6px;height:6px;margin:-3px 0 0 6px;border-radius:50%;background:currentColor}
@media (prefers-reduced-motion:reduce){.yak-tabs[data-pill]::before,.yak-tab{transition:none}}
/* 调用方下拉（画法对照 WeSelect / 会话模型选择器）：按钮触发器 + portal 菜单 */
.yak-selBtn{display:flex;align-items:center;gap:6px;flex:1 1 0;min-width:0;height:28px;box-sizing:border-box;padding:0 8px;font-family:inherit;font-size:12px;line-height:16px;text-align:left;color:var(--dsw-alias-label-primary,inherit);background:var(--dsw-alias-bg-layer-3,transparent);border:0.5px solid var(--dsw-alias-border-l3,rgba(128,128,128,.4));border-radius:var(--dsw-radius-md,8px);cursor:pointer}
.yak-selBtn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.12))}
.yak-selBtn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.yak-selBtn:disabled{cursor:default}
.yak-selLabel{flex:1 1 0;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.yak-selCaret{flex:none;transition:transform .12s}
.yak-selBtn[data-open] .yak-selCaret{transform:rotate(180deg)}
.yak-selMenu{position:fixed;z-index:70;box-sizing:border-box;display:flex;flex-direction:column;min-width:0;max-height:200px;overflow-y:auto;padding:4px;border-radius:var(--dsw-radius-md,8px);background-color:${MENU_FILL};background-image:${MENU_FILL_3};box-shadow:0 4px 16px #14141326;outline:none}
.yak-selItem{display:flex;align-items:center;gap:6px;box-sizing:border-box;min-height:26px;padding:3px 8px;border:0;border-radius:var(--dsw-radius-sm,6px);background:transparent;font-family:inherit;font-size:12px;line-height:16px;text-align:left;color:var(--dsw-alias-label-primary,inherit);cursor:pointer}
.yak-selItem:focus-visible{outline:none;background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.15))}
.yak-selItem[data-checked]{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);color:var(--dsw-alias-brand-primary)}
.yak-selCheck{flex:none;display:grid;place-items:center;width:12px}
@media (prefers-reduced-motion:reduce){.yak-selCaret{transition:none}}
@media (forced-colors:active){.yak-selMenu{outline:1px solid CanvasText}.yak-selItem[data-checked]{outline:1px solid Highlight}}
/* 轻提示气泡：深色底反色字，随主题反转；portal 到 body，fixed 定位（见 Tip） */
.yak-tip{position:fixed;z-index:60;max-width:320px;padding:4px 10px;border-radius:var(--dsw-radius-sm,8px);background:var(--dsw-alias-label-primary,#333);color:var(--dsw-alias-bg-layer-3,#fff);font-size:11px;line-height:1.45;text-align:left;box-shadow:0 2px 8px #14141333;overflow-wrap:anywhere}
.yak-tipArrow{position:absolute;background:inherit}
@media (forced-colors:active){.yak-tip{outline:1px solid CanvasText}}
/* 开关：input 视觉上隐掉（sr-only，仍可聚焦），轨道 + 圆点画开关；文字在右侧 12px 次要色 */
.yak-switch{display:inline-flex;align-items:center;gap:8px;font-size:12px;line-height:16px;color:var(--dsw-alias-label-secondary);cursor:pointer}
.yak-switchBox{position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.yak-switchTrack{position:relative;flex:none;width:32px;height:18px;border-radius:9px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 16%,transparent);transition:background-color .15s}
.yak-switchTrack::after{content:"";position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:#fff;box-shadow:0 1px 2px #14141333;transition:transform .15s}
.yak-switchBox:checked+.yak-switchTrack{background:var(--dsw-alias-brand-primary)}
.yak-switchBox:checked+.yak-switchTrack::after{transform:translateX(14px)}
.yak-switchBox:disabled+.yak-switchTrack{opacity:.45}
.yak-switchBox:focus-visible+.yak-switchTrack{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
body[data-ds-dark-theme] .yak-switchBox:checked+.yak-switchTrack{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 85%,#fff)}
@media (forced-colors:active){.yak-switchTrack{outline:1px solid ButtonText}.yak-switchTrack::after{background:ButtonText}}
@media (prefers-reduced-motion:reduce){.yak-switchTrack,.yak-switchTrack::after{transition:none}}
.yak-search{font-size:12px}
.yak-search::placeholder{color:var(--dsw-alias-label-caption,var(--dsw-alias-label-tertiary,inherit))}
.yak-search:focus{outline:none}
/* iOS 聚焦字号小于 16px 的输入框会自动放大整页（会话里的选择器同样处理） */
@media (pointer:coarse){.yak-search{font-size:16px}}
`

    /**
     * 把高亮块摆到当前页签上：按实际布局量（不按等宽推算——页签文案长短
     * 不一、窄容器换行时仍然对得上），写成分组元素上的 CSS 变量。分组元素
     * 还没有布局（面板尚未显示）时撤掉 data-pill，由当前页签自己着色，等
     * 有了布局再量。两个盒子都按视口像素读，再折回分组元素自己的 CSS 像素：
     * 面板带缩放动画打开时高亮块仍落在页签上。
     */
    const PILL_ATTR = 'data-pill'
    const PILL_PROPERTIES = ['--yak-pill-x', '--yak-pill-y', '--yak-pill-w', '--yak-pill-h']
    const placePill = group => {
      if (group === null) return
      const item = group.querySelector(':scope > [data-active]')
      const box = group.getBoundingClientRect()
      if (item === null || group.offsetWidth === 0 || box.width === 0) {
        group.removeAttribute(PILL_ATTR)
        for (const property of PILL_PROPERTIES) group.style.removeProperty(property)
        return
      }
      const scale = box.width / group.offsetWidth
      const itemBox = item.getBoundingClientRect()
      const values = [
        (itemBox.left - box.left) / scale - group.clientLeft,
        (itemBox.top - box.top) / scale - group.clientTop,
        itemBox.width / scale,
        itemBox.height / scale,
      ]
      values.forEach((value, index) => {
        group.style.setProperty(PILL_PROPERTIES[index], `${Math.round(value * 100) / 100}px`)
      })
      if (!group.hasAttribute(PILL_ATTR)) group.setAttribute(PILL_ATTR, '')
    }

    // ── Agent 预设节：路由表的纯函数 ──────────────────────────────────
    /** 表单快照里取出某一节；不是对象（缺席）时返回 undefined。 */
    const sectionOf = (value, key) => {
      const section = value?.[key]
      return section !== null && typeof section === 'object' ? section : undefined
    }
    /** 候选链非空时原样透传（本面板不编辑它，但不能在保存时丢掉）。 */
    const chainOf = (route: any) => (Array.isArray(route?.candidates) && route.candidates.length > 0
      ? route.candidates.map(entry => entry)
      : undefined)
    const withChain = (route, copy) => {
      const chain = chainOf(route)
      return chain === undefined ? copy : { ...copy, candidates: chain }
    }
    /** 跟随会话模型的两种写法：显式 inherit，或提供方与模型都为空。 */
    const follows = route => route.provider === INHERIT || (route.provider === '' && route.model === '')
    /** 指定模型却只填了一半的路由（有候选链时提供方 / 模型本就不生效）。 */
    const isIncomplete = route => chainOf(route) === undefined && !follows(route)
      && (route.provider === '') !== (route.model === '')
    /** 卡片上兜底的标识：预设 id，其次专线工具名。 */
    const labelOf = (route, i) => route.preset || route.tool || `#${i + 1}`
    const cloneRoute = route => withChain(route, {
      tool: route?.tool ?? '',
      preset: route?.preset ?? '',
      provider: route?.provider ?? '',
      model: route?.model ?? '',
      enabled: route?.enabled !== false,
    })
    const clonePresets = section => ({
      fallback: withChain(section?.fallback, {
        provider: section?.fallback?.provider ?? '',
        model: section?.fallback?.model ?? '',
      }),
      routes: Array.isArray(section?.routes) ? section.routes.map(cloneRoute) : [],
    })
    /** 两条路由是不是同一条：按专线工具名，其次按预设 id。都没有就不算——重放修改时宁可
     *  落空，也不落到别的行上（路由表可能在别处被重排、删行）。 */
    const isSameRoute = (a: any, b: any) => ((a.tool ?? '') !== '' && a.tool === b.tool)
      || ((a.preset ?? '') !== '' && a.preset === b.preset)
    const sameChain = (a, b) => JSON.stringify(a?.candidates ?? []) === JSON.stringify(b?.candidates ?? [])
    const sameRoute = (a, b) => (follows(a) && follows(b))
      || (a.provider === b.provider && a.model === b.model)
    const routesEqual = (a, b) =>
      a.length === b.length && a.every((route, i) => {
        const other = b[i]
        return route.tool === other.tool && route.preset === other.preset
          && sameRoute(route, other) && route.enabled === other.enabled && sameChain(route, other)
      })
    const presetsEqual = (a, b) => (a === null || b === null ? a === b
      : sameRoute(a.fallback, b.fallback) && sameChain(a.fallback, b.fallback) && routesEqual(a.routes, b.routes))

    // ── 技能节：纯函数 ─────────────────────────────────────────────────
    /** 与配置缺省同一个含义：三项全开。 */
    /** 技能一行配置：缺省（未写入配置）时三项全开。 */
    interface SkillLine { name: string; enabled: boolean; modelInvocable: boolean; userInvocable: boolean }
    const DEFAULT_SKILL: SkillLine = { name: '', enabled: true, modelInvocable: true, userInvocable: true }
    const isDefaultSkill = line => line.enabled !== false && line.modelInvocable !== false && line.userInvocable !== false
    /** 草稿与比较都只看与默认值不同的行：显式写成默认值的行等于没写，
     *  所以保存时不会把"全是默认值"的行写进配置。 */
    const cloneSkills = section => ({
      items: (Array.isArray(section?.items) ? section.items : [])
        .filter(item => typeof item?.name === 'string' && item.name !== '')
        .map(item => ({
          name: item.name,
          enabled: item.enabled !== false,
          modelInvocable: item.modelInvocable !== false,
          userInvocable: item.userInvocable !== false,
        }))
        .filter(line => !isDefaultSkill(line)),
    })
    const skillMap = (items: SkillLine[]): Map<string, SkillLine> => new Map(items.map(line => [line.name, line]))
    const skillsEqual = (a, b) => {
      if (a === null || b === null) return a === b
      const left = skillMap(a.items)
      const right = skillMap(b.items)
      return left.size === right.size && [...left].every(([name, line]) => {
        const other = right.get(name)
        return other !== undefined && other.enabled === line.enabled
          && other.modelInvocable === line.modelInvocable && other.userInvocable === line.userInvocable
      })
    }
    /** 改一个技能的设置：改回默认值就从草稿里去掉这一行。 */
    const withSkillLine = (items: SkillLine[], name: string, change: (line: SkillLine) => SkillLine) => {
      // name 放最后：change 可能基于无名默认行（DEFAULT_SKILL.name = ''），不能让它盖掉真名
      const next = { ...change(items.find(line => line.name === name) ?? DEFAULT_SKILL), name }
      const rest = items.filter(line => line.name !== name)
      return isDefaultSkill(next) ? rest : [...rest, next]
    }
    const cloneOf = key => (key === 'presets' ? clonePresets : cloneSkills)
    const equalOf = key => (key === 'presets' ? presetsEqual : skillsEqual)

    const h = React.createElement
    const statusLine = (text: any, style?: any, role?: string) => h('p', { style: style ?? css.status, role }, text)

    /**
     * 轻提示（参考 we-portal 的 WeTip）：悬停 / 聚焦触发器弹出深色小气泡，移开 /
     * 失焦 / Escape 即关。content 为空（null / undefined / ''）时直接透传 children，
     * 不挂事件不注入 aria——供条件提示。定位：气泡 portal 到 body 且 position:fixed
     * （不被容器的 overflow 裁剪），按触发器 rect 实测落位，滚动 / 缩放跟随重算；
     * placement 'auto' 上方优先（同原生 title 直觉），显式方向空间不足翻对侧；交叉轴
     * 居中后夹回视口。无障碍：气泡 role=tooltip，打开时经 aria-describedby 注入触发器。
     * 与 WeTip 的差别：纯内联样式 + 面板 style 元素（本插件的画法），悬停 200ms 延迟，
     * onlyWhenTruncated 按行数或宽度实测截断才弹（数据标记 data-yak-overflow 的元素，
     * 兜底首个子元素）。
     */
    type TipPlacement = 'auto' | 'top' | 'bottom' | 'left' | 'right'
    interface TipProps {
      /** 提示内容（一句话；undefined / null / '' 直接透传 children，供条件提示）。 */
      content: React.ReactNode | undefined | null
      /** 落位：auto 四向择优（上优先），显式方向空间不足翻对侧。 */
      placement?: TipPlacement
      /** 气泡与触发器的主轴间距（px）。 */
      offset?: number
      /** 包裹元素：默认 span（inline-flex），块级内容传 'div'。 */
      as?: 'span' | 'div'
      /** 实测内容被截断（超行 / 超宽）才弹，供省略号场景。 */
      onlyWhenTruncated?: boolean
      children?: React.ReactNode
    }
    function Tip({ content, placement = 'auto', offset = 6, as = 'span', onlyWhenTruncated = false, children }: TipProps) {
      const hasContent = content !== undefined && content !== null && content !== ''
      const tipId = `yushe-agent-kit-tip-${useId().replaceAll(':', '')}`
      const [open, setOpen] = useState(false)
      const [pos, setPos] = useState(null)
      const wrapRef = useRef<HTMLElement | null>(null)
      const layerRef = useRef<HTMLDivElement | null>(null)
      const timer = useRef(undefined)
      useEffect(() => () => window.clearTimeout(timer.current), [])
      const spaceOf = (side, rect, vw, vh) => side === 'top' ? rect.top : side === 'bottom' ? vh - rect.bottom : side === 'left' ? rect.left : vw - rect.right
      const opposite = side => side === 'top' ? 'bottom' : side === 'bottom' ? 'top' : side === 'left' ? 'right' : 'left'
      const place = () => {
        const wrap = wrapRef.current
        const layer = layerRef.current
        if (wrap === null || layer === null) return
        const trigger = wrap.firstElementChild instanceof Element ? wrap.firstElementChild : wrap
        const rect = trigger.getBoundingClientRect()
        const w = layer.offsetWidth
        const height = layer.offsetHeight
        const vw = window.innerWidth
        const vh = window.innerHeight
        const need = side => (side === 'top' || side === 'bottom' ? height : w) + offset
        let side
        if (placement === 'auto') {
          side = spaceOf('top', rect, vw, vh) >= need('top') ? 'top'
            : spaceOf('bottom', rect, vw, vh) >= need('bottom') ? 'bottom'
            : spaceOf('right', rect, vw, vh) >= spaceOf('left', rect, vw, vh) ? 'right' : 'left'
        } else {
          side = placement
          if (spaceOf(side, rect, vw, vh) < need(side) && spaceOf(opposite(side), rect, vw, vh) > spaceOf(side, rect, vw, vh)) side = opposite(side)
        }
        const clamp = (value, max) => Math.min(Math.max(value, 6), Math.max(6, max))
        const left = side === 'top' || side === 'bottom'
          ? clamp(rect.left + rect.width / 2 - w / 2, vw - w - 6)
          : side === 'left' ? rect.left - w - offset : rect.right + offset
        const top = side === 'left' || side === 'right'
          ? clamp(rect.top + rect.height / 2 - height / 2, vh - height - 6)
          : side === 'top' ? rect.top - height - offset : rect.bottom + offset
        setPos(prev => (prev !== null && prev.left === left && prev.top === top && prev.side === side ? prev : { left, top, side }))
      }
      useLayoutEffect(() => { if (open) place() })
      useEffect(() => {
        if (!open) return undefined
        const follow = () => place()
        window.addEventListener('scroll', follow, { capture: true, passive: true })
        window.addEventListener('resize', follow)
        const onKey = event => { if (event.key === 'Escape') setOpen(false) }
        window.addEventListener('keydown', onKey)
        return () => {
          window.removeEventListener('scroll', follow, { capture: true })
          window.removeEventListener('resize', follow)
          window.removeEventListener('keydown', onKey)
        }
      }, [open])
      const show = () => {
        if (onlyWhenTruncated) {
          const wrap = wrapRef.current
          const target = wrap === null ? null : wrap.querySelector('[data-yak-overflow]')
            ?? (wrap.firstElementChild instanceof Element ? wrap.firstElementChild : null)
          if (target === null || (target.scrollHeight <= target.clientHeight && target.scrollWidth <= target.clientWidth)) return
        }
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => setOpen(true), 200)
      }
      const hide = () => { window.clearTimeout(timer.current); setOpen(false) }
      const wrapProps = hasContent
        ? { onMouseEnter: show, onMouseLeave: hide, onFocusCapture: show, onBlurCapture: hide }
        : {}
      return h(React.Fragment, null,
        h(as, { ref: wrapRef, style: as === 'span' ? { display: 'inline-flex', minWidth: 0 } : { minWidth: 0 }, ...wrapProps },
          React.isValidElement(children) && hasContent
            ? React.cloneElement(children as React.ReactElement<{ 'aria-describedby'?: string }>, { 'aria-describedby': open ? tipId : undefined })
            : children),
        open && hasContent ? createPortal(
          h('div', { id: tipId, role: 'tooltip', ref: layerRef, className: 'yak-tip',
            style: pos === null ? { visibility: 'hidden' } : { left: pos.left, top: pos.top }, onMouseEnter: hide },
            pos === null ? null : h('span', {
              'aria-hidden': true, className: 'yak-tipArrow',
              style: {
                clipPath: pos.side === 'top' ? 'polygon(50% 100%, 0 0, 100% 0)'
                  : pos.side === 'bottom' ? 'polygon(50% 0, 0 100%, 100% 100%)'
                    : pos.side === 'left' ? 'polygon(100% 50%, 0 0, 0 100%)' : 'polygon(0 50%, 100% 0, 100% 100%)',
                ...(pos.side === 'top' ? { bottom: -4, left: '50%', marginLeft: -8, width: 16, height: 4 }
                  : pos.side === 'bottom' ? { top: -4, left: '50%', marginLeft: -8, width: 16, height: 4 }
                    : pos.side === 'left' ? { right: -4, top: '50%', marginTop: -8, width: 4, height: 16 }
                      : { left: -4, top: '50%', marginTop: -8, width: 4, height: 16 }),
              },
            }),
            content),
          document.body) : null,
      )
    }

    // ── 自动保存：改一下存一下，没有保存按钮 ─────────────────────────────
    /**
     * 每一节的保存状态，各入口共用（只挂载当前页签的编辑器：切走时在途的保存要
     * 有人收尾；别的入口同时开着，看到的也得是同一份）。
     *
     * - `patches`：排队中的修改，每个是"这一节的值 → 新值"的函数。界面显示的是
     *   它们依次作用在服务端当前值上的结果（乐观值）。服务端值在别处变了，乐观值
     *   自动按新值重算——修改按字段落在最新值上，不会整节覆盖别处的改动。
     * - 保存成功：撤掉这一次提交的那几个修改（提交之后又排进来的留着接着存）。
     * - 被拒（版本过期等）：宿主已重读，同样的修改落到新值上重试一次；再不行才算
     *   失败。
     * - `blocked`：改出来的值不合法（路由没填全）：先不存，等合法了再存。
     * - `failed`：修改撤回（界面回到服务端当前值），状态行说明原因并给「重试」。
     */
    const sectionState = (): SectionState & Record<string, any> => ({ patches: [], source: null, status: 'idle', error: null, failed: null, running: false, timer: 0 })
    const autosave = { presets: sectionState(), skills: sectionState() }
    /** 手打字后停手多久再存（毫秒）。 */
    const TYPING_PAUSE = 300
    let autosaveVersion = 0
    const autosaveListeners = new Set<() => void>()
    const notifyAutosave = () => {
      autosaveVersion += 1
      for (const listener of [...autosaveListeners]) listener()
    }
    const useAutosaveVersion = () => useSyncExternalStore(
      listener => { autosaveListeners.add(listener); return () => { autosaveListeners.delete(listener) } },
      () => autosaveVersion,
      () => autosaveVersion,
    )
    /** 页签上的圆点：那一节有没存进去的东西（没填全 / 有一笔没保存上），没挂载的页签同样算数。 */
    const needsAttention = key => {
      const state = autosave[key]
      return state !== undefined && (state.status === 'blocked' || state.status === 'failed' || state.failed !== null)
    }

    const fail = (key, error) => {
      const state = autosave[key]
      // 这一次没存成的修改全部撤回：界面回到服务端当前值。它们记在 `failed` 里等「重试」
      // 或「放弃」——期间再改别处不清掉（那笔修改还得有人收尾），同一处再改也只是多排一笔
      state.failed = { patches: [...(state.failed?.patches ?? []), ...state.patches.splice(0)], source: state.source }
      state.error = error
      state.status = 'failed'
      notifyAutosave()
    }

    /**
     * 把排队的修改存进去，单飞（同一节同时只有一轮在跑）。
     * @param source `{ server(), equal, valid, save }`：页面为这一节提供的通道——
     *   服务端当前值、相等判定、合法性与写法。
     */
    const flush = key => {
      const state = autosave[key]
      if (state.running) return
      state.running = true
      void (async () => {
        try {
          let retried = false
          while (state.patches.length > 0) {
            const { source } = state
            const server = source === null ? null : source.server()
            if (server === null) {
              fail(key, { kind: 'unavailable' })
              break
            }
            const desired = state.patches.reduce((value, change) => change(value), server)
            if (source.equal(desired, server)) {
              // 改回去了（开关拨了两下）：没有要存的。若是被拒后重读才发现值已经一样
              // （别处存了同样的内容），对用户来说结果就是"已保存"
              state.patches.splice(0)
              state.status = retried ? 'saved' : 'idle'
              notifyAutosave()
              break
            }
            if (!source.valid(desired)) {
              state.status = 'blocked'
              notifyAutosave()
              break
            }
            const count = state.patches.length
            state.status = 'saving'
            notifyAutosave()
            let outcome
            try {
              outcome = await source.save(desired) ? true : false
            } catch (error) {
              outcome = { kind: 'error', message: error instanceof Error ? error.message : String(error) }
            }
            if (outcome === true) {
              state.patches.splice(0, count)
              state.status = 'saved'
              notifyAutosave()
            } else if (outcome === false && !retried) {
              // 被拒：宿主已重读（表单快照换了一版），同样的修改落到新值上再来一次
              retried = true
            } else {
              fail(key, outcome === false ? { kind: 'rejected' } : outcome)
              break
            }
          }
        } finally {
          state.running = false
        }
      })()
    }

    /**
     * 改一下：排进队列，界面马上显示改后的值。
     * @param quiet 手打字：停手 `TYPING_PAUSE` 再存（每个合法的中间串都去存一遍没有意义），
     *   失焦时由 `settle` 立刻存。
     */
    const edit = (key, source, change, quiet = false) => {
      const state = autosave[key]
      state.source = source
      state.patches.push(change)
      state.error = null
      clearTimeout(state.timer)
      if (quiet) {
        state.timer = setTimeout(() => { state.timer = 0; flush(key) }, TYPING_PAUSE)
        notifyAutosave()
        return
      }
      state.timer = 0
      state.status = 'saving'
      notifyAutosave()
      flush(key)
    }

    /** 输入框失焦：还在等停手的修改现在就存。 */
    const settle = key => {
      const state = autosave[key]
      if (state.timer !== 0) {
        clearTimeout(state.timer)
        state.timer = 0
      }
      if (state.patches.length > 0 && !state.running && state.status !== 'saving') {
        state.status = 'saving'
        notifyAutosave()
      }
      flush(key)
    }

    /** 「重试」：把没存成的修改按到服务端最新值上再存一遍。 */
    const retry = key => {
      const state = autosave[key]
      if (state.failed === null || state.failed.patches.length === 0) return
      state.source = state.failed.source
      state.patches.push(...state.failed.patches)
      state.failed = null
      state.error = null
      state.status = 'saving'
      notifyAutosave()
      flush(key)
    }

    /** 「放弃这次修改」：那一笔没保存上的修改不要了。 */
    const giveUp = key => {
      const state = autosave[key]
      state.failed = null
      if (state.status === 'failed') state.status = 'idle'
      notifyAutosave()
    }

    /**
     * 状态行（代替保存栏）：编辑器顶上一块稳定的状态区——没要说的就写「改动自动保存」；
     * 保存中 / 已保存 / 没填全各是一句。没保存上的那一笔单独一行，带着「重试」「放弃」
     * 一直留着，直到用户拿主意（期间再改别处，这一行不让位）。只读另起一行说明。
     */
    /** 宿主 locale 服务的取词函数（组件经 props 传下来，不各自注入）。 */
    type T = (key: string, vars?: Record<string, string | number>) => string
    /** 自动保存的一节状态（见 `autosave`；编辑器只读不写，改动走 `edit`）。 */
    interface SectionState {
      status: string
      failed: any
    }
    interface StatusLineProps { t: T; name: string; state: SectionState; writable: boolean | undefined; blockedLine: string; savedText: string }
    interface BasicEditorProps { t: T }
    interface RouteFieldsProps { value: any; name: string; onChange: (value: any, quiet?: boolean) => void; onSettle: () => void; disabled: boolean; chained: boolean; t: T }
    interface ComboboxProps { value: any; options: any[]; onPick: (value: any) => void; disabled: boolean; name: string; note: string | null; t: T }
    interface ModelPickerProps { value: any; name: string; onChange: (value: any, quiet?: boolean) => void; onSettle: () => void; disabled: boolean; chained: boolean; t: T }
    interface FilterBarProps { value: string; onChange: (value: string) => void; placeholder: string; countKey: string; total: number; shown: number; t: T }
    /** 一节配置的服务端值 + 自动保存的读写入口（`save` 不带显式版本号，见 autosave）。 */
    interface EditorSource { server: () => any; equal: (a: any, b: any) => boolean; valid: (value: any) => boolean; save: (value: any) => Promise<boolean> }
    interface PresetsEditorProps { section: any; loading: boolean; writable: boolean | undefined; source: EditorSource; filter: string; onFilterChange: (value: string) => void; t: T }
    interface SkillsEditorProps { section: any; stale: boolean; loading: boolean; writable: boolean | undefined; source: EditorSource; filter: string; onFilterChange: (value: string) => void; t: T }
    interface ConfigPageProps { t: T; form: any; heading: 'h2' | 'h4'; title: string | null; desc: string | null; panels: string[]; memory?: string }
    interface BundlePanelProps { view: string; form: any; t: T }
    interface RowPanelProps { row: { summary: string; panels: string[] }; view: string; form: any; t: T }
    interface SettingsSectionProps { form: any; t: T }
    function StatusLine({ t, name, state, writable, blockedLine, savedText }: StatusLineProps) {
      const line = state.status === 'saving' ? t('saving')
        : state.status === 'saved' ? savedText
          : state.status === 'blocked' ? blockedLine
            : state.status === 'failed' ? '' : t('autoSaveNote')
      const note = line === '' ? null : h('p', {
        role: state.status === 'blocked' ? 'alert' : 'status',
        style: state.status === 'blocked' ? css.error : state.status === 'idle' ? css.hint : css.status,
      }, line)
      const failed = state.failed === null ? null : h('p', { role: 'alert', style: { ...css.error, flexBasis: '100%' } }, t('saveRejected'),
        h('button', { type: 'button', style: css.linkBtn, onClick: () => retry(name) }, t('retry')),
        h('button', { type: 'button', style: css.linkBtn, onClick: () => giveUp(name) }, t('dropChange')))
      return h('div', { style: css.actions },
        writable === false ? statusLine(t('readonly'), css.status, 'status') : null,
        note,
        failed,
      )
    }

    /** 「基础配置」：占位页——套件本身的基础设置将来放这里，现在还没有这类设置项。 */
    function BasicEditor({ t }: BasicEditorProps) {
      return h('div', { style: css.tabBody }, h('p', { style: css.hint }, t('basicPlaceholder')))
    }

    /**
     * 一个"读一次、可刷新"的宿主数据源（模型目录、预设名册、技能清单共用）：按宿主
     * 代际读取，源数据变化时刷新（有人在看才重读，否则等下次挂载）。来源
     * 不在场时保持 idle，由使用方决定退化形态。
     *
     * `attach({ read, project })`：`read` 发请求，`project` 把应答值投影成
     * 状态里除 status / error 之外的字段。
     */
    const remoteStore = (initial) => {
      const blank = () => ({ status: 'idle', ...initial, error: '' })
      const store = {
        state: blank(),
        listeners: new Set<() => void>(),
        source: null,
        inflight: null,
        generation: 0,
        getSnapshot() { return store.state },
        subscribe(listener) {
          store.listeners.add(listener)
          return () => { store.listeners.delete(listener) }
        },
        set(state) {
          store.state = state
          for (const listener of [...store.listeners]) listener()
        },
        attach(source) {
          if (store.source === null) store.source = source
        },
        detach() {
          store.generation += 1
          store.source = null
          store.inflight = null
          store.set(blank())
        },
        /** 读一次；`force` 用于刷新（读的过程中保留上一份数据可用）。 */
        async load(force = false) {
          if (store.source === null || (!force && store.state.status === 'ready')) return undefined
          if (store.inflight !== null) return store.inflight
          const generation = store.generation
          const source = store.source
          store.set({ ...store.state, status: 'loading', error: '' })
          store.inflight = (async () => {
            try {
              const response = await source.read()
              if (generation !== store.generation) return
              if (response.ok) store.set({ status: 'ready', ...source.project(response.value), error: '' })
              else store.set({ ...store.state, status: 'error', error: `${response.error?.code ?? ''} ${response.error?.message ?? ''}`.trim() })
            } catch (error) {
              if (generation !== store.generation) return
              store.set({ ...store.state, status: 'error', error: error instanceof Error ? error.message : String(error) })
            } finally {
              if (generation === store.generation) store.inflight = null
            }
          })()
          return store.inflight
        },
        /** 源数据变了：有人在看就重读，否则标记过期，下次挂载再读。 */
        refresh() {
          if (store.listeners.size > 0) return store.load(true)
          store.set({ ...store.state, status: 'idle' })
        },
        /** 换了宿主代际（重连）：数据作废后重读。 */
        reset() {
          store.generation += 1
          store.inflight = null
          store.set(blank())
          if (store.listeners.size > 0) return store.load(true)
        },
      }
      return store
    }
    /** 宿主模型目录：与对话里的模型选择器同源（`remote.session.modelCatalog()`）。 */
    const catalog = remoteStore({ groups: [], failures: [] })
    /** 预设名册：每个已注册预设的名称、简介与注册诊断（`remote.agentPresets.list()`）。 */
    const roster = remoteStore({ rows: [] })
    /** 技能清单：套件自带的技能（宿主半自建的只读 route）。 */
    const skillCatalog = remoteStore({ skills: [] })
    const useStore = store => useSyncExternalStore(
      listener => store.subscribe(listener),
      () => store.getSnapshot(),
      () => store.getSnapshot(),
    )

    /**
     * 表单快照 → 各节的服务端当前值。loading 只表示通道尚未应答；其余拿不到
     * 值的情形（行未激活、schema 不接受、通道缺席）都按"不可用"呈现。
     * skillsStale：通道已就绪却没有 skills 节——宿主半还是旧结构（浏览器半
     * 刷新即生效，宿主半要重启）。
     */
    const fromSnapshot = snapshot => {
      const value = snapshot?.status === 'ready' ? snapshot.value : undefined
      const skills = sectionOf(value, 'skills')
      return {
        loading: snapshot?.status === 'loading',
        writable: snapshot?.writable !== false,
        presets: sectionOf(value, 'presets'),
        skills,
        skillsStale: value !== undefined && skills === undefined,
      }
    }

    /**
     * 订阅 configForms 活表单。表单的 getSnapshot / subscribe 是原型方法，
     * 而 React 以裸函数形式调用它们（不绑定 this）：必须包一层闭包，否则
     * 渲染即抛错、座位被宿主降席成空白（导航项还在、内容为空）。
     */
    const useForm = form => useSyncExternalStore(
      listener => form.subscribe(listener),
      () => form.getSnapshot(),
      () => form.getSnapshot(),
    )

    /**
     * 一条路由的编辑控件：勾「跟随会话模型」，或填写 provider / model。
     * 宿主把空的 provider 与 inherit 解析为同一件事，所以「跟随 / 指定」是
     * 本地的二选一状态：初值按配置判定，切换由用户掌握，不会因为把输入
     * 清空又跳回「跟随」。
     */
    function RouteFields({ value, name, onChange, onSettle, disabled, chained, t }: RouteFieldsProps) {
      const [local, setLocal] = useState(() => ({ mode: follows(value) ? 'follow' : 'custom', provider: value.provider, model: value.model }))
      // 配置变了（保存回写或别处修改）就按新值重判；本地编辑期间保持所选模式
      const mode = chained ? 'custom'
        : local.provider === value.provider && local.model === value.model ? local.mode
          : (follows(value) ? 'follow' : 'custom')
      // 手填一次只改一个字段（另一个字段保持宿主当前的值，重放时不连带覆盖）；打字算"停手再存"
      const edit = (next: any, nextMode: any, quiet = false) => {
        setLocal({ mode: nextMode, provider: next.provider ?? value.provider, model: next.model ?? value.model })
        onChange(next, quiet)
      }
      // 有候选链时提供方 / 模型不生效：只展示，锁定
      const off = disabled || chained
      const field = (key: string, prop: string) => h('label', { style: css.row },
        h('span', { style: css.label }, t(key)),
        // 注：这里 props 的推断与 ts 的 createElement 重载合不来（孤立的检查器怪癖，
        // 同样代码在独立文件里可通过），cast 掉以过检查；运行时无差别
        h('input', {
          type: 'text', style: off ? { ...css.input, ...DIM } : css.input,
          value: value[prop], disabled: off, spellCheck: false, 'aria-label': `${name} ${t(key)}`,
          onChange: e => edit({ [prop]: e.target.value }, mode, true), onBlur: onSettle,
        } as any),
      )
      return h('div', { style: css.fields },
        h('label', { style: css.row },
          h('input', {
            type: 'checkbox', checked: mode === 'follow', disabled: off, title: t('inheritHint'),
            onChange: e => (e.target.checked
              ? edit({ provider: INHERIT, model: '' }, 'follow')
              : edit({ provider: '', model: '' }, 'custom')),
          }),
          t('inherit')),
        mode === 'follow' ? null : h('span', { style: css.routeFields },
          field('provider', 'provider'),
          field('model', 'model'),
          // 两个都空着的提示横跨整行
          !disabled && !chained && follows(value) && statusLine(t('emptyRoute'), { ...css.hint, gridColumn: '1 / -1' }),
        ),
      )
    }

    let listSeq = 0

    /** 触屏判定：主输入是触摸 / 无悬停，或这次会话里碰过屏幕。监听在 apply
     * 里装好（见 armTouch），第一次点按之前就在了。 */
    const TOUCH_QUERY = '(hover: none), (pointer: coarse)'
    let touched = false
    const touchUI = () => touched || window.matchMedia?.(TOUCH_QUERY)?.matches === true
    const armTouch = () => {
      const mark = () => { touched = true }
      window.addEventListener('touchstart', mark, { capture: true, passive: true })
      return () => {
        window.removeEventListener('touchstart', mark, { capture: true })
        touched = false
      }
    }
    /** 下一帧执行（没有 requestAnimationFrame 的环境退回定时器）。 */
    const nextFrame = callback => (typeof requestAnimationFrame === 'function'
      ? requestAnimationFrame(callback)
      : setTimeout(callback, 16))
    const cancelFrame = frame => {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame)
      else clearTimeout(frame)
    }

    /** 浮层像样的高度：下面放不下这么多、上面更宽敞时向上展开。 */
    const POPUP_ROOM = 400
    /** 浮层里列表之外的高度：搜索行、间距、内边距；定高度时另留 8px 余量。 */
    const POPUP_CHROME = 48
    /** 选项右侧的对勾、搜索框里的清除，与会话里的模型选择器同一形制（内联 SVG，只用 currentColor）。 */
    const CHECK_ICON = h('svg', { viewBox: '0 0 16 16', width: 12, height: 12, fill: 'none', 'aria-hidden': 'true' },
      h('path', { d: 'M3 8.5l3.2 3.2L13 5', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    const CLOSE_ICON = h('svg', { viewBox: '0 0 16 16', width: 12, height: 12, fill: 'none', 'aria-hidden': 'true' },
      h('path', { d: 'M4 4l8 8M12 4l-8 8', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }))

    /**
     * 触发按钮此刻在版面里的位置，换算成浮层的落点（版面视口坐标，与
     * position: fixed 同一套）。移动端软键盘弹出后只有 visualViewport 那一块
     * 看得见，可视区按它算；被滚动容器 / 裁切容器挡住的部分不算。
     *
     * 下方放不下就向上展开。按钮被滚出可视区时浮层也不收起（只有选中、点
     * 到别处才收起），而是整块夹回可视区内，仍然可以操作。
     *
     * @returns `{ left, width, top, list }`：浮层的左边、宽度、顶边，以及
     *   列表的最大高度。
     */
    const measureAnchor = box => {
      const vv = window.visualViewport
      // WebKit 的 client 坐标以可视视口原点计，而 position: fixed 以版面原点计
      // （宿主菜单同样折算）：把量到的矩形统一挪到版面原点
      const webkit = typeof window.CSS !== 'undefined' && typeof window.CSS.supports === 'function'
        && window.CSS.supports('-webkit-backdrop-filter', 'none')
      const shift = webkit && vv !== undefined ? { x: vv.offsetLeft, y: vv.offsetTop } : { x: 0, y: 0 }
      const toLayout = bounds => (shift.x === 0 && shift.y === 0 ? bounds
        : { ...bounds, top: bounds.top + shift.y, bottom: bounds.bottom + shift.y, left: bounds.left + shift.x, right: bounds.right + shift.x })
      const rect = toLayout(box.getBoundingClientRect())
      const clip = vv === undefined
        ? { top: 0, bottom: window.innerHeight, left: 0, right: window.innerWidth }
        : { top: vv.offsetTop, bottom: vv.offsetTop + vv.height, left: vv.offsetLeft, right: vv.offsetLeft + vv.width }
      for (let node = box.parentElement; node !== null && node !== document.body; node = node.parentElement) {
        const style = getComputedStyle(node)
        if (!/(auto|scroll|hidden|clip)/.test(`${style.overflowY} ${style.overflowX}`)) continue
        const bounds = toLayout(node.getBoundingClientRect())
        clip.top = Math.max(clip.top, bounds.top)
        clip.bottom = Math.min(clip.bottom, bounds.bottom)
        clip.left = Math.max(clip.left, bounds.left)
        clip.right = Math.min(clip.right, bounds.right)
      }
      const below = clip.bottom - rect.bottom
      const above = rect.top - clip.top
      const up = below < POPUP_ROOM && above > below
      // 列表最长到那一侧看得见的高度；再按可视区总高封顶（按钮被键盘盖住时
      // 浮层整块被夹进可视区，不能比可视区还高）
      const list = Math.max(72, Math.min(
        320,
        Math.floor((up ? above : below) - POPUP_CHROME - 8),
        Math.floor(clip.bottom - clip.top - 8 - POPUP_CHROME),
      ))
      const height = POPUP_CHROME + list
      const clamp = (value, low, high) => Math.min(Math.max(value, low), Math.max(high, low))
      return {
        left: clamp(rect.left, clip.left + 4, clip.right - 4 - rect.width),
        width: rect.width,
        top: clamp(up ? rect.top - 4 - height : rect.bottom + 4, clip.top + 4, clip.bottom - 4 - height),
        list,
      }
    }

    /** 选择框里「跟随会话模型」这一项的值。目录项的值是不透明序号：选中后
     * 只按序号查回 provider / model，绝不从值里解析（model id 里可能有任何字符）。 */
    const INHERIT_KEY = 'inherit'

    /**
     * 带搜索的下拉选择（原生元素）：触发按钮始终是同一个元素，宽度不随展开
     * 变化；点开后浮层里顶上是搜索框、下面是候选列表，输入即时过滤，方向键
     * 在候选间移动，Enter 选中。浮层整体用 portal 挂到 body（设置面板的内容
     * 列自带滚动并裁切溢出），宽度严格等于触发按钮，下方空间不够时向上展开。
     *
     * 只在用户明确离开时收起：选中一项、点到浮层与按钮之外（按下或触摸）、
     * Escape、Tab。其余一律不收起——失焦、页面滚动、窗口缩放都不算。移动端
     * 软键盘一弹出就会失焦、滚动、缩放一齐来，任何一条都能让浮层"一打开就
     * 关掉"。这些时候浮层只是跟着触发按钮重新定位（按 visualViewport 算
     * 可视区）。触屏上展开后也不自动聚焦搜索框——一聚焦软键盘就弹出来，
     * 占掉半屏；焦点落在浮层本身，要筛选再点搜索框。
     *
     * 浮层挂在面板 DOM 之外，而设置面板的焦点循环只认自己 DOM 里的焦点：在
     * 搜索框里按 Tab 时先把焦点同步还给触发按钮（不拦截默认行为），浏览器
     * 接着从按钮的位置走向下一个控件。Escape 就地处理，不冒泡给面板（面板
     * 只在事件没被处理时才关闭）。
     *
     * 候选按提供方（账号）分组：小标题吸顶，下面每个模型一行，选中的那一行
     * 右侧一个对勾——与会话里的模型选择器同一套排布。`group` 相同的相邻项
     * 归为一组，没有 `group` 的项（「跟随会话模型」等）自成一行。`label` 是
     * 选择框上的文字，缺省同 `title`。
     *
     * @param options [{ key, title, group?, label?, search, route }]：`search`
     *   是已转小写的匹配串；`route` 为 null 的项只是占位（当前值不在目录
     *   中），不可选。
     * @param note 候选之外的一行说明（目录读取中 / 为空）；无匹配时显示
     *   `noMatch`。
     */
    function Combobox({ value, options, onPick, disabled, name, note, t }: ComboboxProps) {
      const [open, setOpen] = useState(false)
      const [query, setQuery] = useState('')
      const [active, setActive] = useState(-1)
      const [anchor, setAnchor] = useState(null)
      const [touch, setTouch] = useState(false)
      const boxRef = useRef(null)
      const triggerRef = useRef(null)
      const popoverRef = useRef(null)
      const searchRef = useRef(null)
      const [ids] = useState(() => ({
        popup: `yushe-agent-kit-picker-${++listSeq}`,
        list: `yushe-agent-kit-list-${++listSeq}`,
      }))
      const selected = options.find(option => option.key === value)
      const needle = query.trim().toLowerCase()
      const shown = needle === '' ? options : options.filter(option => option.search.includes(needle))

      const close = refocus => {
        setOpen(false)
        setQuery('')
        setActive(-1)
        // 收起后的下一拍把焦点还给触发按钮（只用标准全局）；不因聚焦而滚动
        if (refocus) setTimeout(() => triggerRef.current?.focus({ preventScroll: true }), 0)
      }
      const openMenu = event => {
        if (disabled) return
        setTouch(touchUI() || event?.nativeEvent?.pointerType === 'touch')
        const box = boxRef.current
        setAnchor(box === null ? null : measureAnchor(box))
        setQuery('')
        setActive(-1)
        setOpen(true)
      }
      const choose = option => {
        close(true)
        if (option.key !== value && option.route !== null) onPick(option.route)
      }

      // 点到浮层与按钮之外：按下或触摸开始即收起
      useEffect(() => {
        if (!open) return
        const outside = target => !boxRef.current?.contains(target) && !popoverRef.current?.contains(target)
        const onDown = event => { if (outside(event.target)) close(false) }
        document.addEventListener('mousedown', onDown)
        document.addEventListener('touchstart', onDown, { capture: true, passive: true })
        return () => {
          document.removeEventListener('mousedown', onDown)
          document.removeEventListener('touchstart', onDown, { capture: true })
        }
      }, [open])

      // 浮层跟着触发按钮走：页面滚动、窗口缩放、移动端软键盘弹出与收起
      // （visualViewport 变化）都只是重新定位，从不因此收起。列表自己滚动不算。
      useEffect(() => {
        if (!open) return
        let frame: number = 0
        const relocate = () => {
          frame = 0
          const box = boxRef.current
          if (box === null) return
          const next = measureAnchor(box)
          // 落点没变就不重渲染
          setAnchor(previous => (previous !== null && previous.left === next.left && previous.top === next.top
            && previous.width === next.width && previous.list === next.list ? previous : next))
        }
        const schedule = (event?: any) => {
          if (event !== undefined && event.type === 'scroll' && popoverRef.current?.contains(event.target)) return
          if (frame === 0) frame = nextFrame(relocate) as unknown as number
        }
        const vv = window.visualViewport
        window.addEventListener('scroll', schedule, true)
        window.addEventListener('resize', schedule)
        vv?.addEventListener?.('resize', schedule)
        vv?.addEventListener?.('scroll', schedule)
        return () => {
          cancelFrame(frame)
          window.removeEventListener('scroll', schedule, true)
          window.removeEventListener('resize', schedule)
          vv?.removeEventListener?.('resize', schedule)
          vv?.removeEventListener?.('scroll', schedule)
        }
      }, [open])

      // 展开后的落焦：桌面直接进搜索框（autoFocus）；触屏落到浮层本身——
      // 读屏会念出"选择模型"对话框，又不会调起软键盘
      useEffect(() => {
        if (open && touch) popoverRef.current?.focus({ preventScroll: true })
      }, [open, touch])

      // 高亮项滚进列表的可视区。只滚列表自己：scrollIntoView 会连文档一起
      // 滚，而文档滚动会让触发按钮挪位。
      useEffect(() => {
        if (!open) return
        const list = popoverRef.current?.querySelector('[role="listbox"]')
        const item = list?.querySelector('[data-active="true"]')
        const listBox = list?.getBoundingClientRect()
        const itemBox = item?.getBoundingClientRect()
        if (list === null || list === undefined || listBox === undefined || itemBox === undefined
          || listBox.height === 0 || itemBox.height === 0) return
        // 往上滚时，这一组吸顶的小标题正盖在列表顶上，高亮行要落在它下面
        const heading = item.closest('[role="group"]')?.firstElementChild
        const sticky = heading === null || heading === undefined ? 0 : heading.offsetHeight
        if (itemBox.top < listBox.top + sticky) list.scrollTop -= listBox.top + sticky - itemBox.top + 4
        else if (itemBox.bottom > listBox.bottom) list.scrollTop += itemBox.bottom - listBox.bottom + 4
      }, [open, active, query])

      // 展开期间变成只读（如保存开始）：收起
      useEffect(() => {
        if (open && disabled) close(false)
      }, [open, disabled])

      const caret = h('span', { style: css.caret, 'aria-hidden': 'true' }, '▾')
      // 一个候选一行：模型名在左，选中项右侧对勾
      const optionRow = ({ option, index }) => h('li', {
        key: option.key,
        id: `${ids.list}-${option.key}`, role: 'option',
        'aria-selected': option.key === value, 'aria-disabled': option.route === null ? 'true' : undefined,
        'data-active': index === active ? 'true' : undefined,
        title: option.title,
        style: { ...css.option, ...(index === active ? css.optionActive : {}) },
        onMouseEnter: () => setActive(index),
        onClick: () => choose(option),
      },
      h('span', { style: css.optionTitle }, option.title),
      h('span', { style: css.check, 'aria-hidden': 'true' }, option.key === value ? CHECK_ICON : null))
      return h('div', { ref: boxRef, style: css.field },
        h('button', {
          ref: triggerRef, type: 'button', disabled, title: selected?.label ?? selected?.title,
          'aria-haspopup': 'dialog', 'aria-expanded': open, 'aria-controls': open ? ids.popup : undefined,
          'aria-label': `${name} ${t('model')}：${selected?.label ?? selected?.title ?? ''}`,
          style: disabled ? { ...css.trigger, ...DIM } : css.trigger,
          onClick: event => (open ? close(true) : openMenu(event)),
        }, h('span', { style: css.triggerLabel }, selected?.label ?? selected?.title), caret),
        open && anchor !== null ? createPortal(h('div', {
          ref: popoverRef, id: ids.popup, role: 'dialog', 'aria-label': `${name} ${t('pickModel')}`,
          tabIndex: -1,
          // 浮层里按下不抢搜索框的焦点：点候选、拖列表滚动条时，输入与方向键
          // 状态都还在。搜索框自身除外——否则鼠标没法定位光标、没法拖选。
          onMouseDown: event => { if (event.target?.tagName !== 'INPUT') event.preventDefault() },
          // 按键挂在浮层上：焦点在搜索框（桌面）或浮层本身（触屏）时都生效
          onKeyDown: event => {
            // 输入法组字期间的按键不算操作（回车是上屏，Escape 是取消组字）
            if (event.nativeEvent?.isComposing) return
            // 焦点在浮层里的按钮上（清除搜索）：回车 / 空格是按钮自己的事，不去选候选
            if (event.target?.tagName === 'BUTTON' && (event.key === 'Enter' || event.key === ' ')) return
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              setActive(index => (shown.length === 0 ? -1
                : event.key === 'ArrowDown' ? (index + 1) % shown.length : (index <= 0 ? shown.length : index) - 1))
            } else if (event.key === 'Enter') {
              event.preventDefault()
              const option = shown[active] ?? shown[0]
              if (option !== undefined) choose(option)
            } else if (event.key === 'Tab') {
              // 焦点同步回到触发按钮，默认行为照常：浏览器从按钮的位置走向下一个控件
              close(false)
              triggerRef.current?.focus({ preventScroll: true })
            } else if (event.key === 'Escape') {
              event.preventDefault()
              event.stopPropagation()
              close(true)
            } else if (event.target !== searchRef.current && event.key.length === 1
              && !event.ctrlKey && !event.metaKey && !event.altKey) {
              // 焦点在浮层上时直接打字：转进搜索框
              event.preventDefault()
              setQuery(event.key)
              setActive(-1)
              searchRef.current?.focus()
            }
          },
          style: {
            ...css.popover, outline: 'none', left: anchor.left, width: anchor.width, top: anchor.top,
          },
        },
        h('div', { style: css.searchRow },
          h('input', {
            ref: searchRef, className: 'yak-search',
            type: 'text', role: 'searchbox', autoFocus: !touch, value: query, placeholder: t('searchModels'),
            spellCheck: false, style: query === '' ? css.search : { ...css.search, paddingRight: 30 },
            // 占位文字靠样式表里的 .yak-search::placeholder 上色
            'aria-label': t('searchModels'), 'aria-controls': ids.list,
            'aria-activedescendant': shown[active] === undefined ? undefined : `${ids.list}-${shown[active].key}`,
            onChange: e => { setQuery(e.target.value); setActive(-1) },
          }),
          (query === '' ? null : h('button', {
            type: 'button', style: css.searchClear, title: t('clearSearch'), 'aria-label': t('clearSearch'),
            onClick: () => { setQuery(''); setActive(-1); searchRef.current?.focus() },
          }, CLOSE_ICON)),
        ),
        h('ul', {
          role: 'listbox', id: ids.list, 'aria-label': `${name} ${t('model')}`,
          // 列表最多长到那一侧看得见的高度，软键盘弹出后剩下的空间也放得下
          style: { ...css.list, maxHeight: anchor.list },
        },
        // 相邻的同组候选归为一段；没有组的候选项自成一段
        shown.reduce((segments, option, index) => {
          const last = segments.at(-1)
          const rows = [{ option, index }]
          if (option.group !== undefined && last !== undefined && last.group === option.group) last.rows.push(...rows)
          else segments.push({ group: option.group, rows })
          return segments
        }, []).map((segment, n) => (segment.group === undefined
          ? segment.rows.map(optionRow)
          // 组间距只加在相邻两组之间（同参照的 .group + .group）
          : h('li', {
            key: `group:${n}`, role: 'group', 'aria-labelledby': `${ids.list}-group-${n}`,
            style: n > 0 && shown[segment.rows[0].index - 1]?.group !== undefined ? css.group : undefined,
          },
            h('div', { id: `${ids.list}-group-${n}`, style: css.groupHead }, segment.group),
            h('ul', { role: 'presentation', style: css.groupList }, segment.rows.map(optionRow))))),
        shown.length === 0
          ? h('li', { role: 'presentation', style: css.note }, needle === '' ? (note ?? t('noMatch')) : t('noMatch'))
          : (note === null ? null : h('li', { role: 'presentation', style: css.note }, note)),
        )), document.body) : null,
      )
    }

    /**
     * 一条路由的模型选择：第一项「跟随会话模型」，其余按提供方分组、可搜索，
     * 与对话里的模型选择器同源。配置里的路由不在目录中（已下线，或目录
     * 还没读到）时补一项原样显示，不会被悄悄改掉。目录服务不在场或读取
     * 失败时退回手填（失败可重试）。
     */
    function ModelPicker({ value, name, onChange, onSettle, disabled, chained, t }: ModelPickerProps) {
      const snapshot = useStore(catalog)
      useEffect(() => { catalog.load() }, [])

      if (catalog.source === null || snapshot.status === 'error') {
        return h('div', { style: css.fields },
          snapshot.status === 'error' && h('p', { style: css.error, role: 'alert' },
            t('catalogFailed'),
            snapshot.error,
            h('button', { type: 'button', style: css.linkBtn, onClick: () => catalog.load() }, t('retry'))),
          h(RouteFields, { value, name, onChange, onSettle, disabled, chained, t }),
        )
      }

      const rows = []
      for (const group of snapshot.groups ?? []) {
        // 提供方名称即账号（按账号接入的提供方，名称里就是账号）
        const account = group.name || group.id
        for (const model of group.models ?? []) {
          rows.push({
            key: `m${rows.length}`,
            title: model.name || model.id,
            // 提供方名称即账号：列表按它分组
            group: account,
            search: `${model.name ?? ''} ${model.id} ${account} ${group.id}`.toLowerCase(),
            route: { provider: group.id, model: model.id },
          })
        }
      }
      const current = rows.find(row => row.route.provider === value.provider && row.route.model === value.model)
      // 「跟随会话模型」不属于任何提供方：排在最前，自成一行
      const follow = {
        key: INHERIT_KEY, title: t('inherit'),
        search: `${t('inherit')} inherit follow session 跟随 会话`.toLowerCase(),
        route: { provider: INHERIT, model: '' },
      }
      // 配置里的路由不在目录中：以 'current' 这一原样显示的项保持选中
      const notListed = snapshot.status === 'ready' ? t('notListedSuffix') : ''
      const extra = follows(value) || current !== undefined ? [] : [{
        key: 'current',
        label: `${value.provider} / ${value.model}${notListed}`,
        title: `${value.model}${notListed}`,
        search: `${value.provider} ${value.model}`.toLowerCase(),
        route: null,
      }]
      return h(Combobox, {
        value: follows(value) ? INHERIT_KEY : (current?.key ?? 'current'),
        options: [follow, ...extra, ...rows],
        onPick: route => onChange(route),
        disabled: disabled || chained, name, t,
        note: rows.length === 0 ? (snapshot.status === 'loading' ? t('catalogLoading') : t('catalogEmpty')) : null,
      })
    }

    /** 筛选框 + 清除 + 匹配计数（Agent 卡片与技能卡片共用）。只影响显示，不动草稿。 */
    function FilterBar({ value, onChange, placeholder, countKey, total, shown, t }: FilterBarProps) {
      const inputRef = useRef(null)
      return h('div', { style: css.toolbar },
        h('input', {
          ref: inputRef, type: 'text', role: 'searchbox', value, placeholder,
          spellCheck: false, style: css.filter, 'aria-label': placeholder,
          onChange: e => onChange(e.target.value),
          onKeyDown: event => {
            // 有筛选词时 Escape 先清空筛选，不关设置面板；组字期间的 Escape 是取消输入
            if (event.key !== 'Escape' || value === '' || event.nativeEvent?.isComposing) return
            event.preventDefault()
            event.stopPropagation()
            onChange('')
          },
        }),
        // 清除按钮点完自己就卸载了：焦点先交还筛选框，别丢在 body 上
        value === '' ? null : h('button', {
          type: 'button', style: { ...css.linkBtn, margin: 0 },
          onClick: () => { onChange(''); inputRef.current?.focus({ preventScroll: true }) },
        }, t('clearFilter')),
        value.trim() === '' ? null : statusLine(t(countKey, { m: shown, n: total }), css.hint, 'status'),
      )
    }

    /**
     * 「Agent 预设配置」：通用默认路由 + 每个领域 Agent 一张卡片（一行两张，
     * 可按名称 / 标识 / 简介筛选）。改一下存一下（见自动保存）：显示的是排队中的
     * 修改作用在服务端当前值上的结果，顶上一行说明保存状态。
     * @param section 服务端当前值（{fallback,routes}，plain）；undefined 表示
     *   尚未拿到（见 loading）。
     */
    function PresetsEditor({ section, loading, writable, source, filter, onFilterChange, t }: PresetsEditorProps) {
      useAutosaveVersion()
      const state = autosave.presets
      const server = useMemo(() => (section === undefined ? null : clonePresets(section)), [section])
      const draft = server === null || state.patches.length === 0
        ? server
        : state.patches.reduce((value, change) => change(value), clonePresets(server))
      const rosterSnapshot = useStore(roster)
      useEffect(() => { roster.load() }, [])
      const patch = (change: any, quiet = false) => edit('presets', source, change, quiet)

      if (draft === null) return statusLine(loading ? t('loading') : t('unavailable'), css.status, 'status')
      const off = writable === false
      const chainNote = (route: any) => (chainOf(route) === undefined
        ? null
        : statusLine(t('chainKept', { n: route.candidates.length }), css.hint))
      const picker = (route, name, apply) => h(ModelPicker, {
        value: route, name, t, disabled: off, chained: chainOf(route) !== undefined, onChange: apply, onSettle: () => settle('presets'),
      })

      // 通用默认路由
      const fallback = h('div', { style: css.block, role: 'group', 'aria-label': t('fallback') },
        h('div', { style: css.head },
          h('span', { style: { ...css.badge, fontWeight: 600 } }, t('fallback')),
        ),
        picker(draft.fallback, t('fallback'),
          (next, quiet) => patch(current => ({ ...current, fallback: { ...current.fallback, ...next } }), quiet)),
        statusLine(t('fallbackHint'), css.hint),
        chainNote(draft.fallback),
      )

      // Agent 卡片的筛选：按名称、预设 id、专线工具名、简介匹配，即时生效。
      // 只影响显示、不动草稿（保存的是整张路由表）。筛选词由页面外壳保存：
      // 切页签后回来还在，关掉面板再打开则清空。
      const agentNeedle = filter.trim().toLowerCase()
      const cards = draft.routes.map((route, i) => {
        // 一个 Agent 一张卡片：标题与简介取自预设名册；名册不可用时依次退到
        // 本面板的领域译名、标识
        const label = labelOf(route, i)
        const meta = rosterSnapshot.rows.find(row => row.id === route.preset)
        const domain = t(`domain.${route.preset}`)
        const title = meta?.name ?? (domain !== `domain.${route.preset}` ? domain : label)
        return {
          route, i, meta, title,
          search: `${title} ${label} ${route.tool ?? ''} ${meta?.description ?? ''}`.toLowerCase(),
        }
      })
      const shownCards = agentNeedle === '' ? cards : cards.filter(card => card.search.includes(agentNeedle))
      // 未填全的 Agent 被筛选挡在视线外时，状态行点明，免得存不进去却找不到原因；
      // 没填全的路由逐个点名（通用默认路由 + 哪些 Agent）
      const incompleteHidden = agentNeedle !== ''
        && cards.some(card => isIncomplete(card.route) && !shownCards.includes(card))
      const incompleteRoutes = [
        ...(isIncomplete(draft.fallback) ? [t('fallback')] : []),
        ...cards.filter(card => isIncomplete(card.route)).map(card => card.title),
      ]

      const agents = draft.routes.length === 0
        ? statusLine(t('noRoutes'), css.hint)
        : h('div', { style: css.tabBody },
          h(FilterBar, {
            value: filter, onChange: onFilterChange, placeholder: t('filterAgents'),
            countKey: 'agentCount', total: cards.length, shown: shownCards.length, t,
          }),
          shownCards.length === 0
            ? statusLine(t('noMatchAgents'), css.hint)
            : h('div', { style: css.stack }, shownCards.map(({ route, i, meta, title }) =>
              h('div', { key: `${route.tool}:${i}`, style: css.card, role: 'group', 'aria-label': title },
                h('div', { style: css.cardHead },
                  h('div', { style: { minWidth: 0 } },
                    h('div', { style: css.cardTitle }, title),
                    h('div', { style: css.hint }, [labelOf(route, i), route.tool].filter(Boolean).join(' · ')),
                  ),
                  h('label', { style: css.row },
                    h('input', {
                      type: 'checkbox', checked: route.enabled, disabled: off, title: t('enabledHint'),
                      // 值现在就取出来：修改会在重试 / 重算时重新落到最新值上，那时事件早已失效；
                      // 行按标识找（isSameRoute），不按下标——重放时路由表可能已经变了
                      onChange: e => { const checked = e.target.checked; patch(current => ({
                        ...current,
                        routes: current.routes.map(r => (isSameRoute(r, route) ? { ...r, enabled: checked } : r)),
                      })) },
                    }),
                    t('enabled')),
                ),
                meta?.description === undefined ? null : h('p', { style: css.desc }, meta.description),
                typeof meta?.broken === 'string' && meta.broken !== ''
                  ? statusLine(t('presetBroken') + meta.broken.split('\n')[0], css.error, 'alert')
                  : null,
                h('div', { style: css.cardPicker },
                  picker(route, title, (next, quiet) => patch(current => ({
                    ...current,
                    routes: current.routes.map(r => (isSameRoute(r, route) ? { ...r, ...next } : r)),
                  }), quiet))),
                chainNote(route),
              ))),
        )

      return h('div', { style: css.tabBody },
        h(StatusLine, {
          t, name: 'presets', state, writable, savedText: t('savedPresets'),
          blockedLine: (incompleteRoutes.length === 0 ? '' : t('incompleteNamed', { names: incompleteRoutes.join('、') }))
            + (incompleteHidden ? t('incompleteHidden') : ''),
        }),
        fallback,
        h('div', { style: css.blockDivided, role: 'group', 'aria-label': t('agents') },
          h('div', { style: css.head }, h('span', { style: { fontWeight: 600 } }, t('agents'))),
          agents,
        ),
        h('p', { style: css.hint }, t('rules')),
      )
    }

    /**
     * 下拉选择（画法对照 WeSelect）：按钮触发器 + portal 到 body 的菜单，底部优先、
     * 放不下翻到上方；打开时焦点落在选中项，方向键在项间移动，Home / End 跳两端，
     * Tab / Escape 关闭并把焦点还给触发器，点到别处关闭，滚动 / 缩放跟随重算。
     * 项是 menuitemradio（选中项带对勾），当前值随 data-value 由触发器的 aria 之外
     * 的 data-mode 带出（测试与读屏都拿得到）。
     */
    interface SelectOption { value: string; label: string }
    interface SelectProps {
      'aria-label': string
      value: string
      disabled?: boolean
      /** aria-describedby：指向页面上确实画出来的那句话。 */
      describedBy?: string
      options: SelectOption[]
      onChange: (value: string) => void
    }
    function Select({ 'aria-label': ariaLabel, value, disabled, describedBy, options, onChange }: SelectProps) {
      const [open, setOpen] = useState(false)
      const [pos, setPos] = useState(null)
      const btnRef = useRef<HTMLButtonElement | null>(null)
      const menuRef = useRef<HTMLDivElement | null>(null)
      const id = `yushe-agent-kit-sel-${useId().replaceAll(':', '')}`
      const selected = options.find(option => option.value === value) ?? options[0]
      const place = () => {
        const btn = btnRef.current
        const menu = menuRef.current
        if (btn === null || menu === null) return
        const rect = btn.getBoundingClientRect()
        const width = menu.offsetWidth
        const height = menu.offsetHeight
        const vw = window.innerWidth
        const vh = window.innerHeight
        const left = Math.min(Math.max(rect.left, 6), Math.max(6, vw - width - 6))
        const top = rect.bottom + height + 4 <= vh || rect.top - height - 4 < 6 ? Math.min(rect.bottom + 4, Math.max(6, vh - height - 6)) : Math.max(6, rect.top - height - 4)
        setPos(prev => (prev !== null && prev.left === left && prev.top === top && prev.width === rect.width ? prev : { left, top, width: rect.width }))
      }
      useLayoutEffect(() => {
        if (!open) return
        place()
        const items = Array.from(menuRef.current?.querySelectorAll('[role="menuitemradio"]') ?? []) as HTMLElement[]
        ;(items.find(item => item.getAttribute('data-value') === value) ?? items[0])?.focus()
      })
      useEffect(() => {
        if (!open) return undefined
        const follow = () => place()
        window.addEventListener('scroll', follow, { capture: true, passive: true })
        window.addEventListener('resize', follow)
        const onDown = event => {
          if (btnRef.current?.contains(event.target) || menuRef.current?.contains(event.target)) return
          setOpen(false)
        }
        window.addEventListener('mousedown', onDown, { capture: true })
        return () => {
          window.removeEventListener('scroll', follow, { capture: true })
          window.removeEventListener('resize', follow)
          window.removeEventListener('mousedown', onDown, { capture: true })
        }
      }, [open])
      useEffect(() => { if (disabled) setOpen(false) }, [disabled])
      const close = () => { setOpen(false); btnRef.current?.focus({ preventScroll: true }) }
      const focusItem = (offset: number) => {
        const items = Array.from(menuRef.current?.querySelectorAll('[role="menuitemradio"]') ?? []) as HTMLElement[]
        const current = items.indexOf(document.activeElement as HTMLElement)
        const next = items[(current + offset + items.length) % items.length] ?? items[0]
        next?.focus()
      }
      const onMenuKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'ArrowDown') { event.preventDefault(); focusItem(1) }
        else if (event.key === 'ArrowUp') { event.preventDefault(); focusItem(-1) }
        else if (event.key === 'Home') { event.preventDefault(); (menuRef.current?.querySelector('[role="menuitemradio"]') as HTMLElement | null)?.focus() }
        else if (event.key === 'End') { event.preventDefault(); const items = Array.from(menuRef.current?.querySelectorAll('[role="menuitemradio"]') ?? []) as HTMLElement[]; items.at(-1)?.focus() }
        else if (event.key === 'Escape') { event.preventDefault(); close() }
        else if (event.key === 'Tab') { setOpen(false); btnRef.current?.focus({ preventScroll: true }) }
      }
      return h(React.Fragment, null,
        h('button', {
          ref: btnRef, type: 'button', className: 'yak-selBtn', disabled, 'data-open': open ? 'true' : undefined,
          'data-mode': value, 'aria-haspopup': 'menu', 'aria-expanded': open, 'aria-controls': open ? id : undefined,
          'aria-label': ariaLabel, 'aria-describedby': describedBy,
          onClick: () => setOpen(current => !current),
          onKeyDown: event => { if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'Escape'].includes(event.key)) { event.preventDefault(); event.key === 'Escape' ? setOpen(false) : setOpen(true) } },
        },
          h('span', { className: 'yak-selLabel' }, selected?.label ?? value),
          h('span', { className: 'yak-selCaret', 'aria-hidden': true }, '▾')),
        open ? createPortal(
          h('div', {
            ref: menuRef, id, role: 'menu', 'aria-label': ariaLabel, tabIndex: -1, className: 'yak-selMenu',
            style: pos === null ? { visibility: 'hidden' } : { left: pos.left, top: pos.top, minWidth: pos.width },
            onKeyDown: onMenuKeyDown,
          },
            options.map(option => h('button', {
              key: option.value, type: 'button', role: 'menuitemradio', tabIndex: -1, className: 'yak-selItem',
              'data-value': option.value, 'aria-checked': option.value === value,
              onClick: () => { onChange(option.value); setOpen(false); btnRef.current?.focus({ preventScroll: true }) },
            },
              h('span', { className: 'yak-selCheck', 'aria-hidden': true }, option.value === value ? CHECK_ICON : null),
              h('span', { className: 'yak-selLabel' }, option.label)))),
          document.body) : null,
      )
    }

    /**
     * 「技能配置」：一个技能一张卡片，流式排布（放得下几张排几张，同一行
     * 等高）；卡内是技能名 + 启用开关、简介（至多两行，悬停看全文）、两种
     * 调用方式（模型可调用 / 用户可调用）。改一下存一下（见自动保存）。
     * 清单走宿主半自建的只读 route；设置读写 configForms 活表单。
     * @param section 服务端当前值（{items}，plain）；undefined 表示尚未拿到，
     *   或（stale 时）宿主半还是旧结构。
     */
    function SkillsEditor({ section, stale: hostStale, loading, writable, source, filter, onFilterChange, t }: SkillsEditorProps) {
      useAutosaveVersion()
      const state = autosave.skills
      const snapshot = useStore(skillCatalog)
      const list = snapshot.status === 'ready' ? (snapshot.skills ?? []) : []
      useEffect(() => { skillCatalog.load() }, [])
      const server = useMemo(() => (section === undefined ? null : cloneSkills(section)), [section])
      const draft = server === null || state.patches.length === 0
        ? server
        : state.patches.reduce((value, change) => change(value), cloneSkills(server))
      // 卡片内说明文字的 id：同一页里各卡片不相同，供开关的 aria-describedby 指过来
      const hintPrefix = `yushe-agent-kit-skill-${useId().replaceAll(':', '')}`

      if (draft === null) return statusLine(hostStale ? t('skillsStale') : (loading ? t('loading') : t('unavailable')), css.status, 'status')

      // 清单没读到就什么都不画：读不到清单时不能改（保存会把没显示的行写丢）
      const listNote = snapshot.status === 'error' || skillCatalog.source === null
        ? h('p', { style: css.error, role: 'alert' },
          t('skillsFailed'), snapshot.error,
          h('button', { type: 'button', style: css.linkBtn, onClick: () => skillCatalog.load(true) }, t('retry')))
        : snapshot.status !== 'ready' ? statusLine(t('skillsLoading'), css.status, 'status') : null
      const ready = listNote === null && list.length > 0
      const needle = filter.trim().toLowerCase()
      const lines = skillMap(draft.items)
      const cards = list.map(skill => ({
        skill,
        line: lines.get(skill.name) ?? DEFAULT_SKILL,
        search: `${skill.name} ${skill.description ?? ''}`.toLowerCase(),
      }))
      const shown = needle === '' ? cards : cards.filter(card => card.search.includes(needle))
      const off = writable === false
      // 草稿是整节 {items}：改的是其中一行
      // 值现在就取出来（见下）：修改是个纯函数，重试 / 重算时会重新落到最新值上
      const setLine = (skill, field, value) => edit('skills', source,
        (current => ({ items: withSkillLine(current.items, skill.name, (line => ({ ...line, [field]: value }))) })))
      // 开关（.yak-switch）：input 隐掉但焦点落在轨道上；hideText 时不带文字
      // （技能卡的启用开关：位置本身说明它是启用，读屏的 aria-label 照旧）
      const toggle = (skill, text, title, checked, disabled, field, describedBy, hideText) => h('label', { className: 'yak-switch', title },
        h('input', {
          type: 'checkbox', className: 'yak-switchBox', checked, disabled, 'aria-label': `${skill.name} ${text}`,
          'aria-describedby': describedBy, onChange: e => setLine(skill, field, e.target.checked),
        }),
        h('span', { className: 'yak-switchTrack', 'aria-hidden': true }),
        hideText ? null : text)
      // 一个技能一张卡片：名称 + 启用开关，简介，底部一个调用方式下拉
      // （关掉的技能谈不上从哪里调用：下拉跟着变灰）；加载不了的技能只说明原因。
      // 说明不只靠悬停提示：关掉时、不开放调用时，卡片上一枚小标签，
      // 开关与下拉经 aria-describedby 指向那句全文（id 只给页面上确实画出来的那一句）
      // 三个可选项：全部 / 仅模型 / 仅用户。「不开放调用」（两个布尔都关）不作为
      // 可选目标——效果与关掉「启用」几乎重合（都让技能不出现），只在旧配置里
      // 已经是两关时作为当前值显示出来，选中其它选项即离开这一态
      const INVOCATION_MODES: Array<[string, (line: SkillLine) => boolean]> = [
        ['all', line => line.modelInvocable && line.userInvocable],
        ['model', line => line.modelInvocable && !line.userInvocable],
        ['user', line => !line.modelInvocable && line.userInvocable],
        ['neither', line => !line.modelInvocable && !line.userInvocable],
      ]
      const OFFERED_MODES = mode => mode === 'neither' ? INVOCATION_MODES : INVOCATION_MODES.slice(0, 3)
      const setMode = (skill, mode) => edit('skills', source, (current => ({ items: withSkillLine(current.items, skill.name, (line => ({
        ...line,
        modelInvocable: mode === 'all' || mode === 'model',
        userInvocable: mode === 'all' || mode === 'user',
      }))) })))
      const skillCard = ({ skill, line }) => {
        const broken = skill.error !== undefined
        const nobody = line.enabled && !line.modelInvocable && !line.userInvocable
        const noteId = `${hintPrefix}-${skill.name}`
        const note = broken
          ? h('p', { style: css.error, id: noteId, role: 'alert', title: t('skillBroken') + String(skill.error).split('\n')[0] },
              t('skillBroken') + String(skill.error).split('\n')[0])
          : !line.enabled || nobody
            ? h('div', { style: css.rowNote, title: t(!line.enabled ? 'skillOffNote' : 'nobodyMayInvoke') },
                h('span', { style: css.tag, className: 'yak-tag' }, t(!line.enabled ? 'offTag' : 'nobodyTag')),
                h('span', { style: css.hidden, id: noteId }, t(!line.enabled ? 'skillOffNote' : 'nobodyMayInvoke')))
            : null
        const describedBy = note === null ? undefined : noteId
        const locked = off || broken || !line.enabled
        const mode = INVOCATION_MODES.find(([, hit]) => hit(line))[0]
        return h('div', {
          key: skill.name, style: css.card, role: 'group', 'aria-label': skill.name,
          'data-skill': skill.name, ...(!line.enabled ? { 'data-state': 'off' } : {}),
        },
          h('div', { style: css.cardHead },
            h('div', { style: css.cardMain }, h('div', { style: css.skillName, title: skill.name }, skill.name)),
            toggle(skill, t('enabled'), t('skillEnabledHint'), line.enabled && !broken, off || broken, 'enabled', describedBy, true)),
          broken ? note : h(React.Fragment, null,
            skill.description
              ? h(Tip, { as: 'div', onlyWhenTruncated: true, content: skill.description },
                  h('p', { style: { ...css.skillDesc, ...css.clamp2 }, className: 'yak-skillDesc', 'data-yak-overflow': true }, skill.description))
              : null,
            h('div', { style: line.enabled ? css.invocation : { ...css.invocation, ...DIM } },
              h('span', { style: css.invocationRow },
                h('span', { style: css.invocationLabel }, t('invocationLabel')),
                h(Select, {
                  'aria-label': `${skill.name} ${t('invocationLabel')}`, value: mode, disabled: locked, describedBy,
                  options: OFFERED_MODES(mode).map(([option]) => ({ value: option as string, label: t(`opt${(option as string)[0].toUpperCase()}${(option as string).slice(1)}`) })),
                  onChange: picked => setMode(skill, picked),
                })),
            note)),
        )
      }
      return h('div', { style: css.tabBody },
        h(StatusLine, { t, name: 'skills', state, writable, savedText: t('savedSkills'), blockedLine: '' }),
        list.length === 0
          ? (listNote ?? statusLine(t('skillsEmpty'), css.hint))
          : h('div', { style: css.block, role: 'group', 'aria-label': t('tabSkills') },
            h(FilterBar, {
              value: filter, onChange: onFilterChange, placeholder: t('filterSkills'),
              countKey: 'skillCount', total: cards.length, shown: shown.length, t,
            }),
            shown.length === 0
              ? statusLine(t('noMatchSkills'), css.hint)
              : h('div', { style: css.skillStack }, shown.map(skillCard))),
        ready ? h('p', { style: css.hint }, t('skillsRules')) : null,
      )
    }

    /**
     * 各入口最后看的页签（按入口各记一份：设置面板与插件页互不影响——在那边
     * 看过预设，不该让这边的卡片一打开就停在预设）。切换设置导航、从插件页
     * 进组件页再回来（重新挂载），同一入口停在原页。
     */
    const lastTabs = new Map()
    /** 页签 id 序号：同一页面里可能同时挂着不止一个带页签的面板。 */
    let tabSeq = 0

    /**
     * 配置页外壳：订阅 configForms 活表单，把两节的服务端值交给各编辑器；
     * 多于一个编辑器时画页签栏（页签上的圆点 = 那一节有没存进去的修改，没
     * 挂载的页签同样算数）。每个编辑器改一下存一下；各页的筛选词由这里保存。
     * @param panels 这一页放哪些编辑器（顺序即页签顺序）。
     * @param heading 标题层级：设置节 h2；插件页卡片 h4（与该页各节的小标题同
     *   级）；行配置页不画标题（页面自己画了）。
     * @param memory 记住最后所看页签的入口键（见 `lastTabs`）；单编辑器的页
     *   没有页签，不需要。
     */
    function ConfigPage({ t, form, heading, title, desc, panels, memory }: ConfigPageProps) {
      const snapshot = useForm(form)
      const state = useMemo(() => fromSnapshot(snapshot), [snapshot])
      const bases = useMemo(() => ({
        presets: state.presets === undefined ? null : clonePresets(state.presets),
        skills: state.skills === undefined ? null : cloneSkills(state.skills),
      }), [state])
      const [tab, setTab] = useState(() => {
        const last = lastTabs.get(memory)
        if (last !== undefined && panels.includes(last)) return last
        // 没记过：落在第一个真正的编辑器上——占位的「基础配置」排在前面，但不必一进来就是它
        return panels.find(key => key !== 'basic') ?? panels[0]
      })
      const [tabId] = useState(() => `yushe-agent-kit-tabs-${++tabSeq}`)
      // 各页的筛选词跟着页面走：只挂载当前页的编辑器，筛选词放在编辑器里会随
      // 切页签丢掉；放在这里，切页签后回来还在，关掉面板再打开（重新挂载）则清空
      const [filters, setFilters] = useState({})
      const tabsRef = useRef(null)
      useAutosaveVersion()
      // skills 节缺席但通道已就绪 = 宿主半是旧结构：技能页照常挂上，里面说明原因
      const ready = key => bases[key] !== null || (key === 'skills' && state.skillsStale)
      // 占位的「基础配置」不算数：两节都没就绪时整页仍是加载 / 不可用
      const anyReady = panels.some(key => key !== 'basic' && ready(key))
      const tabbed = panels.length > 1
      // 页签栏还没挂上（加载中 / 不可用）时不量
      const tabsMounted = tabbed && anyReady

      /**
       * 各节的保存通道（自动保存用，按需同步读表单）：一次保存写预设的两条路径
       * 操作（fallback、routes）或技能的一条。官方设置通道按路径校验 volatile
       * 声明，路径都落在 volatile 字段内。技能只写清单里还在的技能：包升级后
       * 消失的技能，它留下的旧行顺手清掉。
       */
      const sources = useMemo(() => {
        const serverOf = key => {
          const current = form.getSnapshot()
          const value = current?.status === 'ready' ? current.value : undefined
          const section = sectionOf(value, key)
          return section === undefined ? null : cloneOf(key)(section)
        }
        return {
          presets: {
            server: () => serverOf('presets'),
            equal: presetsEqual,
            valid: value => !isIncomplete(value.fallback) && !value.routes.some(isIncomplete),
            save: async value => {
              const ops = [
                { op: 'set', path: ['presets', 'fallback'], value: value.fallback },
                { op: 'set', path: ['presets', 'routes'], value: value.routes },
              ]
              // 不带显式版本号：表单自己按写队列记版本（被后续写入超越的那次也记着），比这里读快照准
              return await form.mutate(ops)
            },
          },
          skills: {
            server: () => serverOf('skills'),
            equal: skillsEqual,
            valid: () => true,
            save: async value => {
              // 一时加载不了的技能也算在册（目录还在）：它的设置原样保留
              const names = new Set((skillCatalog.getSnapshot().skills ?? []).map(skill => skill.name))
              const items = value.items.filter(line => names.has(line.name))
              return await form.mutate([{ op: 'set', path: ['skills', 'items'], value: items }])
            },
          },
        }
      }, [form])

      useLayoutEffect(() => { placePill(tabsRef.current) }, [tab, tabsMounted])
      // 轨道或页签的尺寸变了（字体到位、容器变宽变窄、窄到换行）重量一次
      useLayoutEffect(() => {
        const group = tabsRef.current
        if (group === null || typeof ResizeObserver === 'undefined') return undefined
        const observer = new ResizeObserver(() => { placePill(group) })
        observer.observe(group)
        for (const item of Array.from(group.children) as HTMLElement[]) observer.observe(item)
        return () => { observer.disconnect() }
      }, [tabsMounted])

      if (!anyReady) return statusLine(state.loading ? t('loading') : t('unavailable'), css.status, 'status')

      const editorProps = key => ({
        writable: state.writable, source: sources[key],
        filter: filters[key] ?? '', onFilterChange: value => { setFilters(current => ({ ...current, [key]: value })) },
        t,
      })
      const editorOf = key => (key === 'presets'
        ? h(PresetsEditor, { section: state.presets, loading: state.loading, ...editorProps('presets') })
        : key === 'skills'
          ? h(SkillsEditor, { section: state.skills, stale: state.skillsStale, loading: state.loading, ...editorProps('skills') })
          : h(BasicEditor, { t }))
      // 样式表随面板挂载，单编辑器的页也要：模型下拉的搜索框字号与触屏 16px
      // （防 iOS 聚焦放大）写在 .yak-search 里，只有预设行这种不带页签的页
      // 才用得上它
      const style = h('style', { 'data-yak': 'tabs' }, TAB_CSS)
      if (!tabbed) return h('div', { style: css.panel }, style, editorOf(panels[0]))

      const selectTab = next => { lastTabs.set(memory, next); setTab(next) }
      const tabs = panels.map(key => ({
        key,
        label: t(key === 'presets' ? 'tabPresets' : key === 'skills' ? 'tabSkills' : 'tabBasic'),
        marked: needsAttention(key),
      }))
      // 方向键在页签间循环（上下留给窄容器换行的情况），Home / End 跳到
      // 两端；按键即选中，焦点跟着走
      const onTabKeyDown = event => {
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return
        const buttons = Array.from(event.currentTarget.querySelectorAll('[role="tab"]'))
        const current = buttons.indexOf(event.target.closest('[role="tab"]'))
        if (current < 0 || buttons.length === 0) return
        event.preventDefault()
        const next = event.key === 'Home' ? 0
          : event.key === 'End' ? buttons.length - 1
            : (current + (event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length
        selectTab(tabs[next].key)
        ;(buttons[next] as HTMLElement | undefined)?.focus()
      }
      return h('div', { style: css.panel },
        style,
        title === null ? null : h(heading, { style: heading === 'h2' ? css.title : css.sectionTitle }, title),
        desc === null ? null : h('p', { style: css.desc }, desc),
        h('div', {
          ref: tabsRef, className: TAB_CLASS.tabs, role: 'tablist', 'aria-label': title ?? t('sectionTitle'), onKeyDown: onTabKeyDown,
        }, tabs.map(({ key, label, marked }) => h('button', {
          key, type: 'button', role: 'tab', id: `${tabId}-${key}`, className: TAB_CLASS.tab,
          'aria-selected': tab === key, 'aria-controls': `${tabId}-panel`,
          'data-active': tab === key ? 'true' : undefined,
          tabIndex: tab === key ? 0 : -1,
          onClick: () => selectTab(key),
        }, h('span', { className: TAB_CLASS.label, 'data-marked': marked ? 'true' : undefined }, label,
          // 本页有没存进去的修改：文字后一枚圆点，不占布局（出现时文字不跳）
          marked ? h('span', { style: css.hidden }, `（${t(autosave[key].status === 'failed' || autosave[key].failed !== null ? 'tabFailed' : 'tabUnsaved')}）`) : null)))),
        h('div', { role: 'tabpanel', id: `${tabId}-panel`, 'aria-labelledby': `${tabId}-${tab}` }, editorOf(tab)),
      )
    }

    /**
     * 插件页的配置卡片（`plugins.bundle.config`，key = 包名）：套件整体的配置，
     * 三个页签（基础配置占位、技能、Agent 预设）。插件页只传 `view: 'page'`、不传表单，所以表单同各入口一样取
     * 配置中心行的活表单。页面已经画了插件标题与简介，这里只画这一节的小标题
     * （h4，与该页「组件」「来源」各节同级）；说明里顺带交代紧挨在下面的、与
     * 套件同名那个组件是干什么的——它没有配置入口，用户不免会找。
     */
    function BundlePanel({ view, form, t }: BundlePanelProps) {
      return view !== 'page'
        ? null
        : h(ConfigPage, {
          t, form, heading: 'h4', title: t('configTitle'), desc: t('cardDesc'), panels: KIT_PANELS, memory: 'kit',
        })
    }

    /** 组件行的配置页：`view === 'summary'` 要的是一句话简介（该行缺描述时才用
     *  得上），`page` 是整页表单。标题与描述由插件页自己画，这里不再重复。 */
    function RowPanel({ row, view, form, t }: RowPanelProps) {
      return view === 'summary'
        ? t(row.summary)
        : h(ConfigPage, { t, form, heading: 'h4', title: null, desc: null, panels: row.panels })
    }

    /** 设置面板的「语枢套件」节：基础配置（占位）、技能、Agent 预设三个页签。 */
    function SettingsSection({ form, t }: SettingsSectionProps) {
      return h(ConfigPage, {
        t, form, heading: 'h2', title: t('sectionTitle'), desc: t('sectionDesc'), panels: KIT_PANELS, memory: 'settings',
      })
    }

    return {
      inject: [],
      apply(ctx) {
        // 记录这次会话里是否碰过屏幕：触屏上展开下拉时不自动聚焦搜索框。
        // 不依赖任何服务，装上插件就生效，第一次点按之前就在了。
        if (typeof ctx.effect === 'function' && typeof window?.addEventListener === 'function') {
          ctx.effect(() => armTouch(), 'yushe-agent-kit: touch tracking')
        }

        // 每个 optional 依赖各走一个 scoped inject（modsearch 模式）：闭包只在
        // 服务存在时运行，缺服务时这段代码不执行，入口自动缺席。
        if (typeof ctx.inject !== 'function') return

        ctx.inject(['slots', 'locale'], (scope) => {
          const { slots, locale } = scope
          // 文案经宿主 locale 服务注册（pet / market 同款）：按界面语言取词，
          // 缺词回退英文；面板随 locale 版本重绘，导航标签由设置外壳重新取词
          scope.effect(() => locale.register(NS, DICTS), 'yushe-agent-kit: dictionaries')
          const t = locale.bind(NS)

          // 插件页的配置卡片、组件行的配置页（技能行、预设行各一个"配置"按钮）与
          // 设置面板的 kit 节，都读写 configForms 活表单：配置中心行未激活时它的
          // namespace 不被服务，表单自己就是"不可用"，页面据此显示不可用；激活后
          // 自动就绪。
          ctx.inject(['configForms'], (formsScope) => {
            try {
              const form = formsScope.configForms.get(CONFIG_ROW_ID)
              // 套件整体的配置：插件页上、组件列表之上（宿主按包名把这一项算作
              // "该插件带配置"，才画这一节）
              slots.inject('plugins.bundle.config', function* () {
                yield slots.register(
                  { name: 'plugins.bundle.config', key: BUNDLE_NAME, locale: NS },
                  props => h(BundlePanel, { ...props, form, t }),
                )
              })
              slots.inject('plugins.row.config', function* () {
                for (const row of ROWS) {
                  yield slots.register(
                    { name: 'plugins.row.config', key: `${BUNDLE_NAME}#${row.id}`, locale: NS },
                    props => h(RowPanel, { ...props, row, form, t }),
                  )
                }
              })
              slots.inject('settings.section', function* () {
                yield slots.register({
                  name: 'settings.section',
                  id: CONFIG_ROW_ID,
                  order: 120,
                  label: () => t('settingsNav'),
                  locale: NS,
                }, props => h(SettingsSection, { ...props, form, t }))
              })
            } catch { /* configForms 不可用：各入口缺席 */ }
          })

          // 模型目录：与对话里的模型选择器同源（`remote.session.modelCatalog()`）。
          // `remote.session` 命名空间与本插件并列装配，官方做法是在使用时经
          // scoped inject 取；取不到时选择框退回手填，各入口不受影响。
          ctx.inject(['remote', 'remote.session'], (remoteScope) => {
            let session
            try { session = remoteScope.remote?.session } catch { session = undefined }
            if (session === undefined || typeof session.modelCatalog !== 'function') return
            catalog.attach({
              read: () => session.modelCatalog(),
              project: value => ({ groups: value?.groups ?? [], failures: value?.failures ?? [] }),
            })
            const offs = []
            for (const event of ['llm/adapters-updated', 'llm/models-updated', 'settings/document-updated']) {
              try { offs.push(remoteScope.remote.$on(event, () => catalog.refresh())) } catch { /* 该事件未转发 */ }
            }
            if (typeof ctx.on === 'function') ctx.on('connection/reset', () => catalog.reset())
            if (typeof remoteScope.effect === 'function') {
              remoteScope.effect(() => () => { for (const off of offs) off(); catalog.detach() }, 'yushe-agent-kit: model catalog')
            }
          })

          // 预设名册：Agent 卡片的名称与简介取自已注册的预设，与预设定义同源。
          ctx.inject(['remote', 'remote.agentPresets'], (remoteScope) => {
            let presets
            try { presets = remoteScope.remote?.agentPresets } catch { presets = undefined }
            if (presets === undefined || typeof presets.list !== 'function') return
            roster.attach({ read: () => presets.list(), project: value => ({ rows: value?.presets ?? [] }) })
            const offs = []
            try { offs.push(remoteScope.remote.$on('settings/document-updated', () => roster.refresh())) } catch { /* 该事件未转发 */ }
            if (typeof ctx.on === 'function') ctx.on('connection/reset', () => roster.reset())
            if (typeof remoteScope.effect === 'function') {
              remoteScope.effect(() => () => { for (const off of offs) off(); roster.detach() }, 'yushe-agent-kit: preset roster')
            }
          })

          // 技能清单：宿主半自建的只读 route（配置中心行禁用或非 web profile 时
          // 404，页面显示读取失败并可重试）。
          skillCatalog.attach({
            read: async () => {
              try {
                const response = await fetch(CATALOG_ROUTE, { headers: { accept: 'application/json' } })
                if (!response.ok) return { ok: false, error: { code: `HTTP ${response.status}`, message: '' } }
                return { ok: true, value: await response.json() }
              } catch (error) {
                return { ok: false, error: { code: '', message: error instanceof Error ? error.message : String(error) } }
              }
            },
            project: value => ({
              skills: (Array.isArray(value?.skills) ? value.skills : [])
                .filter(skill => typeof skill?.name === 'string')
                .map(skill => ({
                  name: skill.name,
                  ...(typeof skill.description === 'string' ? { description: skill.description } : {}),
                  ...(typeof skill.error === 'string' ? { error: skill.error } : {}),
                })),
            }),
          })
          if (typeof ctx.on === 'function') ctx.on('connection/reset', () => skillCatalog.reset())
          scope.effect(() => () => { skillCatalog.detach() }, 'yushe-agent-kit: skill catalog')
          // 插件增删 / 更新后包内容可能变了（装了新版本要重启才生效，重读一次无害）
          ctx.inject(['remote'], (remoteScope) => {
            let off
            try { off = remoteScope.remote.$on('plugin-manager/changed', () => skillCatalog.refresh()) } catch { /* 该事件未转发 */ }
            if (off !== undefined && typeof remoteScope.effect === 'function') {
              remoteScope.effect(() => () => { off() }, 'yushe-agent-kit: skill catalog refresh')
            }
          })
        })
      },
    }
  },
})
