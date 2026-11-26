/**
 * yushe-agent-kit 浏览器半：统一配置的三个入口（数据同源，均为配置中心行
 * `yushe-agent-kit` 的 volatile Config）。
 *
 * - `settings.section`（id = 行 id）：设置面板里的 kit 顶级导航节，读写走
 *   官方 configForms 服务（volatile 设置通道，pet 同款）。
 * - `plugins.row.config`（key = 包名#行 id）：配置中心行"配置"按钮打开的
 *   行配置页，同样订阅 configForms 活表单。
 * - `plugins.bundle.config`（key = 包名）：插件详情页卡片，读写走宿主半自
 *   建的 `/yushe-agent-kit/config` route（POST 经 configEditor 官方写通道，
 *   modsearch 同款）；仅 route 探测成功后挂载。
 *
 * 三条通道写入同一份 volatile 配置：保存即热更新（无行重启），配置中心行
 * 监听 settings / loader 事件广播 kitConfig 快照，预设行据此重新注册。
 *
 * 模型用下拉选择：第一项「跟随会话模型」，其余按提供方分组，数据与对话
 * 里的模型选择器、官方子智能体设置卡片同源（`remote.session.modelCatalog`）。
 * 该 remote 命名空间与本插件并列装配，所以经 scoped inject 在使用时才取；
 * 取不到时退回手填提供方 / 模型。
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
    const { useCallback, useEffect, useState, useSyncExternalStore } = React

    /** 本 bundle 的 npm 包名：详情页卡片座位按它分发。 */
    const BUNDLE_NAME = '@leiax00/yushe-agent-kit'
    /** 配置中心行（包根行）的行 id，也是 settings 的 namespace。 */
    const CONFIG_ROW_ID = 'yushe-agent-kit'
    /** 行级配置座位 key：`<包名>#<行 id>`。 */
    const ROW_KEY = `${BUNDLE_NAME}#${CONFIG_ROW_ID}`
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
        notListed: '{route}（不在当前模型目录中）',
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
        notListed: '{route} (not in the current model catalog)',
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
    const css = {
      panel: { display: 'grid', gap: 12, padding: '4px 0', maxWidth: 720 },
      title: { margin: 0, fontSize: 18, fontWeight: 600, color: 'var(--dsw-alias-label-primary, inherit)' },
      cardTitle: { margin: 0, fontSize: 14, fontWeight: 600, color: 'var(--dsw-alias-label-primary, inherit)' },
      desc: { margin: 0, fontSize: 13, lineHeight: 1.6, color: 'var(--dsw-alias-label-tertiary, inherit)' },
      block: { display: 'grid', gap: 8, padding: '12px 0' },
      blockDivided: {
        display: 'grid', gap: 8, padding: '12px 0',
        borderTop: '1px solid var(--dsw-alias-border-l3, rgba(128,128,128,.25))',
      },
      tabs: { display: 'flex', gap: 4, borderBottom: '1px solid var(--dsw-alias-border-l3, rgba(128,128,128,.25))' },
      tab: {
        appearance: 'none', font: 'inherit', fontSize: 13, lineHeight: 1.5, padding: '6px 10px', cursor: 'pointer',
        border: 'none', borderBottom: '2px solid transparent', marginBottom: -1,
        background: 'transparent', color: 'var(--dsw-alias-label-tertiary, inherit)',
      },
      tabActive: { color: 'var(--dsw-alias-label-primary, inherit)', borderBottomColor: 'var(--dsw-alias-label-primary, currentColor)', fontWeight: 600 },
      dot: { marginLeft: 6, fontSize: 10, lineHeight: 1 },
      hidden: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' },
      linkBtn: {
        appearance: 'none', font: 'inherit', fontSize: 13, padding: 0, margin: '0 0 0 8px', cursor: 'pointer',
        border: 'none', background: 'none', textDecoration: 'underline',
        color: 'var(--dsw-alias-label-primary, currentColor)',
      },
      head: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 13, color: 'var(--dsw-alias-label-primary, inherit)' },
      fields: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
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
        font: 'inherit', fontSize: 13, lineHeight: 1.5, color: 'var(--dsw-alias-label-primary, inherit)',
      },
      select: {
        height: 34, boxSizing: 'border-box', flex: '1 1 240px', minWidth: 240, maxWidth: 420, padding: '0 12px',
        border: '0.5px solid var(--dsw-alias-border-l4, rgba(128,128,128,.4))',
        borderRadius: 'var(--dsw-radius-md, 8px)', background: 'var(--dsw-alias-bg-layer-3, transparent)',
        font: 'inherit', fontSize: 13, lineHeight: 1.5, color: 'var(--dsw-alias-label-primary, inherit)', cursor: 'pointer',
      },
      saveBtn: {
        appearance: 'none', font: 'inherit', fontSize: 13, lineHeight: 1.5, padding: '5px 14px',
        borderRadius: 'var(--dsw-radius-md, 8px)', cursor: 'pointer', border: '1px solid transparent',
        background: 'var(--dsw-alias-label-primary, currentColor)', color: 'var(--dsw-alias-bg-layer-3, inherit)',
      },
      actions: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
      status: { margin: 0, fontSize: 13, color: 'var(--dsw-alias-label-secondary, inherit)' },
      hint: { margin: 0, fontSize: 12, lineHeight: 1.6, color: 'var(--dsw-alias-label-tertiary, inherit)' },
      error: { margin: 0, fontSize: 13, color: 'var(--dsw-alias-label-error, inherit)' },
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
     * 宿主模型目录（模块级，三个入口共享）：与对话里的模型选择器、官方
     * 子智能体设置卡片同源——`remote.session.modelCatalog()`。按宿主代际
     * 读取，模型配置变化时刷新（有人在看才重读，否则等下次挂载）。目录
     * 服务不在场时保持 idle，选择框退回手填。
     */
    const catalog = {
      state: { status: 'idle', groups: [], failures: [], error: '' },
      listeners: new Set(),
      source: null,
      inflight: null,
      generation: 0,
      getSnapshot() { return this.state },
      subscribe(listener) {
        this.listeners.add(listener)
        return () => { this.listeners.delete(listener) }
      },
      set(state) {
        this.state = state
        for (const listener of [...this.listeners]) listener()
      },
      attach(source) {
        if (this.source === null) this.source = source
      },
      detach() {
        this.generation += 1
        this.source = null
        this.inflight = null
        this.set({ status: 'idle', groups: [], failures: [], error: '' })
      },
      /** 读目录；`force` 用于刷新（读的过程中保留上一份目录可用）。 */
      async load(force = false) {
        if (this.source === null || (!force && this.state.status === 'ready')) return undefined
        if (this.inflight !== null) return this.inflight
        const generation = this.generation
        this.set({ ...this.state, status: 'loading', error: '' })
        this.inflight = (async () => {
          try {
            const response = await this.source.modelCatalog()
            if (generation !== this.generation) return
            if (response.ok) {
              this.set({ status: 'ready', groups: response.value?.groups ?? [], failures: response.value?.failures ?? [], error: '' })
            } else {
              this.set({ ...this.state, status: 'error', error: `${response.error?.code ?? ''} ${response.error?.message ?? ''}`.trim() })
            }
          } catch (error) {
            if (generation !== this.generation) return
            this.set({ ...this.state, status: 'error', error: error instanceof Error ? error.message : String(error) })
          } finally {
            if (generation === this.generation) this.inflight = null
          }
        })()
        return this.inflight
      },
      /** 模型配置变了：有人在看就重读，否则标记过期，下次挂载再读。 */
      refresh() {
        if (this.listeners.size > 0) return this.load(true)
        this.set({ ...this.state, status: 'idle' })
      },
      /** 换了宿主代际（重连）：目录值作废后重读。 */
      reset() {
        this.generation += 1
        this.inflight = null
        this.set({ status: 'idle', groups: [], failures: [], error: '' })
        if (this.listeners.size > 0) return this.load(true)
      },
    }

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
        mode === 'follow' ? null : h('span', { style: css.row },
          field('provider', 'provider'),
          field('model', 'model'),
          !disabled && !chained && follows(value) && h('span', { style: css.hint }, t('emptyRoute')),
        ),
      )
    }

    /**
     * 一条路由的模型选择框：第一项「跟随会话模型」，其余按提供方分组，
     * 与对话里的模型选择器同源。配置里的路由不在目录中（已下线，或目录
     * 还没读到）时补一项原样显示，不会被悄悄改掉。目录服务不在场或读取
     * 失败时退回手填（失败可重试）。
     */
    function ModelPicker({ value, name, onChange, disabled, chained, t }) {
      const snapshot = useSyncExternalStore(
        listener => catalog.subscribe(listener),
        () => catalog.getSnapshot(),
        () => catalog.getSnapshot(),
      )
      useEffect(() => { catalog.load() }, [])

      if (catalog.source === null || snapshot.status === 'error') {
        return h('div', { style: css.fields },
          snapshot.status === 'error' && h('p', { style: css.error, role: 'alert' },
            t('catalogFailed'), snapshot.error,
            h('button', { type: 'button', style: css.linkBtn, onClick: () => catalog.load() }, t('retry'))),
          h(RouteFields, { value, name, onChange, disabled, chained, t }),
        )
      }

      const listed = new Map()
      let currentKey = null
      const groups = []
      for (const group of snapshot.groups ?? []) {
        const options = (group.models ?? []).map(model => {
          const key = `m${listed.size}`
          listed.set(key, { provider: group.id, model: model.id })
          if (group.id === value.provider && model.id === value.model) currentKey = key
          return h('option', { key, value: key }, model.name || model.id)
        })
        if (options.length > 0) groups.push(h('optgroup', { key: group.id, label: group.name || group.id }, options))
      }
      // 配置里的路由不在目录中：以 'current' 这一原样显示的项保持选中
      const concrete = follows(value) ? null : (currentKey ?? 'current')
      const pick = key => {
        if (key === INHERIT_KEY) onChange({ provider: INHERIT, model: '' })
        else if (listed.has(key)) onChange(listed.get(key))
      }
      const notes = []
      if (concrete !== null && !listed.has(concrete)) {
        const route = `${value.provider} / ${value.model}`
        notes.push(h('option', { key: 'current', value: concrete },
          snapshot.status === 'ready' ? t('notListed').replace('{route}', route) : route))
      }
      if (snapshot.status === 'loading') notes.push(h('option', { key: 'loading', disabled: true }, t('catalogLoading')))
      else if (snapshot.status === 'ready' && listed.size === 0) notes.push(h('option', { key: 'empty', disabled: true }, t('catalogEmpty')))
      const off = disabled || chained
      return h('div', { style: css.fields },
        h('select', {
          value: concrete ?? INHERIT_KEY, disabled: off, 'aria-label': `${name} ${t('model')}`,
          style: off ? { ...css.select, opacity: 0.55 } : css.select,
          onChange: e => pick(e.target.value),
        }, [h('option', { value: INHERIT_KEY }, t('inherit')), ...notes, ...groups]),
      )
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
      const view = base === null ? null
        : (state !== null && allEqual(state.base, base) ? state : restore(cacheKey, base))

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
      // 顺序：保存中不重复按钮文字 → 被拒绝 / 失败（下一次编辑即清掉）→
      // 未填全 → 有未保存的修改 → 已保存（服务端若没回到草稿的值，脏状态优先）。
      const saveLine = status.kind === 'saving' ? ''
        : status.kind === 'rejected' ? t('saveRejected')
          : status.kind === 'error' ? t('saveFailed') + status.message
            : incomplete ? t('incomplete')
              : dirty ? t('dirtyHint')
                : status.kind === 'saved' ? t('saved') : ''
      const chainNote = route => (chainOf(route) === undefined
        ? null
        : statusLine(t('chainKept').replace('{n}', String(route.candidates.length)), css.hint))
      const domains = t('domains')

      const selectTab = next => { lastTab = next; setTab(next) }
      const tabButton = (key, label, marked) => h('button', {
        key, type: 'button', role: 'tab', id: `${tabId}-${key}`, 'aria-selected': tab === key,
        'aria-controls': `${tabId}-panel`, tabIndex: tab === key ? 0 : -1,
        style: { ...css.tab, ...(tab === key ? css.tabActive : {}) },
        onClick: () => selectTab(key),
        onKeyDown: event => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
          const next = tab === 'general' ? 'presets' : 'general'
          event.preventDefault()
          selectTab(next)
          document.getElementById(`${tabId}-${next}`)?.focus()
        },
      }, label, marked ? h(React.Fragment, null,
        h('span', { style: css.dot, 'aria-hidden': 'true' }, '●'),
        h('span', { style: css.hidden }, `（${t('dirtyHint')}）`)) : null)
      const picker = (route, name, apply) => h(ModelPicker, {
        value: route, name, t, disabled: locked, chained: chainOf(route) !== undefined, onChange: apply,
      })

      // 每页各自标记未保存的修改：在另一页改了什么，页签上看得见
      const generalDirty = !sameRoute(draft.fallback, view.base.fallback) || !sameChain(draft.fallback, view.base.fallback)
      const presetsDirty = !routesEqual(draft.routes, view.base.routes)

      const general = h('div', { style: css.block, role: 'group', 'aria-label': t('fallback') },
        h('div', { style: css.head },
          h('span', { style: { ...css.badge, fontWeight: 600 } }, t('fallback')),
        ),
        picker(draft.fallback, t('fallback'),
          next => patch(current => ({ ...current, fallback: { ...current.fallback, ...next } }))),
        statusLine(t('fallbackHint'), css.hint),
        chainNote(draft.fallback),
      )
      const presets = draft.routes.length === 0
        ? statusLine(t('noRoutes'), css.hint)
        : draft.routes.map((route, i) => {
          const label = route.preset || route.tool || `#${i + 1}`
          return h('div', {
            key: `${route.tool}:${i}`, style: i === 0 ? css.block : css.blockDivided,
            role: 'group', 'aria-label': label,
          },
          h('div', { style: css.head },
            h('span', { style: css.badge, title: route.tool }, label),
            domains?.[route.preset] === undefined ? null : h('span', null, domains[route.preset]),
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
          picker(route, label, next => patch(current => ({
            ...current,
            routes: current.routes.map((r, j) => (j === i ? { ...r, ...next } : r)),
          }))),
          chainNote(route),
          )
        })

      return h('div', { style: css.panel },
        h(heading, { style: heading === 'h2' ? css.title : css.cardTitle }, title),
        h('p', { style: css.desc }, desc),
        h('div', { style: css.tabs, role: 'tablist', 'aria-label': title },
          tabButton('general', t('tabGeneral'), generalDirty),
          tabButton('presets', t('tabPresets'), presetsDirty),
        ),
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

    /** B 通道：行配置页（row 座位）。宿主未给出该行的 form（行未激活或
     *  namespace 未被服务）时为不可用；数据订阅 configForms 活表单——
     *  页面注入的 state 只是渲染时的一帧，保存后不会自己更新。 */
    function RowPage(props) {
      const t = props.t ?? (key => key)
      const form = props.form === undefined ? undefined : props.live
      const snapshot = useForm(props.live)
      const served = props.form !== undefined
      const { section, loading, writable } = fromSnapshot(served ? snapshot : { status: 'unavailable', writable: false })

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

          // B + C 通道：配置中心行的行配置页与设置面板的 kit 节。两者都
          // 读写 configForms 活表单（pet 模式）：行未激活时显示不可用，
          // 激活后自动就绪。
          ctx.inject(['configForms'], (formsScope) => {
            try {
              const form = formsScope.configForms.get(CONFIG_ROW_ID)
              slots.inject('plugins.row.config', function* () {
                yield slots.register(
                  { name: 'plugins.row.config', key: ROW_KEY, locale: NS },
                  props => h(RowPanel, { ...props, live: form, t }),
                )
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
            catalog.attach({ modelCatalog: () => session.modelCatalog() })
            const offs = []
            for (const event of ['llm/adapters-updated', 'llm/models-updated', 'settings/document-updated']) {
              try { offs.push(scope.remote.$on(event, () => catalog.refresh())) } catch { /* 该事件未转发 */ }
            }
            if (typeof ctx.on === 'function') ctx.on('connection/reset', () => catalog.reset())
            if (typeof scope.effect === 'function') {
              scope.effect(() => () => { for (const off of offs) off(); catalog.detach() }, 'yushe-agent-kit: model catalog')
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
