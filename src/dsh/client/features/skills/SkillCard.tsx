import { React } from '@shared/lib/runtime'
import { Switch } from '@shared/components/Switch'
import { Select, type SelectOption } from '@shared/components/Select'
import { Tip } from '@shared/components/Tip'
import { Note } from '@shared/components/Text'
import { useT } from '@features/config/context'
import type { SkillEntry } from '@features/config/stores'
import type { SkillLine } from './model'
import { modeOf, offeredModes, type InvocationMode } from './invocation'

export interface SkillCardProps {
  skill: SkillEntry
  line: SkillLine
  /** 整页只读（宿主未开放写入）。 */
  readonly: boolean
  /** 说明文字的 id 前缀：同一页里各卡片不相同，供开关 / 下拉的 aria-describedby 指过来。 */
  hintPrefix: string
  onToggle: (enabled: boolean) => void
  onModeChange: (mode: InvocationMode) => void
}

const MODE_LABEL: Record<InvocationMode, 'optAll' | 'optModel' | 'optUser' | 'optNeither'> = {
  all: 'optAll', model: 'optModel', user: 'optUser', neither: 'optNeither',
}

/**
 * 一个技能一张卡片：名称 + 启用开关、简介（至多两行，被截断的悬停看全文）、底部
 * 一个「调用方」下拉。关掉的技能谈不上从哪里调用：下拉跟着变灰；加载不了的技能
 * 只说明原因。说明不只靠悬停提示——关掉时、不开放调用时，名字下一枚小标签，
 * 开关与下拉经 aria-describedby 指向那句全文。
 */
export function SkillCard({ skill, line, readonly, hintPrefix, onToggle, onModeChange }: SkillCardProps) {
  const t = useT()
  const broken = skill.error !== undefined
  const nobody = line.enabled && !line.modelInvocable && !line.userInvocable
  const noteId = `${hintPrefix}-${skill.name}`
  const full = broken ? t('skillBroken') + String(skill.error).split('\n')[0]
    : !line.enabled ? t('skillOffNote') : nobody ? t('nobodyMayInvoke') : ''
  const note = broken
    ? <Note tone="error" alert id={noteId} title={full}>{full}</Note>
    : !line.enabled || nobody ? (
      <div title={full} className="yak-ui mt-1 flex items-center gap-1.5 overflow-hidden">
        <span className="yak-tag yak-ui flex-none text-11 leading-4 font-normal px-1.5 rounded-xs bg-code-bg text-ink-3">{t(!line.enabled ? 'offTag' : 'nobodyTag')}</span>
        <span className="yak-sr-only" id={noteId}>{full}</span>
      </div>
    ) : null
  const describedBy = note === null ? undefined : noteId
  const locked = readonly || broken
  const mode = modeOf(line)
  const options: SelectOption[] = offeredModes(mode).map(value => ({ value, label: t(MODE_LABEL[value]) }))

  return (
    <div
      role="group" aria-label={skill.name} data-skill={skill.name} data-state={line.enabled ? undefined : 'off'}
      className="yak-card yak-ui flex flex-col gap-2 px-3.5 py-3 border border-line rounded-md bg-card"
    >
      <div className="yak-ui flex items-start justify-between gap-3">
        <div className="yak-ui min-w-0 flex-1 basis-0">
          <div title={skill.name} className="yak-ui text-13 font-medium leading-5 tracking-[0.01em] [overflow-wrap:anywhere] text-ink">{skill.name}</div>
        </div>
        <Switch
          checked={line.enabled && !broken} disabled={locked} title={t('skillEnabledHint')}
          aria-label={`${skill.name} ${t('enabled')}`} aria-describedby={describedBy} onChange={onToggle}
        />
      </div>
      {broken ? note : (
        <>
          {skill.description ? (
            <Tip as="div" onlyWhenTruncated content={skill.description}>
              <p data-yak-overflow="true" className="yak-skillDesc yak-ui m-0 yak-clamp-2 text-12 leading-[18px] text-ink-3">{skill.description}</p>
            </Tip>
          ) : null}
          <div className={line.enabled ? 'yak-ui grid gap-1.5 mt-auto pt-2.5 border-t border-dashed border-line' : 'yak-ui grid gap-1.5 mt-auto pt-2.5 border-t border-dashed border-line opacity-55'}>
            <span className="yak-ui flex items-center gap-2">
              <span className="yak-ui flex-none text-12 leading-4 text-ink-3">{t('invocationLabel')}</span>
              <Select
                aria-label={`${skill.name} ${t('invocationLabel')}`} value={mode} options={options}
                disabled={locked || !line.enabled} describedBy={describedBy} onChange={value => onModeChange(value as InvocationMode)}
              />
            </span>
          </div>
          {note}
        </>
      )}
    </div>
  )
}
