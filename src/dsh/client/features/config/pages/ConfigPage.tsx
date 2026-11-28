import { React } from '@shared/lib/runtime'
import { useForm, type LiveForm } from '@shared/hooks/useForm'
import { SegmentedTabs, panelId } from '@shared/components/SegmentedTabs'
import { Note } from '@shared/components/Text'
import { useClient, useT } from '@features/config/context'
import { KitStylesheet } from '@shared/components/KitStylesheet'
import type { EditorSource } from '@features/config/autosave'
import { fromSnapshot, sectionOf } from '@features/config/snapshot'
import { clonePresets, isIncomplete, presetsEqual, type PresetsSection, type RawSection as RawPresets } from '@features/presets/model'
import { PresetsEditor } from '@features/presets/PresetsEditor'
import { cloneSkills, skillsEqual, type RawSection as RawSkills, type SkillsSection } from '@features/skills/model'
import { SkillsEditor } from '@features/skills/SkillsEditor'
import type { PanelKey } from '@app/constants'
import { BasicEditor } from './BasicEditor'

export type Heading = 'h2' | 'h4'

export interface ConfigPageProps {
  /** 标题层级：设置节 h2；插件页卡片 h4（与该页各节的小标题同级）。 */
  heading: Heading
  /** 不画标题时传 null（行配置页：页面自己已经画了标题与描述）。 */
  title: string | null
  desc: string | null
  /** 这一页放哪些编辑器（顺序即页签顺序）。 */
  panels: ReadonlyArray<PanelKey>
  /** 记住最后所看页签的入口键（见 lastTabs）；单编辑器的页没有页签，不需要。 */
  memory?: string
}

/** 各入口最后看的页签（按入口各记一份：设置面板与插件页互不影响——在那边看过预设，不该让这边的卡片一打开就停在预设）。 */
const lastTabs = new Map<string, string>()
/** 页签 id 序号：同一页面里可能同时挂着不止一个带页签的面板。 */
let tabSeq = 0

const TAB_LABEL = { basic: 'tabBasic', skills: 'tabSkills', presets: 'tabPresets' } as const

/**
 * 各节的保存通道（自动保存用，按需同步读表单）：一次保存写预设的两条路径操作
 * （fallback、routes）或技能的一条。官方设置通道按路径校验 volatile 声明，路径都
 * 落在 volatile 字段内。技能只写清单里还在的技能：包升级后消失的技能，它留下的旧行顺手清掉。
 */
function useSources(form: LiveForm<any>) {
  const { skillCatalog } = useClient()
  return React.useMemo(() => {
    const serverOf = <V,>(key: 'presets' | 'skills', clone: (raw: any) => V) => {
      const current = form.getSnapshot()
      const value = current?.status === 'ready' ? current.value : undefined
      const section = sectionOf(value, key)
      return section === undefined ? null : clone(section)
    }
    const presets: EditorSource<PresetsSection> = {
      server: () => serverOf('presets', clonePresets),
      equal: presetsEqual,
      valid: value => !isIncomplete(value.fallback) && !value.routes.some(isIncomplete),
      save: async value => {
        // 不带显式版本号：表单自己按写队列记版本（被后续写入超越的那次也记着），比这里读快照准
        return await form.mutate([
          { op: 'set', path: ['presets', 'fallback'], value: value.fallback },
          { op: 'set', path: ['presets', 'routes'], value: value.routes },
        ])
      },
    }
    const skills: EditorSource<SkillsSection> = {
      server: () => serverOf('skills', cloneSkills),
      equal: skillsEqual,
      valid: () => true,
      save: async value => {
        // 一时加载不了的技能也算在册（目录还在）：它的设置原样保留
        const names = new Set((skillCatalog.getSnapshot().skills ?? []).map(skill => skill.name))
        const items = value.items.filter(line => names.has(line.name))
        return await form.mutate([{ op: 'set', path: ['skills', 'items'], value: items }])
      },
    }
    return { presets, skills }
  }, [form, skillCatalog])
}

/** 页面外壳（在 ClientProvider 之内）：页签、标题、各节的保存通道与筛选词。 */
function ConfigPageBody({ heading, title, desc, panels, memory }: ConfigPageProps) {
  const { autosave, form } = useClient()
  const t = useT()
  const snapshot = useForm<Record<string, unknown>>(form)
  const state = React.useMemo(() => fromSnapshot<RawPresets, RawSkills>(snapshot), [snapshot])
  const sources = useSources(form)
  const [tab, setTab] = React.useState<PanelKey>(() => {
    const last = memory === undefined ? undefined : lastTabs.get(memory)
    if (last !== undefined && (panels as ReadonlyArray<PanelKey>).includes(last as PanelKey)) return last as PanelKey
    // 没记过：落在第一个真正的编辑器上——占位的「基础配置」排在前面，但不必一进来就是它
    return panels.find(key => key !== 'basic') ?? panels[0]
  })
  const [tabId] = React.useState(() => `yushe-agent-kit-tabs-${++tabSeq}`)
  // 各页的筛选词跟着页面走：只挂载当前页的编辑器，筛选词放在编辑器里会随
  // 切页签丢掉；放在这里，切页签后回来还在，关掉面板再打开（重新挂载）则清空
  const [filters, setFilters] = React.useState<Record<string, string>>({})
  autosave.useVersion()

  // skills 节缺席但通道已就绪 = 宿主半是旧结构：技能页照常挂上，里面说明原因
  const ready = (key: PanelKey) => (key !== 'basic' && state[key] !== undefined) || (key === 'skills' && state.skillsStale)
  // 占位的「基础配置」不算数：两节都没就绪时整页仍是加载 / 不可用
  const anyReady = panels.some(key => key !== 'basic' && ready(key))
  const tabbed = panels.length > 1

  if (!anyReady) return <Note>{state.loading ? t('loading') : t('unavailable')}</Note>

  const selectTab = (next: PanelKey) => { if (memory !== undefined) lastTabs.set(memory, next); setTab(next) }
  const filterProps = (key: 'presets' | 'skills') => ({
    writable: state.writable, filter: filters[key] ?? '',
    onFilterChange: (value: string) => { setFilters(current => ({ ...current, [key]: value })) },
  })
  const editorOf = (key: PanelKey) => (key === 'presets'
    ? <PresetsEditor section={state.presets} loading={state.loading} source={sources.presets} {...filterProps('presets')} />
    : key === 'skills'
      ? <SkillsEditor section={state.skills} stale={state.skillsStale} loading={state.loading} source={sources.skills} {...filterProps('skills')} />
      : <BasicEditor />)

  return (
    <div className="yak-ui grid gap-3 py-1">
      {/* 样式表随面板挂载、就绪后才画：加载 / 不可用时页面上不留一份没人用的样式 */}
      <KitStylesheet />
      {title === null ? null : (heading === 'h2'
        ? <h2 className="yak-ui m-0 text-[18px] font-semibold text-ink">{title}</h2>
        : // 插件页卡片的小标题：与该页各节的小标题同一规格（h4，14px / 20px / 500）
        <h4 className="yak-ui m-0 text-14 font-medium leading-5 text-ink">{title}</h4>)}
      {desc === null ? null : <p className="yak-ui m-0 text-13 leading-relaxed text-ink-faint">{desc}</p>}
      {!tabbed ? <div className="yak-ui grid gap-3">{editorOf(panels[0])}</div> : (
        <>
          <SegmentedTabs
            idPrefix={tabId} value={tab} onChange={selectTab} aria-label={title ?? t('sectionTitle')}
            tabs={panels.map(key => ({
              key,
              label: t(TAB_LABEL[key]),
              marked: autosave.needsAttention(key) && key !== 'basic' ? t(autosave.state[key].status === 'failed' || autosave.state[key].failed !== null ? 'tabFailed' : 'tabUnsaved') : undefined,
            }))}
          />
          <div role="tabpanel" id={panelId(tabId)} aria-labelledby={`${tabId}-${tab}`}>{editorOf(tab)}</div>
        </>
      )}
    </div>
  )
}

/**
 * 配置页：订阅 configForms 活表单，把两节的服务端值交给各编辑器；多于一个编辑器时画
 * 页签栏（页签上的圆点 = 那一节有没存进去的修改，没挂载的页签同样算数）。每个编辑器
 * 改一下存一下。
 */
export const ConfigPage = ConfigPageBody
