import { React } from '@shared/lib/runtime'
import { useRemoteStore } from '@shared/hooks/useRemoteStore'
import { FilterBar } from '@shared/components/FilterBar'
import { LinkButton, Note } from '@shared/components/Text'
import { StatusLine } from '@features/config/StatusLine'
import { useClient, useT } from '@features/config/context'
import { useDraft, type EditorSource } from '@features/config/autosave'
import { SkillCard } from './SkillCard'
import { cloneSkills, DEFAULT_SKILL, skillMap, withSkillLine, type RawSection, type SkillLine, type SkillsSection } from './model'
import { lineOfMode, type InvocationMode } from './invocation'

export interface SkillsEditorProps {
  /** 服务端当前值；undefined 表示尚未拿到，或（stale 时）宿主半还是旧结构。 */
  section: RawSection | undefined
  stale: boolean
  loading: boolean
  writable: boolean | undefined
  source: EditorSource<SkillsSection>
  filter: string
  onFilterChange: (value: string) => void
}

/**
 * 「技能配置」：一个技能一张卡片，流式排布（放得下几张排几张，同一行等高）。
 * 改一下存一下（见自动保存）。清单走宿主半自建的只读 route；设置读写 configForms 活表单。
 */
export function SkillsEditor({ section, stale, loading, writable, source, filter, onFilterChange }: SkillsEditorProps) {
  const { autosave, skillCatalog } = useClient()
  const t = useT()
  const snapshot = useRemoteStore(skillCatalog)
  const list = snapshot.status === 'ready' ? snapshot.skills : []
  const server = React.useMemo(() => (section === undefined ? null : cloneSkills(section)), [section])
  const draft = useDraft(autosave, 'skills', server, cloneSkills)
  const hintPrefix = `yushe-agent-kit-skill-${React.useId().replaceAll(':', '')}`

  if (draft === null) return <Note>{stale ? t('skillsStale') : (loading ? t('loading') : t('unavailable'))}</Note>

  // 清单没读到就什么都不画：读不到清单时不能改（保存会把没显示的行写丢）
  const listNote = snapshot.status === 'error' || skillCatalog.source === null
    ? (
      <Note tone="error" alert>
        {t('skillsFailed')}{snapshot.error}
        <LinkButton onClick={() => { void skillCatalog.load(true) }}>{t('retry')}</LinkButton>
      </Note>
    )
    : snapshot.status !== 'ready' ? <Note>{t('skillsLoading')}</Note> : null
  const ready = listNote === null && list.length > 0
  const needle = filter.trim().toLowerCase()
  const lines = skillMap(draft.items)
  const cards = list.map(skill => ({
    skill,
    line: lines.get(skill.name) ?? DEFAULT_SKILL,
    search: `${skill.name} ${skill.description ?? ''}`.toLowerCase(),
  }))
  const shown = needle === '' ? cards : cards.filter(card => card.search.includes(needle))
  const readonly = writable === false

  // 草稿是整节 {items}：改的是其中一行。值现在就取出来——修改是个纯函数，
  // 重试 / 重算时会重新落到最新值上
  const setLine = (skill: { name: string }, field: 'enabled' | 'modelInvocable' | 'userInvocable', value: boolean) => autosave.edit(
    'skills', source,
    (current: SkillsSection) => ({ items: withSkillLine(current.items, skill.name, (line: SkillLine) => ({ ...line, [field]: value })) }),
  )
  const setMode = (skill: { name: string }, mode: InvocationMode) => autosave.edit(
    'skills', source,
    (current: SkillsSection) => ({ items: withSkillLine(current.items, skill.name, (line: SkillLine) => lineOfMode(line, mode)) }),
  )

  return (
    <div className="yak-ui grid gap-3">
      <StatusLine section="skills" writable={writable} savedText={t('savedSkills')} />
      {list.length === 0 ? (listNote ?? <Note tone="hint">{t('skillsEmpty')}</Note>) : (
        <div role="group" aria-label={t('tabSkills')} className="yak-ui grid gap-2 py-3">
          <FilterBar value={filter} onChange={onFilterChange} label={t('filterSkills')} clearLabel={t('clearFilter')} count={t('skillCount', { m: shown.length, n: cards.length })} />
          {shown.length === 0 ? <Note tone="hint">{t('noMatchSkills')}</Note> : (
            <div className="yak-skillStack yak-ui grid gap-3 items-stretch [grid-template-columns:repeat(auto-fill,minmax(min(100%,228px),1fr))]">
              {shown.map(({ skill, line }) => (
                <SkillCard
                  key={skill.name} skill={skill} line={line} readonly={readonly} hintPrefix={hintPrefix}
                  onToggle={enabled => setLine(skill, 'enabled', enabled)} onModeChange={mode => setMode(skill, mode)}
                />
              ))}
            </div>
          )}
        </div>
      )}
      {ready ? <Note tone="hint">{t('skillsRules')}</Note> : null}
    </div>
  )
}
