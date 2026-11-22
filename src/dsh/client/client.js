/**
 * yushe-agent-kit 浏览器半：插件页的统一配置卡片。
 *
 * 注册到官方插件管理页的 `plugins.bundle.config` keyed 座位（key 为本包
 * 名），渲染在 yushe-agent-kit 的插件详情页上。卡片编辑宿主半
 * `yushe-agent-kit-presets` 行的 Config（模型路由），表单通过官方
 * `configForms` 服务绑定该行：保存走 settings 写通道，宿主重启该行后
 * 预设按新路由重新注册，无需重启整个 Web。
 *
 * 格式说明：浏览器产物是 DSH 客户端模块加载器的专用格式
 * （`window.__ModuleLoader__.load`），React 等外部依赖由加载器注入，
 * 因此这个文件是手写 JS、不经过 tsc 构建链。
 */
window.__ModuleLoader__.load({
  id: '@leiax00/yushe-agent-kit',
  factory(require) {
    // 调试标记：factory 执行即写入 DOM（近乎不可见，供无控制台环境验证）。
    try {
      const mark = document.createElement('span')
      mark.textContent = 'YAKCLIENTOK'
      mark.setAttribute('style', 'position:fixed;left:0;top:0;font-size:1px;opacity:.02;z-index:2147483647;pointer-events:none')
      ;(document.body ?? document.documentElement).appendChild(mark)
    } catch { /* 标记失败不影响模块 */ }
    console.log('[yak-client] factory executed')
    const React = require('react')
    const { useCallback, useEffect, useMemo, useState, useSyncExternalStore } = React

    /** 宿主半 presets 行的 patch id，也是 settings 的 namespace。 */
    const PRESETS_ROW_ID = 'yushe-agent-kit-presets'
    /** 本 bundle 的 npm 包名，官方 keyed 座位按它分发。 */
    const BUNDLE_NAME = '@leiax00/yushe-agent-kit'
    /** 官方插件页的 bundle 配置座位。 */
    const SEAT = 'plugins.bundle.config'
    /** locale namespace。 */
    const NS = 'yushe-agent-kit'

    const DICTS = {
      zh: {
        title: '语枢预设 · 模型路由',
        description: '各领域子智能体的模型路由；保存后对应预设自动按新路由重新注册。',
        fallback: '兜底路由',
        provider: '提供方',
        model: '模型',
        enabled: '启用',
        preset: '预设',
        save: '保存',
        saving: '保存中…',
        saved: '已保存，预设已重新注册',
        loading: '正在读取配置…',
        readonly: '当前配置只读（宿主未开放写入）',
        unavailable: '未找到可配置项（presets 行未激活或无 Config）',
        saveFailed: '保存失败：',
        dirtyHint: '有未保存的修改',
      },
      en: {
        title: 'Yushe presets · model routes',
        description: 'Model routes for the domain subagents; saving re-registers the presets with the new routes.',
        fallback: 'Fallback route',
        provider: 'Provider',
        model: 'Model',
        enabled: 'Enabled',
        preset: 'Preset',
        save: 'Save',
        saving: 'Saving…',
        saved: 'Saved; presets re-registered',
        loading: 'Loading configuration…',
        readonly: 'Configuration is read-only (host refused writes)',
        unavailable: 'No configurable entry found (presets row inactive or no Config)',
        saveFailed: 'Save failed: ',
        dirtyHint: 'Unsaved changes',
      },
    }

    /** 主题变量回退值，避免依赖具体 token 名。 */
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
    }

    /** 路由行的本地编辑副本字段（tool/preset 是标识，只读展示）。 */
    const cloneRoute = route => ({
      tool: route?.tool ?? '',
      preset: route?.preset ?? '',
      provider: route?.provider ?? '',
      model: route?.model ?? '',
      enabled: route?.enabled !== false,
    })

    const routesEqual = (a, b) =>
      a.length === b.length && a.every((route, i) => {
        const other = b[i]
        return route.tool === other.tool && route.preset === other.preset
          && route.provider === other.provider && route.model === other.model
          && route.enabled === other.enabled
      })

    /** 单行状态文本。 */
    const hStatus = text => React.createElement('p', { style: css.status }, text)

    /**
     * 配置卡片组件：props 由官方插件页注入（view、locale 的 t 等），
     * 表单由闭包传入（apply 时从 configForms 绑定）。
     */
    function KitConfigPanel(props) {
      const t = props.t ?? (key => key)
      const form = props.__form
      const snapshot = useSyncExternalStore(
        form.subscribe,
        form.getSnapshot,
        form.getSnapshot,
      )
      const value = snapshot.value
      const [draftFallback, setDraftFallback] = useState(() => ({ ...value?.fallback }))
      const [draftRoutes, setDraftRoutes] = useState(() => (value?.routes ?? []).map(cloneRoute))
      const [status, setStatus] = useState({ kind: 'idle' })

      // 服务端值变化（初次到达或保存后行重启回读）时重置本地副本。
      useEffect(() => {
        if (value === undefined) return
        setDraftFallback({ ...value.fallback })
        setDraftRoutes((value.routes ?? []).map(cloneRoute))
      }, [value])

      const dirty = value !== undefined && (
        draftFallback.provider !== value.fallback?.provider
        || draftFallback.model !== value.fallback?.model
        || !routesEqual(draftRoutes, (value.routes ?? []).map(cloneRoute)))

      const save = useCallback(async () => {
        if (form === undefined || !dirty) return
        setStatus({ kind: 'saving' })
        try {
          const ok = await form.mutate([
            { op: 'set', path: ['fallback'], value: { ...draftFallback } },
            { op: 'set', path: ['routes'], value: draftRoutes.map(route => ({ ...route })) },
          ], snapshot.revision)
          setStatus(ok ? { kind: 'saved' } : { kind: 'error', message: 'revision mismatch' })
        } catch (error) {
          setStatus({ kind: 'error', message: error instanceof Error ? error.message : String(error) })
        }
      }, [form, dirty, draftFallback, draftRoutes, snapshot.revision])

      if (snapshot.status === 'loading' || value === undefined) {
        return hStatus(t('loading'))
      }
      return React.createElement('div', { style: css.panel },
        React.createElement('h4', { style: css.sectionTitle }, t('title')),
        React.createElement('p', { style: css.desc }, t('description')),
        snapshot.writable === false && hStatus(t('readonly')),
        React.createElement('div', { style: css.row },
          React.createElement('span', { style: { ...css.label, fontWeight: 600 } }, t('fallback')),
          React.createElement('span', { style: css.label }, t('provider')),
          React.createElement('input', {
            style: css.input, value: draftFallback.provider ?? '',
            onChange: e => setDraftFallback(state => ({ ...state, provider: e.target.value })),
          }),
          React.createElement('span', { style: css.label }, t('model')),
          React.createElement('input', {
            style: css.input, value: draftFallback.model ?? '',
            onChange: e => setDraftFallback(state => ({ ...state, model: e.target.value })),
          }),
        ),
        React.createElement('hr', { style: css.hr }),
        draftRoutes.map((route, i) => React.createElement('div', { key: i, style: css.row },
          React.createElement('span', { style: css.badge, title: route.tool }, route.preset || route.tool),
          React.createElement('span', { style: css.label }, t('provider')),
          React.createElement('input', {
            style: css.input, value: route.provider,
            onChange: e => setDraftRoutes(routes => routes.map((r, j) => j === i ? { ...r, provider: e.target.value } : r)),
          }),
          React.createElement('span', { style: css.label }, t('model')),
          React.createElement('input', {
            style: css.input, value: route.model,
            onChange: e => setDraftRoutes(routes => routes.map((r, j) => j === i ? { ...r, model: e.target.value } : r)),
          }),
          React.createElement('label', { style: css.row },
            React.createElement('input', {
              type: 'checkbox', checked: route.enabled,
              onChange: e => setDraftRoutes(routes => routes.map((r, j) => j === i ? { ...r, enabled: e.target.checked } : r)),
            }),
            t('enabled')),
        )),
        React.createElement('div', { style: css.row },
          React.createElement('button', {
            style: { ...css.saveBtn, opacity: dirty && snapshot.writable !== false ? 1 : 0.5 },
            disabled: !dirty || snapshot.writable === false || status.kind === 'saving',
            onClick: save,
          }, status.kind === 'saving' ? t('saving') : t('save')),
          status.kind === 'saved' && hStatus(t('saved')),
          status.kind === 'error' && hStatus(t('saveFailed') + status.message),
          dirty && status.kind !== 'saving' && hStatus(t('dirtyHint')),
        ),
      )
    }

    /** 不可用占位卡片（行未激活等）。 */
    function KitConfigUnavailable(props) {
      const t = props.t ?? (key => key)
      return React.createElement('p', { style: css.desc }, t('unavailable'))
    }

    return {
      inject: ['slots', 'locale', 'configForms'],
      apply(ctx) {
        // 调试标记：apply 执行即写入 DOM。
        try {
          const m = document.createElement('span')
          m.textContent = 'YAKAPPLYOK'
          m.setAttribute('style', 'position:fixed;left:0;top:2px;font-size:1px;opacity:.02;z-index:2147483647;pointer-events:none')
          ;(document.body ?? document.documentElement).appendChild(m)
        } catch { /* 忽略 */ }
        ctx.effect(() => ctx.locale.register(NS, DICTS), 'yushe-agent-kit: locale')

        // 官方插件页的配置座位。采用 modsearch 验证过的模式：
        // `ctx.slots.inject(座位, generator)` 会等待座位被宿主声明后触发
        // factory，factory 以 `yield register(...)` 的 generator 形式交出
        // disposer（普通函数 return 不符合 inject 契约；座位未声明时直接
        // register 则会抛错）。
        ctx.slots.inject(SEAT, function* () {
          // 行未激活或宿主未暴露该 namespace 时 get 会拒绝；卡片退化为占位说明。
          let form
          try {
            form = ctx.configForms.get(PRESETS_ROW_ID)
          } catch {
            form = undefined
          }
          const component = form === undefined
            ? KitConfigUnavailable
            : props => React.createElement(KitConfigPanel, { ...props, __form: form })
          // 对齐 modsearch 的注册选项：仅 name + key。多出的 locale 字段是
          // 与唯一确认工作的样本之间的最后差异（liangshen 带 locale 但走
          // 的是家族座位 web-ui.plugin.item，非本座位）。
          const dispose = ctx.slots.register({ name: SEAT, key: BUNDLE_NAME }, component)
          // 调试标记：register 成功返回后写入 DOM。
          try {
            const m = document.createElement('span')
            m.textContent = 'YAKSEATOK'
            m.setAttribute('style', 'position:fixed;left:0;top:4px;font-size:1px;opacity:.02;z-index:2147483647;pointer-events:none')
            ;(document.body ?? document.documentElement).appendChild(m)
          } catch { /* 忽略 */ }
          yield dispose
        })
      },
    }
  },
})
