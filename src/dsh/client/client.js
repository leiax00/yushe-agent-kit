/**
 * yushe-agent-kit 浏览器半：统一配置的三个入口（数据同源，均为配置中心行
 * `yushe-agent-kit` 的 volatile Config）。
 *
 * - `settings.section`（id = 行 id）：设置面板里的 kit 顶级导航节，读写走
 *   官方 configForms 服务（volatile 设置通道，pet 同款）。
 * - `plugins.row.config`（key = 包名#行 id）：配置中心行与预设行"配置"按钮
 *   打开的行配置页（同一份配置），同样订阅 configForms 活表单。
 * - `plugins.bundle.config`（key = 包名）：插件详情页卡片，读写走宿主半自
 *   建的 `/yushe-agent-kit/config` route（POST 经 configEditor 官方写通道，
 *   modsearch 同款）；仅 route 探测成功后挂载。
 *
 * 三条通道写入同一份 volatile 配置：保存即热更新（无行重启），配置中心行
 * 监听 settings / loader 事件广播 kitConfig 快照，预设行据此重新注册。
 *
 * 模型用带搜索的下拉选择：第一项「跟随会话模型」，其余按提供方分组，
 * 浮层里的搜索框输入即时过滤；目录与对话里的模型选择器、官方子智能体
 * 设置卡片同源
 * （`remote.session.modelCatalog`）。Agent 卡片的名称与简介取自已注册的
 * 预设名册（`remote.agentPresets.list`），与预设定义同源。这两个 remote
 * 命名空间与本插件并列装配，所以经 scoped inject 在使用时才取；目录取不到
 * 时退回手填提供方 / 模型，名册取不到时卡片只显示标识。Agent 卡片一行
 * 两张，可按名称 / 标识 / 简介筛选。
 *
 * 格式说明：浏览器产物是 DSH 客户端模块加载器的专用格式
 * （`window.__ModuleLoader__.load`），React 等外部依赖由加载器注入，
 * 因此这个文件是手写 JS、不经过 tsc 构建链；只用主题 token 与原生元素，
 * 不引入宿主客户端包。
 */
window.__ModuleLoader__.load({
  id: '@leiax00/yushe-agent-kit',
  factory(require) {
    const React = require('react')
    const { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } = React

    /** 本 bundle 的 npm 包名：详情页卡片座位按它分发。 */
    const BUNDLE_NAME = '@leiax00/yushe-agent-kit'
    /** 配置中心行（包根行）的行 id，也是 settings 的 namespace。 */
    const CONFIG_ROW_ID = 'yushe-agent-kit'
    /** 行级配置座位 key：`<包名>#<行 id>`。配置中心行与预设行的"配置"按钮
     *  打开同一份统一配置（模型路由本来就是给预设用的）。 */
    const ROW_KEY = `${BUNDLE_NAME}#${CONFIG_ROW_ID}`
    const PRESETS_ROW_KEY = `${BUNDLE_NAME}#yushe-agent-kit-presets`
    const ROW_KEYS = [ROW_KEY, PRESETS_ROW_KEY]
    /** 宿主半自建 route：GET 读当前配置，POST 经 configEditor 写回。 */
    const ROUTE = '/yushe-agent-kit/config'
    /** locale 词典 namespace。 */
    const NS = 'yushe-agent-kit'
    /** 「跟随会话模型」在配置里的写法（提供方与模型都为空是同一含义）。 */
    const INHERIT = 'inherit'

    const DICTS = {
      zh: {
        settingsNav: '语枢套件',
        sectionTitle: '语枢套件',
        sectionDesc: '整个套件的统一配置：通用 subagent 的默认模型，以及后端 / 前端 / 文档三条领域专线各自使用的模型。修改后点「保存」，保存后即时生效。',
        tabGeneral: '通用设置',
        tabPresets: 'Agent 预设配置',
        noRoutes: '暂无领域专线',
        summary: '模型路由：通用 subagent 的默认模型，以及后端 / 前端 / 文档三条领域专线各自使用的模型',
        routeTitle: '语枢套件 · 统一配置',
        routeDesc: '各领域子智能体的模型路由。修改后点「保存」，保存后即时生效。',
        rowTitle: '语枢套件 · 统一配置',
        rowDesc: '各领域子智能体的模型路由。修改后点「保存」，保存后即时生效。',
        rules: '所选模型不在宿主模型目录中时（例如后来被移除），该路由自动退回「跟随会话模型」。',
        catalogLoading: '正在读取模型目录…',
        catalogEmpty: '模型目录为空：可在「模型」设置里添加或获取可用模型',
        catalogFailed: '模型目录读取失败，可直接填写提供方与模型：',
        retry: '重试',
        notListedSuffix: '（不在当前模型目录中）',
        searchModels: '搜索模型',
        clearSearch: '清除搜索',
        pickModel: '选择模型',
        noMatch: '没有匹配的模型',
        filterAgents: '筛选 Agent 预设',
        clearFilter: '清除筛选',
        agentCount: '匹配 {m} / {n} 个 Agent',
        noMatchAgents: '没有匹配的 Agent 预设，换个关键词试试',
        incompleteHidden: '（有未填全的 Agent 被筛选隐藏了）',
        presetBroken: '预设注册异常：',
        fallback: '通用默认路由',
        fallbackHint: '通用 subagent 未另行指定模型时使用',
        inherit: '跟随会话模型',
        inheritHint: '不指定模型，跟随发起派发的会话所用的模型',
        provider: '提供方',
        model: '模型',
        enabled: '启用',
        enabledHint: '关闭后该专线不出现在主力预设的派发工具里',
        emptyRoute: '未填写时仍跟随会话模型',
        incomplete: '指定模型时，提供方与模型需同时填写',
        chainKept: '含候选链（{n} 个候选，按序探测）：此时提供方 / 模型不生效，本面板不编辑候选链',
        domains: { 'yx-backend': '后端工程', 'yx-frontend': '前端工程', 'yx-docs': '文档与交付' },
        save: '保存',
        saving: '保存中…',
        saved: '已保存，预设已按新路由重新注册',
        saveRejected: '保存被拒绝：配置可能已在别处修改或值不合法，请核对后重试',
        saveFailed: '保存失败：',
        dirtyHint: '有未保存的修改',
        loading: '正在读取配置…',
        readonly: '当前配置只读（宿主未开放写入）',
        unavailable: '套件配置暂不可用：请在「插件」中确认 Yushe agent kit 已启用',
      },
      en: {
        settingsNav: 'Yushe kit',
        sectionTitle: 'Yushe kit',
        sectionDesc: 'Whole-kit configuration: the default model of the generic subagent and the model each domain line uses (backend / frontend / docs). Edit, then save; saves go live immediately.',
        tabGeneral: 'General',
        tabPresets: 'Agent presets',
        noRoutes: 'No domain lines',
        summary: 'Model routes: the generic subagent default and the model each domain line uses (backend / frontend / docs)',
        routeTitle: 'Yushe kit · configuration',
        routeDesc: 'Model routes of the domain subagents. Save to apply; saves go live immediately.',
        rowTitle: 'Yushe kit · configuration',
        rowDesc: 'Model routes of the domain subagents. Save to apply; saves go live immediately.',
        rules: 'A model missing from the Host catalog (removed later, for example) makes the route fall back to following the session model.',
        catalogLoading: 'Loading the model catalog…',
        catalogEmpty: 'The model catalog is empty: add or discover models under Models',
        catalogFailed: 'The model catalog could not be read; type the provider and model instead: ',
        retry: 'Retry',
        notListedSuffix: ' (not in the current model catalog)',
        searchModels: 'Search models',
        clearSearch: 'Clear search',
        pickModel: 'Choose a model',
        noMatch: 'No matching model',
        filterAgents: 'Filter agent presets',
        clearFilter: 'Clear filter',
        agentCount: '{m} of {n} agents',
        noMatchAgents: 'No agent preset matches; try another keyword',
        incompleteHidden: ' (a filtered-out agent is incomplete)',
        presetBroken: 'Preset failed to activate: ',
        fallback: 'Generic default',
        fallbackHint: 'Used by the generic subagent unless it picks a model itself',
        inherit: 'Follow session model',
        inheritHint: 'Name no model; follow the model of the session that spawns',
        provider: 'Provider',
        model: 'Model',
        enabled: 'Enabled',
        enabledHint: 'When off, the line leaves the lead preset\'s delegation tools',
        emptyRoute: 'Falls back to the session model while left blank',
        incomplete: 'A named route needs both the provider and the model',
        chainKept: 'Has a candidate chain ({n} candidates, probed in order): provider / model stay unused, and this panel does not edit the chain',
        domains: { 'yx-backend': 'Backend', 'yx-frontend': 'Frontend', 'yx-docs': 'Docs' },
        save: 'Save',
        saving: 'Saving…',
        saved: 'Saved; presets re-registered with the new routes',
        saveRejected: 'Save refused: the config may have changed elsewhere or is invalid; check it and retry',
        saveFailed: 'Save failed: ',
        dirtyHint: 'Unsaved changes',
        loading: 'Loading configuration…',
        readonly: 'Configuration is read-only (host refused writes)',
        unavailable: 'Kit configuration is unavailable: check that Yushe agent kit is enabled under Plugins',
      },
    }

    /** 样式只用主题 token（带回退值）与原生元素；尺寸、圆角、配色对照宿主
     * 设置表单的输入框与保存按钮，随宿主明暗主题走。 */
    const MENU_FILL = 'var(--dsw-menu-surface-fill, var(--dsw-alias-bg-layer-3, #fff))'
    /** 同一材质色叠三层（连同底色共四层）：0.64 ~ 0.7 的单层不透明度叠出 0.99。 */
    const MENU_FILL_3 = `linear-gradient(${MENU_FILL}, ${MENU_FILL}), linear-gradient(${MENU_FILL}, ${MENU_FILL}), linear-gradient(${MENU_FILL}, ${MENU_FILL})`
    const css = {
      panel: { display: 'grid', gap: 12, padding: '4px 0', maxWidth: 720 },
      title: { margin: 0, fontSize: 18, fontWeight: 600, color: 'var(--dsw-alias-label-primary, inherit)' },
      cardTitle: { margin: 0, fontSize: 14, fontWeight: 600, color: 'var(--dsw-alias-label-primary, inherit)' },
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
      // Agent 卡片：能放得下就一行两张（设置面板的内容列约 564px），窄容器自动退回一张
      stack: { display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fill, minmax(252px, 1fr))' },
      card: {
        display: 'flex', flexDirection: 'column', gap: 8, padding: 12,
        border: '1px solid var(--dsw-alias-border-l3, rgba(128,128,128,.25))',
        borderRadius: 'var(--dsw-radius-md, 8px)',
        background: 'var(--dsw-alias-bg-layer-2, transparent)',
      },
      cardHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
      cardTitle: { fontSize: 14, fontWeight: 600, lineHeight: 1.5, color: 'var(--dsw-alias-label-primary, inherit)' },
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
      status: { margin: 0, fontSize: 13, color: 'var(--dsw-alias-label-secondary, inherit)' },
      hint: { margin: 0, fontSize: 12, lineHeight: 1.6, color: 'var(--dsw-alias-label-tertiary, inherit)' },
      error: { margin: 0, fontSize: 13, color: 'var(--dsw-alias-label-error, inherit)' },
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

    /** 行配置快照 {presets:{fallback,routes}} 里取出编辑面板操作的节。 */
    const sectionOf = value => {
      const section = value?.presets
      return section !== null && typeof section === 'object' ? section : undefined
    }
    /** 候选链非空时原样透传（本面板不编辑它，但不能在保存时丢掉）。 */
    const chainOf = route => (Array.isArray(route?.candidates) && route.candidates.length > 0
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
    const cloneAll = section => ({
      fallback: withChain(section?.fallback, {
        provider: section?.fallback?.provider ?? '',
        model: section?.fallback?.model ?? '',
      }),
      routes: Array.isArray(section?.routes) ? section.routes.map(cloneRoute) : [],
    })
    const sameChain = (a, b) => JSON.stringify(a?.candidates ?? []) === JSON.stringify(b?.candidates ?? [])
    const sameRoute = (a, b) => (follows(a) && follows(b))
      || (a.provider === b.provider && a.model === b.model)
    const routesEqual = (a, b) =>
      a.length === b.length && a.every((route, i) => {
        const other = b[i]
        return route.tool === other.tool && route.preset === other.preset
          && sameRoute(route, other) && route.enabled === other.enabled && sameChain(route, other)
      })
    const allEqual = (a, b) =>
      sameRoute(a.fallback, b.fallback) && sameChain(a.fallback, b.fallback) && routesEqual(a.routes, b.routes)

    const h = React.createElement
    const statusLine = (text, style, role) => h('p', { style: style ?? css.status, role }, text)

    /**
     * 各入口的未保存草稿：切换设置导航或关闭面板会卸载组件，草稿留在内存
     * 里，回来时服务端值没变就接着编辑；服务端值变了则作废。
     */
    const drafts = new Map()
    /** 最后看的页签与页签 id 序号：切换设置导航或关闭面板后再回来，停在原页。 */
    let lastTab = 'general'
    let tabSeq = 0
    const restore = (key, base) => {
      const kept = drafts.get(key)
      return kept !== undefined && allEqual(kept.base, base) ? kept : { base, draft: base }
    }
    const remember = (key, state) => {
      if (allEqual(state.base, state.draft)) drafts.delete(key)
      else drafts.set(key, state)
    }

    /** 选择框里「跟随会话模型」这一项的值。目录项的值是不透明序号：选中后
     * 只按序号查回 provider / model，绝不从值里解析（model id 里可能有任何字符）。 */
    const INHERIT_KEY = 'inherit'

    /**
     * 一个"读一次、可刷新"的宿主数据源（模型目录、预设名册共用）：按宿主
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
        listeners: new Set(),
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
    const useStore = store => useSyncExternalStore(
      listener => store.subscribe(listener),
      () => store.getSnapshot(),
      () => store.getSnapshot(),
    )

    /**
     * 一次保存的两条路径操作：兜底路由与专线表整节写入。官方设置通道按路径
     * 校验 volatile 声明，两条路径都落在 volatile 字段内。
     */
    const routeOps = draft => [
      { op: 'set', path: ['presets', 'fallback'], value: draft.fallback },
      { op: 'set', path: ['presets', 'routes'], value: draft.routes },
    ]

    /**
     * 表单快照 → 编辑面板入参。loading 只表示通道尚未应答；其余拿不到值的
     * 情形（行未激活、schema 不接受、通道缺席）都按"不可用"呈现。
     */
    const fromSnapshot = snapshot => ({
      section: snapshot?.status === 'ready' ? sectionOf(snapshot.value) : undefined,
      loading: snapshot?.status === 'loading',
      writable: snapshot?.writable !== false,
    })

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
    function RouteFields({ value, name, onChange, disabled, chained, t }) {
      const [local, setLocal] = useState(() => ({ mode: follows(value) ? 'follow' : 'custom', provider: value.provider, model: value.model }))
      // 配置变了（保存回写或别处修改）就按新值重判；本地编辑期间保持所选模式
      const mode = chained ? 'custom'
        : local.provider === value.provider && local.model === value.model ? local.mode
          : (follows(value) ? 'follow' : 'custom')
      const edit = (next, nextMode) => {
        setLocal({ mode: nextMode, provider: next.provider, model: next.model })
        onChange(next)
      }
      // 有候选链时提供方 / 模型不生效：只展示，锁定
      const off = disabled || chained
      const field = (key, prop) => h('label', { style: css.row },
        h('span', { style: css.label }, t(key)),
        h('input', {
          type: 'text', style: off ? { ...css.input, opacity: 0.55 } : css.input,
          value: value[prop], disabled: off, spellCheck: false, 'aria-label': `${name} ${t(key)}`,
          onChange: e => edit({ provider: value.provider, model: value.model, [prop]: e.target.value }, mode),
        }),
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
    const { createPortal } = require('react-dom')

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
    function Combobox({ value, options, onPick, disabled, name, note, t }) {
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
        let frame = 0
        const relocate = () => {
          frame = 0
          const box = boxRef.current
          if (box === null) return
          const next = measureAnchor(box)
          // 落点没变就不重渲染
          setAnchor(previous => (previous !== null && previous.left === next.left && previous.top === next.top
            && previous.width === next.width && previous.list === next.list ? previous : next))
        }
        const schedule = event => {
          if (event !== undefined && event.type === 'scroll' && popoverRef.current?.contains(event.target)) return
          if (frame === 0) frame = nextFrame(relocate)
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
          style: disabled ? { ...css.trigger, opacity: 0.55 } : css.trigger,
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
    function ModelPicker({ value, name, onChange, disabled, chained, t }) {
      const snapshot = useStore(catalog)
      useEffect(() => { catalog.load() }, [])

      if (catalog.source === null || snapshot.status === 'error') {
        return h('div', { style: css.fields },
          snapshot.status === 'error' && h('p', { style: css.error, role: 'alert' },
            t('catalogFailed'), snapshot.error,
            h('button', { type: 'button', style: css.linkBtn, onClick: () => catalog.load() }, t('retry'))),
          h(RouteFields, { value, name, onChange, disabled, chained, t }),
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

    /**
     * 共享的路由表编辑面板：值 / 保存由三个数据通道各自提供。
     * @param cacheKey 草稿缓存键（一个入口一份，三个入口互不串）。
     * @param section 服务端当前值（{fallback,routes}，plain）；undefined 表示
     *   尚未拿到（见 loading）。
     * @param loading 通道尚未应答时为 true（其余无值情形显示"不可用"）。
     * @param writable false 时禁用编辑与保存。
     * @param save(draft) 保存实现；抛错或返回 false 判为失败。
     * @param heading 标题层级：设置节 h2，卡片 / 行配置页 h4（与宿主同刻度）。
     */
    function RouteEditor({ cacheKey, section, loading, writable, save, t, title, desc, heading = 'h4' }) {
      // state 只在用户编辑后存在：服务端内容没变就沿用（哪怕只换了引用，
      // 例如镜像重读），变了则回到服务端值，或恢复同一服务端值上的草稿。
      const base = section === undefined ? null : cloneAll(section)
      const [state, setState] = useState(null)
      const [status, setStatus] = useState({ kind: 'idle' })
      const [tab, setTab] = useState(() => lastTab)
      const [tabId] = useState(() => `yushe-agent-kit-tabs-${++tabSeq}`)
      const [agentFilter, setAgentFilter] = useState('')
      const tabsRef = useRef(null)
      const view = base === null ? null
        : (state !== null && allEqual(state.base, base) ? state : restore(cacheKey, base))
      const rosterSnapshot = useStore(roster)
      useEffect(() => { roster.load() }, [])
      // 页签栏还没挂上（加载中 / 不可用）时不量
      const tabsMounted = view !== null

      useLayoutEffect(() => { placePill(tabsRef.current) }, [tab, tabsMounted])
      // 轨道或页签的尺寸变了（字体到位、容器变宽变窄、窄到换行）重量一次
      useLayoutEffect(() => {
        const group = tabsRef.current
        if (group === null || typeof ResizeObserver === 'undefined') return undefined
        const observer = new ResizeObserver(() => { placePill(group) })
        observer.observe(group)
        for (const item of Array.from(group.children)) observer.observe(item)
        return () => { observer.disconnect() }
      }, [tabsMounted])

      useEffect(() => {
        // 服务端值变了：同一入口上基于旧值的草稿作废
        if (base === null) return
        const kept = drafts.get(cacheKey)
        if (kept !== undefined && !allEqual(kept.base, base)) drafts.delete(cacheKey)
      }, [cacheKey, section])

      const patch = change => {
        setStatus({ kind: 'idle' })
        setState(previous => {
          const current = previous !== null && allEqual(previous.base, base) ? previous : view
          const next = { base: current.base, draft: change(current.draft) }
          remember(cacheKey, next)
          return next
        })
      }
      const dirty = view !== null && !allEqual(view.base, view.draft)
      const incomplete = view !== null && (isIncomplete(view.draft.fallback) || view.draft.routes.some(isIncomplete))
      // 只读，或保存进行中（此时的新输入会被保存后的回写覆盖）：锁定编辑
      const locked = writable === false || status.kind === 'saving'

      const commit = useCallback(async () => {
        if (view === null || !dirty) return
        setStatus({ kind: 'saving' })
        try {
          const ok = await save(cloneAll(view.draft))
          setStatus(ok ? { kind: 'saved' } : { kind: 'rejected' })
        } catch (error) {
          setStatus({ kind: 'error', message: error instanceof Error ? error.message : String(error) })
        }
      }, [save, dirty, view])

      if (view === null) return statusLine(loading ? t('loading') : t('unavailable'), css.status, 'status')
      const draft = view.draft
      const chainNote = route => (chainOf(route) === undefined
        ? null
        : statusLine(t('chainKept').replace('{n}', String(route.candidates.length)), css.hint))
      const domains = t('domains')
      // 每页各自标记未保存的修改：在另一页改了什么，页签上看得见
      const generalDirty = !sameRoute(draft.fallback, view.base.fallback) || !sameChain(draft.fallback, view.base.fallback)
      const presetsDirty = !routesEqual(draft.routes, view.base.routes)

      const selectTab = next => { lastTab = next; setTab(next) }
      const tabs = [
        { key: 'general', label: t('tabGeneral'), marked: generalDirty },
        { key: 'presets', label: t('tabPresets'), marked: presetsDirty },
      ]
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
        buttons[next]?.focus()
      }
      const picker = (route, name, apply) => h(ModelPicker, {
        value: route, name, t, disabled: locked, chained: chainOf(route) !== undefined, onChange: apply,
      })

      const general = h('div', { style: css.block, role: 'group', 'aria-label': t('fallback') },
        h('div', { style: css.head },
          h('span', { style: { ...css.badge, fontWeight: 600 } }, t('fallback')),
        ),
        picker(draft.fallback, t('fallback'),
          next => patch(current => ({ ...current, fallback: { ...current.fallback, ...next } }))),
        statusLine(t('fallbackHint'), css.hint),
        chainNote(draft.fallback),
      )
      // Agent 卡片的筛选：按名称、预设 id、专线工具名、简介匹配，即时生效。
      // 只影响显示、不动草稿（保存的是整张路由表）；切页后回来筛选还在，
      // 关掉面板再打开则清空。
      const agentNeedle = agentFilter.trim().toLowerCase()
      const cards = draft.routes.map((route, i) => {
        // 一个 Agent 一张卡片：标题与简介取自预设名册，名册不可用时回退到标识
        const label = labelOf(route, i)
        const meta = rosterSnapshot.rows.find(row => row.id === route.preset)
        const title = meta?.name ?? domains?.[route.preset] ?? label
        return {
          route, i, meta, title,
          search: `${title} ${label} ${route.tool ?? ''} ${meta?.description ?? ''}`.toLowerCase(),
        }
      })
      const shownCards = agentNeedle === '' ? cards : cards.filter(card => card.search.includes(agentNeedle))
      // 未填全的 Agent 被筛选挡在视线外时，保存栏点明，免得保存被拦却找不到原因
      const incompleteHidden = agentNeedle !== ''
        && cards.some(card => isIncomplete(card.route) && !shownCards.includes(card))

      const presets = draft.routes.length === 0
        ? statusLine(t('noRoutes'), css.hint)
        : h('div', { style: css.tabBody },
          h('div', { style: css.toolbar },
            h('input', {
              type: 'text', role: 'searchbox', value: agentFilter, placeholder: t('filterAgents'),
              spellCheck: false, style: css.filter, 'aria-label': t('filterAgents'),
              onChange: e => setAgentFilter(e.target.value),
              onKeyDown: event => {
                // 有筛选词时 Escape 先清空筛选，不关设置面板；组字期间的 Escape 是取消输入
                if (event.key !== 'Escape' || agentFilter === '' || event.nativeEvent?.isComposing) return
                event.preventDefault()
                event.stopPropagation()
                setAgentFilter('')
              },
            }),
            agentFilter === '' ? null : h('button', {
              type: 'button', style: { ...css.linkBtn, margin: 0 }, onClick: () => setAgentFilter(''),
            }, t('clearFilter')),
            agentNeedle === '' ? null : statusLine(
              t('agentCount').replace('{m}', String(shownCards.length)).replace('{n}', String(cards.length)), css.hint, 'status'),
          ),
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
                      type: 'checkbox', checked: route.enabled, disabled: locked, title: t('enabledHint'),
                      onChange: e => patch(current => ({
                        ...current,
                        routes: current.routes.map((r, j) => (j === i ? { ...r, enabled: e.target.checked } : r)),
                      })),
                    }),
                    t('enabled')),
                ),
                meta?.description === undefined ? null : h('p', { style: css.desc }, meta.description),
                typeof meta?.broken === 'string' && meta.broken !== ''
                  ? statusLine(t('presetBroken') + meta.broken.split('\n')[0], css.error, 'alert')
                  : null,
                h('div', { style: css.cardPicker },
                  picker(route, title, next => patch(current => ({
                    ...current,
                    routes: current.routes.map((r, j) => (j === i ? { ...r, ...next } : r)),
                  })))),
                chainNote(route),
              ))),
        )

      // 顺序：保存中不重复按钮文字 → 被拒绝 / 失败（下一次编辑即清掉）→
      // 未填全 → 有未保存的修改 → 已保存（服务端若没回到草稿的值，脏状态优先）。
      const saveLine = status.kind === 'saving' ? ''
        : status.kind === 'rejected' ? t('saveRejected')
          : status.kind === 'error' ? t('saveFailed') + status.message
            : incomplete ? t('incomplete') + (incompleteHidden ? t('incompleteHidden') : '')
              : dirty ? t('dirtyHint')
                : status.kind === 'saved' ? t('saved') : ''
      return h('div', { style: css.panel },
        h('style', { 'data-yak': 'tabs' }, TAB_CSS),
        h(heading, { style: heading === 'h2' ? css.title : css.cardTitle }, title),
        h('p', { style: css.desc }, desc),
        h('div', {
          ref: tabsRef, className: TAB_CLASS.tabs, role: 'tablist', 'aria-label': title, onKeyDown: onTabKeyDown,
        }, tabs.map(({ key, label, marked }) => h('button', {
          key, type: 'button', role: 'tab', id: `${tabId}-${key}`, className: TAB_CLASS.tab,
          'aria-selected': tab === key, 'aria-controls': `${tabId}-panel`,
          'data-active': tab === key ? 'true' : undefined,
          tabIndex: tab === key ? 0 : -1,
          onClick: () => selectTab(key),
        }, h('span', { className: TAB_CLASS.label, 'data-marked': marked ? 'true' : undefined }, label,
          // 本页有未保存的修改：文字后一枚圆点，不占布局（出现时文字不跳）
          marked ? h('span', { style: css.hidden }, `（${t('dirtyHint')}）`) : null)))),
        h('div', { role: 'tabpanel', id: `${tabId}-panel`, 'aria-labelledby': `${tabId}-${tab}` },
          tab === 'general' ? general : presets),
        h('p', { style: css.hint }, t('rules')),
        writable === false && statusLine(t('readonly'), css.status, 'status'),
        h('div', { style: css.actions },
          h('button', {
            type: 'button',
            style: { ...css.saveBtn, ...(dirty && !incomplete && writable !== false ? {} : { opacity: 0.5, cursor: 'default' }) },
            disabled: !dirty || incomplete || writable === false || status.kind === 'saving',
            onClick: commit,
          }, status.kind === 'saving' ? t('saving') : t('save')),
          saveLine === '' ? null : statusLine(saveLine,
            status.kind === 'rejected' || status.kind === 'error' || incomplete ? css.error : css.status,
            status.kind === 'rejected' || status.kind === 'error' ? 'alert' : 'status'),
        ),
      )
    }

    /** A 通道：详情页卡片（bundle 座位），数据走自建 route。 */
    function RoutePanel(props) {
      const t = props.t ?? (key => key)
      const [snapshot, setSnapshot] = useState({ status: 'loading', writable: true })

      useEffect(() => {
        let live = true
        fetch(ROUTE)
          .then(response => (response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`))))
          .then(body => { if (live) setSnapshot({ status: 'ready', value: body, writable: true }) })
          .catch(() => { if (live) setSnapshot({ status: 'unavailable', writable: false }) })
        return () => { live = false }
      }, [])

      const save = useCallback(async draft => {
        const response = await fetch(ROUTE, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ presets: draft }),
        })
        if (!response.ok) {
          const detail = await response.json().catch(() => undefined)
          throw new Error(typeof detail?.error === 'string' ? detail.error : `HTTP ${response.status}`)
        }
        setSnapshot({ status: 'ready', value: await response.json(), writable: true })
        return true
      }, [])

      const { section, loading, writable } = fromSnapshot(snapshot)
      return h(RouteEditor, {
        cacheKey: 'bundle', section, loading, writable, save, t, heading: 'h4',
        title: t('routeTitle'), desc: t('routeDesc'),
      })
    }

    /** 行详情页要的是一句话描述（summary）或整页表单（page）。 */
    function RowPanel(props) {
      return props.view === 'summary'
        ? (props.t ?? (key => key))('summary')
        : h(RowPage, props)
    }

    /** B 通道：行配置页（row 座位），配置中心行与预设行共用。数据订阅
     *  configForms 活表单（pet 模式）——页面注入的 state 只是渲染时的一帧，
     *  保存后不会自己更新。配置中心行未激活时它的 namespace 不被服务，表单
     *  自己就是"不可用"，页面据此显示不可用；激活后自动就绪。 */
    function RowPage(props) {
      const t = props.t ?? (key => key)
      const form = props.live
      const snapshot = useForm(form)
      const { section, loading, writable } = fromSnapshot(snapshot)

      const save = useCallback(async draft => await form.mutate(routeOps(draft), snapshot.revision), [form, snapshot.revision])

      return h(RouteEditor, {
        cacheKey: 'row', section, loading, writable, save, t, heading: 'h4',
        title: t('rowTitle'), desc: t('rowDesc'),
      })
    }

    /** C 通道：设置面板的 kit 顶级导航节（settings.section 座位）。 */
    function SettingsSection(props) {
      const { form, t = key => key } = props
      const snapshot = useForm(form)
      const { section, loading, writable } = fromSnapshot(snapshot)

      const save = useCallback(
        async draft => await form.mutate(routeOps(draft), snapshot.revision),
        [form, snapshot.revision],
      )

      return h(RouteEditor, {
        cacheKey: 'settings', section, loading, writable, save, t, heading: 'h2',
        title: t('sectionTitle'), desc: t('sectionDesc'),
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

        // 语言服务可选：缺失时回退浏览器语言。
        const localeRef = { current: null }
        ctx.inject(['locale'], (scope) => {
          localeRef.current = scope.locale
          if (typeof scope.effect === 'function') {
            scope.effect(() => () => { localeRef.current = null }, 'yushe-agent-kit: locale handle')
          }
        })

        ctx.inject(['slots'], (scope) => {
          const slots = scope.slots
          const lang = () => {
            const active = localeRef.current?.getSnapshot?.().active
            return typeof active === 'string' && active.toLowerCase().startsWith('zh') ? 'zh' : 'en'
          }
          const t = key => DICTS[lang()]?.[key] ?? key

          // B + C 通道：行配置页（配置中心行、预设行各一个"配置"按钮，同一份
          // 配置）与设置面板的 kit 节。三者都读写 configForms 活表单（pet
          // 模式）：配置中心行未激活时显示不可用，激活后自动就绪。
          ctx.inject(['configForms'], (formsScope) => {
            try {
              const form = formsScope.configForms.get(CONFIG_ROW_ID)
              slots.inject('plugins.row.config', function* () {
                for (const key of ROW_KEYS) {
                  yield slots.register(
                    { name: 'plugins.row.config', key, locale: NS },
                    props => h(RowPanel, { ...props, live: form, t }),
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
            } catch { /* configForms 不可用：两个入口缺席 */ }
          })

          // 模型目录：与对话里的模型选择器同源（`remote.session.modelCatalog()`）。
          // `remote.session` 命名空间与本插件并列装配，官方做法是在使用时经
          // scoped inject 取；取不到时选择框退回手填，三个入口不受影响。
          ctx.inject(['remote', 'remote.session'], (scope) => {
            let session
            try { session = scope.remote?.session } catch { session = undefined }
            if (session === undefined || typeof session.modelCatalog !== 'function') return
            catalog.attach({
              read: () => session.modelCatalog(),
              project: value => ({ groups: value?.groups ?? [], failures: value?.failures ?? [] }),
            })
            const offs = []
            for (const event of ['llm/adapters-updated', 'llm/models-updated', 'settings/document-updated']) {
              try { offs.push(scope.remote.$on(event, () => catalog.refresh())) } catch { /* 该事件未转发 */ }
            }
            if (typeof ctx.on === 'function') ctx.on('connection/reset', () => catalog.reset())
            if (typeof scope.effect === 'function') {
              scope.effect(() => () => { for (const off of offs) off(); catalog.detach() }, 'yushe-agent-kit: model catalog')
            }
          })

          // 预设名册：Agent 卡片的名称与简介取自已注册的预设，与预设定义同源。
          // 同样在使用时经 scoped inject 取；取不到时卡片只显示标识。
          ctx.inject(['remote', 'remote.agentPresets'], (scope) => {
            let presets
            try { presets = scope.remote?.agentPresets } catch { presets = undefined }
            if (presets === undefined || typeof presets.list !== 'function') return
            roster.attach({ read: () => presets.list(), project: value => ({ rows: value?.presets ?? [] }) })
            const offs = []
            try { offs.push(scope.remote.$on('settings/document-updated', () => roster.refresh())) } catch { /* 该事件未转发 */ }
            if (typeof ctx.on === 'function') ctx.on('connection/reset', () => roster.reset())
            if (typeof scope.effect === 'function') {
              scope.effect(() => () => { for (const off of offs) off(); roster.detach() }, 'yushe-agent-kit: preset roster')
            }
          })

          // A 通道：详情页卡片。先探测自建 route（404 = 配置中心行禁用或非
          // web profile），只有 route 在场才挂卡片。
          fetch(ROUTE)
            .then(response => {
              if (response.status === 404) return
              slots.inject('plugins.bundle.config', function* () {
                yield slots.register(
                  { name: 'plugins.bundle.config', key: BUNDLE_NAME, locale: NS },
                  props => h(RoutePanel, { ...props, t }),
                )
              })
            })
            .catch(() => {})
        })
      },
    }
  },
})
