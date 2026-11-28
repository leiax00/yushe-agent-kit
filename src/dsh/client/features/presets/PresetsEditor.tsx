import { React } from '@shared/lib/runtime'
import { useRemoteStore } from '@shared/hooks/useRemoteStore'
import { FilterBar } from '@shared/components/FilterBar'
import { ModelPicker } from './ModelPicker'
import { Switch } from '@shared/components/Switch'
import { Note } from '@shared/components/Text'
import { StatusLine } from '@features/config/StatusLine'
import { useClient, useT } from '@features/config/context'
import { useDraft, type EditorSource } from '@features/config/autosave'
import { chainOf, clonePresets, isIncomplete, isSameRoute, labelOf, presetsEqual, type FallbackRoute, type PresetsSection, type RawSection, type Route } from './model'

export interface PresetsEditorProps {
  /** 服务端当前值；undefined 表示尚未拿到（见 `loading`）。 */
  section: RawSection | undefined
  loading: boolean
  writable: boolean | undefined
  source: EditorSource<PresetsSection>
  filter: string
  onFilterChange: (value: string) => void
}

/**
 * 「Agent 预设配置」：通用默认路由 + 每个领域 Agent 一张卡片（能放得下就一行两张，
 * 可按名称 / 标识 / 简介筛选）。改一下存一下（见自动保存）：显示的是排队中的修改
 * 作用在服务端当前值上的结果，顶上一行说明保存状态。
 */
export function PresetsEditor({ section, loading, writable, source, filter, onFilterChange }: PresetsEditorProps) {
  const { autosave, roster } = useClient()
  const t = useT()
  const server = React.useMemo(() => (section === undefined ? null : clonePresets(section)), [section])
  const draft = useDraft(autosave, 'presets', server, clonePresets)
  const rosterSnapshot = useRemoteStore(roster)
  const patch = (change: (current: PresetsSection) => PresetsSection, quiet = false) => autosave.edit('presets', source, change, quiet)

  if (draft === null) return <Note>{loading ? t('loading') : t('unavailable')}</Note>
  const off = writable === false
  const chainNote = (route: Route | FallbackRoute) => (chainOf(route) === undefined
    ? null
    : <Note tone="hint">{t('chainKept', { n: route.candidates!.length })}</Note>)
  const picker = (route: FallbackRoute, name: string, apply: (next: Partial<FallbackRoute>, quiet?: boolean) => void) => (
    <ModelPicker value={route} name={name} disabled={off} chained={chainOf(route) !== undefined} onChange={apply} onSettle={() => autosave.settle('presets')} />
  )

  // Agent 卡片的筛选：按名称、预设 id、专线工具名、简介匹配，即时生效。
  // 只影响显示、不动草稿（保存的是整张路由表）。
  const agentNeedle = filter.trim().toLowerCase()
  const cards = draft.routes.map((route, i) => {
    // 标题与简介取自预设名册；名册不可用时依次退到本面板的领域译名、标识
    const label = labelOf(route, i)
    const meta = rosterSnapshot.rows.find(row => row.id === route.preset)
    const domain = t(`domain.${route.preset}`)
    const title = meta?.name ?? (domain !== `domain.${route.preset}` ? domain : label)
    return { route, i, meta, title, search: `${title} ${label} ${route.tool ?? ''} ${meta?.description ?? ''}`.toLowerCase() }
  })
  const shownCards = agentNeedle === '' ? cards : cards.filter(card => card.search.includes(agentNeedle))
  // 未填全的 Agent 被筛选挡在视线外时，状态行点明，免得存不进去却找不到原因；
  // 没填全的路由逐个点名（通用默认路由 + 哪些 Agent）
  const incompleteHidden = agentNeedle !== '' && cards.some(card => isIncomplete(card.route) && !shownCards.includes(card))
  const incompleteRoutes = [
    ...(isIncomplete(draft.fallback) ? [t('fallback')] : []),
    ...cards.filter(card => isIncomplete(card.route)).map(card => card.title),
  ]

  return (
    <div className="yak-ui grid gap-3">
      <StatusLine
        section="presets" writable={writable} savedText={t('savedPresets')}
        blockedLine={(incompleteRoutes.length === 0 ? '' : t('incompleteNamed', { names: incompleteRoutes.join('、') })) + (incompleteHidden ? t('incompleteHidden') : '')}
      />

      {/* 通用默认路由 */}
      <div role="group" aria-label={t('fallback')} className="yak-ui grid gap-2 py-3">
        <div className="yak-ui flex flex-wrap items-center gap-2.5 text-13 text-ink">
          <span className="yak-ui px-2 py-0.5 text-12 font-mono bg-code-bg rounded-xs font-semibold">{t('fallback')}</span>
        </div>
        {picker(draft.fallback, t('fallback'), (next, quiet) => patch(current => ({ ...current, fallback: { ...current.fallback, ...next } }), quiet))}
        <Note tone="hint">{t('fallbackHint')}</Note>
        {chainNote(draft.fallback)}
      </div>

      <div role="group" aria-label={t('agents')} className="yak-ui grid gap-2 py-3 border-t border-line">
        <div className="yak-ui flex flex-wrap items-center gap-2.5 text-13 text-ink"><span className="font-semibold">{t('agents')}</span></div>
        {draft.routes.length === 0 ? <Note tone="hint">{t('noRoutes')}</Note> : (
          <div className="yak-ui grid gap-3">
            <FilterBar value={filter} onChange={onFilterChange} label={t('filterAgents')} clearLabel={t('clearFilter')}
              count={t('agentCount', { m: shownCards.length, n: cards.length })} />
            {shownCards.length === 0 ? <Note tone="hint">{t('noMatchAgents')}</Note> : (
              <div className="yak-stack yak-ui grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(252px,1fr))]">
                {shownCards.map(({ route, i, meta, title }) => (
                  <div key={`${route.tool}:${i}`} role="group" aria-label={title} className="yak-card yak-ui flex flex-col gap-2 px-3.5 py-3 border border-line rounded-md bg-card">
                    <div className="yak-ui flex items-start justify-between gap-3">
                      <div className="yak-ui min-w-0">
                        <div className="yak-ui text-14 font-semibold leading-normal text-ink">{title}</div>
                        <div className="yak-ui text-12 leading-relaxed text-ink-faint">{[labelOf(route, i), route.tool].filter(Boolean).join(' · ')}</div>
                      </div>
                      {/* 值现在就取出来：修改会在重试 / 重算时重新落到最新值上，那时事件早已失效；
                          行按标识找（isSameRoute），不按下标——重放时路由表可能已经变了 */}
                      <Switch
                        checked={route.enabled} disabled={off} title={t('enabledHint')} label={t('enabled')}
                        aria-label={`${title} ${t('enabled')}`}
                        onChange={checked => patch(current => ({
                          ...current,
                          routes: current.routes.map(r => (isSameRoute(r, route) ? { ...r, enabled: checked } : r)),
                        }))}
                      />
                    </div>
                    {meta?.description === undefined ? null : <p className="yak-ui m-0 text-13 leading-relaxed text-ink-faint">{meta.description}</p>}
                    {typeof meta?.broken === 'string' && meta.broken !== '' ? <Note tone="error" alert>{t('presetBroken') + meta.broken.split('\n')[0]}</Note> : null}
                    {/* 选择框贴底：同一行两张卡片等高，简介长短不一时两个选择框仍然对齐 */}
                    <div className="yak-ui mt-auto">
                      {picker(route, title, (next, quiet) => patch(current => ({
                        ...current,
                        routes: current.routes.map(r => (isSameRoute(r, route) ? { ...r, ...next } : r)),
                      }), quiet))}
                    </div>
                    {chainNote(route)}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      <Note tone="hint">{t('rules')}</Note>
    </div>
  )
}

export { presetsEqual }
