/**
 * yushe-agent-kit 浏览器半：统一配置的三个入口（数据同源，均为配置中心行
 * `yushe-agent-kit` 的 volatile Config）。
 *
 * - `settings.section`（id = 行 id）：设置面板里的 kit 顶级导航节，读写走
 *   官方 configForms 服务（volatile 设置通道，pet 同款）。
 * - `plugins.row.config`（key = 包名#行 id）：配置中心行"配置"按钮打开的
 *   行配置页，读写走页面注入的官方 form（browser-view 同款）。
 * - `plugins.bundle.config`（key = 包名）：插件详情页卡片，读写走宿主半自
 *   建的 `/yushe-agent-kit/config` route（POST 经 configEditor 官方写通道，
 *   modsearch 同款）；仅 route 探测成功后挂载。
 *
 * 三条通道写入同一份 volatile 配置：保存即热更新（无行重启），配置中心行
 * 监听 settings 事件广播 kitConfig 快照，预设行据此重新注册。
 *
 * 格式说明：浏览器产物是 DSH 客户端模块加载器的专用格式
 * （`window.__ModuleLoader__.load`），React 等外部依赖由加载器注入，
 * 因此这个文件是手写 JS、不经过 tsc 构建链。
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

    const DICTS = {
      zh: {
        settingsNav: '语枢套件',
        sectionTitle: '语枢套件设置',
        sectionDesc: '整个套件的统一配置：模型路由等；保存即时生效。',
        close: '完成',
        summary: '模型路由：各领域子智能体的 provider/model',
        routeTitle: '语枢套件 · 统一配置（详情页卡片）',
        routeDesc: '自建路由通道：保存写入套件配置，预设按新路由重新注册。',
        rowTitle: '语枢套件 · 统一配置',
        rowDesc: '官方设置通道：字段即存即生效，预设按新路由重新注册。',
        fallback: '兜底路由',
        inherit: '跟随会话模型',
        provider: '提供方',
        model: '模型',
        enabled: '启用',
        save: '保存',
        saving: '保存中…',
        saved: '已保存，预设已按新路由重新注册',
        loading: '正在读取配置…',
        readonly: '当前配置只读（宿主未开放写入）',
        unavailable: '暂无可配置项（配置中心行未激活或配置通道不可用）',
        saveFailed: '保存失败：',
        dirtyHint: '有未保存的修改',
      },
      en: {
        settingsNav: 'Yushe kit',
        sectionTitle: 'Yushe kit settings',
        sectionDesc: 'Whole-kit configuration: model routes and more; saves go live immediately.',
        close: 'Done',
        summary: 'Model routes: provider/model per domain subagent',
        routeTitle: 'Yushe kit · configuration (details card)',
        routeDesc: 'Plugin-owned route: saving writes the kit config and re-registers the presets.',
        rowTitle: 'Yushe kit · configuration',
        rowDesc: 'Official settings channel: fields go live on save; presets re-register with the new routes.',
        fallback: 'Fallback route',
        inherit: 'Follow session model',
        provider: 'Provider',
        model: 'Model',
        enabled: 'Enabled',
        save: 'Save',
        saving: 'Saving…',
        saved: 'Saved; presets re-registered with the new routes',
        loading: 'Loading configuration…',
        readonly: 'Configuration is read-only (host refused writes)',
        unavailable: 'Nothing to configure (config row inactive or channel unavailable)',
        saveFailed: 'Save failed: ',
        dirtyHint: 'Unsaved changes',
      },
    }

    /** 主题变量回退样式，避免依赖具体 token 名。 */
    const css = {
      panel: { display: 'grid', gap: 12, padding: '4px 0' },
      sectionTitle: { fontWeight: 600, fontSize: 14, margin: 0 },
      desc: { margin: 0, fontSize: 12, opacity: 0.75 },
      row: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
      label: { fontSize: 12, opacity: 0.8, minWidth: 56 },
      badge: {
        fontSize: 11, fontFamily: 'var(--dsw-font-mono, ui-monospace, monospace)',
        background: 'var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,.15))',
        borderRadius: 6, padding: '2px 8px',
      },
      input: {
        font: 'inherit', fontSize: 12, minWidth: 96, padding: '4px 8px',
        borderRadius: 6, border: '1px solid var(--dsw-alias-border-l3, rgba(128,128,128,.4))',
        background: 'transparent', color: 'inherit',
      },
      saveBtn: {
        font: 'inherit', fontSize: 12, padding: '5px 14px', borderRadius: 6, cursor: 'pointer',
        border: '1px solid var(--dsw-alias-brand-primary, currentColor)', background: 'transparent', color: 'inherit',
      },
      status: { fontSize: 12, opacity: 0.8 },
      hr: { border: 'none', borderTop: '1px solid var(--dsw-alias-border-l3, rgba(128,128,128,.25))', margin: 0 },
      closeBtn: {
        font: 'inherit', fontSize: 12, padding: '5px 14px', borderRadius: 6, cursor: 'pointer',
        border: '1px solid var(--dsw-alias-border-l3, rgba(128,128,128,.4))', background: 'transparent', color: 'inherit',
        justifySelf: 'start',
      },
    }

    /** 行配置快照 {presets:{fallback,routes}} 剥离为编辑面板的 {fallback,routes}。 */
    const sectionOf = value => value?.presets
    const cloneRoute = route => ({
      tool: route?.tool ?? '',
      preset: route?.preset ?? '',
      provider: route?.provider ?? '',
      model: route?.model ?? '',
      enabled: route?.enabled !== false,
    })
    const cloneAll = section => ({
      fallback: { provider: section?.fallback?.provider ?? '', model: section?.fallback?.model ?? '' },
      routes: (section?.routes ?? []).map(cloneRoute),
    })
    const routesEqual = (a, b) =>
      a.length === b.length && a.every((route, i) => {
        const other = b[i]
        return route.tool === other.tool && route.preset === other.preset
          && route.provider === other.provider && route.model === other.model
          && route.enabled === other.enabled
      })
    const allEqual = (a, b) =>
      a.fallback.provider === b.fallback.provider && a.fallback.model === b.fallback.model
        && routesEqual(a.routes, b.routes)

    const h = React.createElement
    const statusLine = text => h('p', { style: css.status }, text)

    /**
     * 共享的路由表编辑面板：value/dirty/save 由三个数据通道各自提供。
     * @param section 服务端当前值（{fallback,routes}，plain）。
     * @param writable false 时禁用保存。
     * @param save(draft) 保存实现；抛错或返回 false 判为失败。
     * @param t 词典函数。
     * @param title/desc 面板标题与说明。
     */
    function RouteEditor({ section, writable, save, t, title, desc, loading }) {
      const [draft, setDraft] = useState(() => (section === undefined ? null : cloneAll(section)))
      const [status, setStatus] = useState({ kind: 'idle' })

      useEffect(() => {
        if (section === undefined) return
        setDraft(cloneAll(section))
      }, [section])

      const dirty = section !== undefined && draft !== null && !allEqual(section, draft)

      const commit = useCallback(async () => {
        if (draft === null || !dirty) return
        setStatus({ kind: 'saving' })
        try {
          const ok = await save(cloneAll(draft))
          setStatus(ok ? { kind: 'saved' } : { kind: 'error', message: 'revision mismatch' })
        } catch (error) {
          setStatus({ kind: 'error', message: error instanceof Error ? error.message : String(error) })
        }
      }, [save, dirty, draft])

      if (loading) return statusLine(t('loading'))
      if (section === undefined) return statusLine(t('unavailable'))
      return h('div', { style: css.panel },
        h('h4', { style: css.sectionTitle }, title),
        h('p', { style: css.desc }, desc),
        writable === false && statusLine(t('readonly')),
        h('div', { style: css.row },
          h('span', { style: { ...css.label, fontWeight: 600 } }, t('fallback')),
          h('label', { style: css.row },
            h('input', {
              type: 'checkbox', checked: draft.fallback.provider === 'inherit',
              title: t('inherit'),
              onChange: e => setDraft(state => ({
                ...state,
                fallback: e.target.checked
                  ? { ...state.fallback, provider: 'inherit', model: '' }
                  : { ...state.fallback, provider: '', model: '' },
              })),
            }),
            t('inherit')),
          draft.fallback.provider === 'inherit' ? h('span', { style: css.badge }, t('inherit')) : h(React.Fragment, null,
            h('span', { style: css.label }, t('provider')),
            h('input', {
              style: css.input, value: draft.fallback.provider ?? '',
              onChange: e => setDraft(state => ({ ...state, fallback: { ...state.fallback, provider: e.target.value } })),
            }),
            h('span', { style: css.label }, t('model')),
            h('input', {
              style: css.input, value: draft.fallback.model ?? '',
              onChange: e => setDraft(state => ({ ...state, fallback: { ...state.fallback, model: e.target.value } })),
            }),
          ),
        ),
        h('hr', { style: css.hr }),
        draft.routes.map((route, i) => h('div', { key: i, style: css.row },
          h('span', { style: css.badge, title: route.tool }, route.preset || route.tool),
          h('label', { style: css.row },
            h('input', {
              type: 'checkbox', checked: route.provider === 'inherit',
              title: t('inherit'),
              onChange: e => setDraft(state => ({
                ...state,
                routes: state.routes.map((r, j) => j === i
                  ? e.target.checked
                    ? { ...r, provider: 'inherit', model: '' }
                    : { ...r, provider: '', model: '' }
                  : r),
              })),
            }),
            t('inherit')),
          route.provider === 'inherit' ? h('span', { style: css.badge }, t('inherit')) : h(React.Fragment, null,
            h('span', { style: css.label }, t('provider')),
            h('input', {
              style: css.input, value: route.provider,
              onChange: e => setDraft(state => ({
                ...state, routes: state.routes.map((r, j) => j === i ? { ...r, provider: e.target.value } : r),
              })),
            }),
            h('span', { style: css.label }, t('model')),
            h('input', {
              style: css.input, value: route.model,
              onChange: e => setDraft(state => ({
                ...state, routes: state.routes.map((r, j) => j === i ? { ...r, model: e.target.value } : r),
              })),
            }),
          ),
          h('label', { style: css.row },
            h('input', {
              type: 'checkbox', checked: route.enabled,
              onChange: e => setDraft(state => ({
                ...state, routes: state.routes.map((r, j) => j === i ? { ...r, enabled: e.target.checked } : r),
              })),
            }),
            t('enabled')),
        )),
        h('div', { style: css.row },
          h('button', {
            style: { ...css.saveBtn, opacity: dirty && writable !== false ? 1 : 0.5 },
            disabled: !dirty || writable === false || status.kind === 'saving',
            onClick: commit,
          }, status.kind === 'saving' ? t('saving') : t('save')),
          status.kind === 'saved' && statusLine(t('saved')),
          status.kind === 'error' && statusLine(t('saveFailed') + status.message),
          dirty && status.kind !== 'saving' && statusLine(t('dirtyHint')),
        ),
      )
    }

    /** A 通道：详情页卡片（bundle 座位），数据走自建 route。 */
    function RoutePanel(props) {
      const t = props.t ?? (key => key)
      const [section, setSection] = useState(undefined)
      const [loading, setLoading] = useState(true)

      useEffect(() => {
        let live = true
        fetch(ROUTE).then(response => {
          if (!live) return
          if (response.status === 404) { setSection(null); setLoading(false); return }
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          return response.json()
        }).then(body => {
          if (!live || body === undefined) return
          setSection(sectionOf(body))
          setLoading(false)
        }).catch(() => {
          if (live) { setSection(null); setLoading(false) }
        })
        return () => { live = false }
      }, [])

      const save = useCallback(async draft => {
        const response = await fetch(ROUTE, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ presets: draft }),
        })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const next = await response.json()
        setSection(sectionOf(next))
        return true
      }, [])

      return h(RouteEditor, {
        section, writable: true, save, t, loading,
        title: t('routeTitle'), desc: t('routeDesc'),
      })
    }

    /** B 通道：行配置页（row 座位），数据走官方注入的 form。 */
    function RowPanel(props) {
      const t = props.t ?? (key => key)
      const form = props.form
      const snapshot = form?.state ?? { status: 'loading' }
      const section = snapshot.status === 'ready' ? sectionOf(snapshot.value) : undefined

      const save = useCallback(async draft => {
        if (form === undefined) throw new Error('form unavailable')
        return await form.mutate([
          { op: 'set', path: ['presets', 'fallback'], value: draft.fallback },
          { op: 'set', path: ['presets', 'routes'], value: draft.routes },
        ], snapshot.revision)
      }, [form, snapshot.revision])

      if (props.view === 'summary') return statusLine(t('summary'))
      return h(RouteEditor, {
        section, writable: snapshot.writable !== false, save, t, loading: section === undefined,
        title: t('rowTitle'), desc: t('rowDesc'),
      })
    }

    /**
     * C 通道：设置面板的 kit 顶级导航节（settings.section 座位）。
     * owner props 是 {close}（关闭设置面板）；form 与 t 经注册闭包注入。
     * 数据走 configForms 活表单（useSyncExternalStore 订阅，ready 前显示
     * 加载态）。
     */
    function SettingsSection(props) {
      const { form, t = key => key } = props
      const close = typeof props.close === 'function' ? props.close : undefined
      const snapshot = useSyncExternalStore(
        form.subscribe, form.getSnapshot, form.getSnapshot,
      )
      const section = snapshot.status === 'ready' ? sectionOf(snapshot.value) : undefined

      const save = useCallback(async draft => {
        const ok = await form.mutate([
          { op: 'set', path: ['presets', 'fallback'], value: draft.fallback },
          { op: 'set', path: ['presets', 'routes'], value: draft.routes },
        ], snapshot.revision)
        return ok
      }, [form, snapshot.revision])

      return h('div', { style: css.panel },
        h(RouteEditor, {
          section, writable: snapshot.writable !== false, save, t,
          loading: section === undefined,
          title: t('sectionTitle'), desc: t('sectionDesc'),
        }),
        close === undefined ? null : h('button', { style: css.closeBtn, onClick: close }, t('close')),
      )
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

          // B 通道：配置中心行的行配置页（官方注入 form）。
          slots.inject('plugins.row.config', function* () {
            yield slots.register(
              { name: 'plugins.row.config', key: ROW_KEY, locale: NS },
              props => h(RowPanel, { ...props, t }),
            )
          })

          // C 通道：设置面板的 kit 节。configForms 服务在场才注册（pet 模式），
          // form 是活表单：行未激活时 unavailable，激活后自动 ready。
          ctx.inject(['configForms'], (formsScope) => {
            try {
              const form = formsScope.configForms.get(CONFIG_ROW_ID)
              slots.inject('settings.section', function* () {
                yield slots.register({
                  name: 'settings.section',
                  id: CONFIG_ROW_ID,
                  order: 120,
                  label: () => t('settingsNav'),
                  locale: NS,
                }, props => h(SettingsSection, { ...props, form, t }))
              })
            } catch { /* configForms 不可用：设置节缺席 */ }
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
