import { React } from '@shared/lib/runtime'
import type { LiveForm } from '@shared/hooks/useForm'
import { BUNDLE_NAME, CATALOG_ROUTE, CONFIG_ROW_ID, NS, ROWS } from '@app/constants'
import { DICTIONARIES } from '@shared/i18n/dictionaries'
import { armTouch } from '@shared/hooks/useTouchUI'
import { ClientProvider, type ClientEnv } from '@features/config/context'
import { createAutosave } from '@features/config/autosave'
import { createStores } from '@features/config/stores'
import { BundlePanel, RowPanel, SettingsSection } from '@app/panels'

/** cordis 上下文里本插件用到的那一部分（只声明用到的，不引宿主的类型）。 */
interface Ctx {
  effect?: (setup: () => unknown, label?: string) => unknown
  inject?: (deps: string[], callback: (scope: any) => void, optional?: boolean) => unknown
  on?: (event: string, listener: () => void) => unknown
}

interface Slots {
  inject: (slot: string, gen: () => Generator) => unknown
  register: (options: Record<string, unknown>, render: (props: Record<string, unknown>) => React.ReactNode) => unknown
}

interface Locale {
  register: (ns: string, dicts: Record<string, Record<string, string>>) => unknown
  bind: (ns: string) => (key: string, vars?: Record<string, string | number>) => string
}

interface ConfigForms {
  get: (id: string) => LiveForm<Record<string, unknown>>
}

/** 宿主某个 remote 命名空间的句柄（事件订阅 + 作用域清理）。 */
interface RemoteScope {
  remote: { $on: (event: string, listener: () => void) => () => void; [key: string]: unknown }
  effect?: (setup: () => unknown, label?: string) => unknown
}

/**
 * 装配浏览器半：返回插件的 { inject, apply }。
 *
 * 入口三处，都读写官方 configForms 活表单（volatile 设置通道）：
 * - `plugins.bundle.config`（key = 包名）：插件页的配置卡片，套件整体的配置；
 * - `plugins.row.config`（key = 包名#行 id）：技能行 / 预设行的「配置」按钮，各只一页；
 * - 设置面板的「语枢套件」节。
 * 与套件同名的配置中心行不注册行配置页：它没有「配置」按钮，也就没有详情页。
 */
export function createClient() {
  const autosave = createAutosave()
  const stores = createStores()
  const { catalog, roster, skillCatalog } = stores

  return {
    inject: [],
    apply(ctx: Ctx) {
      // 记录这次会话里是否碰过屏幕：触屏上展开下拉时不自动聚焦搜索框。
      // 不依赖任何服务，装上插件就生效，第一次点按之前就在了。
      if (typeof ctx.effect === 'function' && typeof window?.addEventListener === 'function') {
        ctx.effect(() => armTouch(), 'yushe-agent-kit: touch tracking')
      }

      // 每个 optional 依赖各走一个 scoped inject（modsearch 模式）：闭包只在
      // 服务存在时运行，缺服务时这段代码不执行，入口自动缺席。
      const inject = ctx.inject
      if (typeof inject !== 'function') return

      inject.call(ctx, ['slots', 'locale'], (scope: { slots: Slots; locale: Locale; effect: (setup: () => unknown, label?: string) => unknown }) => {
        const { slots, locale } = scope
        // 文案经宿主 locale 服务注册：按界面语言取词，缺词回退英文；
        // 面板随 locale 版本重绘，导航标签由设置外壳重新取词
        scope.effect(() => locale.register(NS, DICTIONARIES), 'yushe-agent-kit: dictionaries')
        const t = locale.bind(NS)

        // 插件页的配置卡片、组件行的配置页与设置面板的 kit 节，都读写 configForms
        // 活表单：配置中心行未激活时它的 namespace 不被服务，表单自己就是「不可用」，
        // 页面据此显示不可用；激活后自动就绪。
        inject.call(ctx, ['configForms'], (formsScope: { configForms: ConfigForms }) => {
          let form: LiveForm<Record<string, unknown>>
          try { form = formsScope.configForms.get(CONFIG_ROW_ID) } catch { return /* configForms 不可用：各入口缺席 */ }
          const env: ClientEnv = { t, autosave, ...stores, form }
          const mount = (node: React.ReactNode) => <ClientProvider env={env}>{node}</ClientProvider>

          // 套件整体的配置：插件页上、组件列表之上（宿主按包名把这一项算作「该插件带配置」，才画这一节）
          slots.inject('plugins.bundle.config', function* () {
            yield slots.register({ name: 'plugins.bundle.config', key: BUNDLE_NAME, locale: NS }, props => mount(<BundlePanel {...props} />))
          })
          slots.inject('plugins.row.config', function* () {
            for (const row of ROWS) {
              yield slots.register({ name: 'plugins.row.config', key: `${BUNDLE_NAME}#${row.id}`, locale: NS }, props => mount(<RowPanel row={row} {...props} />))
            }
          })
          slots.inject('settings.section', function* () {
            yield slots.register({
              // 设置导航的次序：账号 -10、通用 0、模型 10、插件 15、Agent 预设 20——套件配置紧随通用之后
              name: 'settings.section', id: CONFIG_ROW_ID, order: 5,
              label: () => t('settingsNav'), locale: NS,
            }, () => mount(<SettingsSection />))
          })
        })

        // 模型目录：与对话里的模型选择器同源（`remote.session.modelCatalog()`）。
        // `remote.session` 命名空间与本插件并列装配，官方做法是在使用时经
        // scoped inject 取；取不到时选择框退回手填，各入口不受影响。
        inject.call(ctx, ['remote', 'remote.session'], (remoteScope: RemoteScope) => {
          let session: any
          try { session = remoteScope.remote?.session } catch { session = undefined }
          if (session === undefined || typeof session.modelCatalog !== 'function') return
          catalog.attach({
            read: () => session.modelCatalog(),
            project: (value: any) => ({ groups: value?.groups ?? [] }),
          })
          const offs: Array<() => void> = []
          for (const event of ['llm/adapters-updated', 'llm/models-updated', 'settings/document-updated']) {
            try { offs.push(remoteScope.remote.$on(event, () => { void catalog.refresh() })) } catch { /* 该事件未转发 */ }
          }
          ctx.on?.('connection/reset', () => { void catalog.reset() })
          if (typeof remoteScope.effect === 'function') {
            remoteScope.effect(() => () => { for (const off of offs) off(); catalog.detach() }, 'yushe-agent-kit: model catalog')
          }
        })

        // 预设名册：Agent 卡片的名称与简介取自已注册的预设，与预设定义同源。
        inject.call(ctx, ['remote', 'remote.agentPresets'], (remoteScope: RemoteScope) => {
          let presets: any
          try { presets = remoteScope.remote?.agentPresets } catch { presets = undefined }
          if (presets === undefined || typeof presets.list !== 'function') return
          roster.attach({ read: () => presets.list(), project: (value: any) => ({ rows: value?.presets ?? [] }) })
          const offs: Array<() => void> = []
          try { offs.push(remoteScope.remote.$on('settings/document-updated', () => { void roster.refresh() })) } catch { /* 该事件未转发 */ }
          ctx.on?.('connection/reset', () => { void roster.reset() })
          if (typeof remoteScope.effect === 'function') {
            remoteScope.effect(() => () => { for (const off of offs) off(); roster.detach() }, 'yushe-agent-kit: preset roster')
          }
        })

        // 技能清单：宿主半自建的只读 route（配置中心行禁用或非 web profile 时 404，
        // 页面显示读取失败并可重试）。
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
          project: (value: any) => ({
            skills: (Array.isArray(value?.skills) ? value.skills : [])
              .filter((skill: any) => typeof skill?.name === 'string')
              .map((skill: any) => ({
                name: skill.name,
                ...(typeof skill.description === 'string' ? { description: skill.description } : {}),
                ...(typeof skill.error === 'string' ? { error: skill.error } : {}),
              })),
          }),
        })
        ctx.on?.('connection/reset', () => { void skillCatalog.reset() })
        scope.effect(() => () => { skillCatalog.detach() }, 'yushe-agent-kit: skill catalog')
        // 插件增删 / 更新后包内容可能变了（装了新版本要重启才生效，重读一次无害）
        inject.call(ctx, ['remote'], (remoteScope: RemoteScope) => {
          let off: (() => void) | undefined
          try { off = remoteScope.remote.$on('plugin-manager/changed', () => { void skillCatalog.refresh() }) } catch { /* 该事件未转发 */ }
          if (off !== undefined && typeof remoteScope.effect === 'function') {
            remoteScope.effect(() => () => { off() }, 'yushe-agent-kit: skill catalog refresh')
          }
        })
      })
    },
  }
}
