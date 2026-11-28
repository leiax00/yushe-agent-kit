import { React } from '@shared/lib/runtime'
import { LinkButton, Note } from './Text'

export interface FilterBarProps {
  value: string
  onChange: (value: string) => void
  /** 输入框的名字兼占位文字（「筛选 Agent 预设」）。 */
  label: string
  /** 有筛选词时的匹配计数。 */
  count?: string
  clearLabel: string
}

/**
 * 筛选框 + 清除 + 匹配计数（Agent 卡片与技能卡片共用）。只影响显示，不动配置。
 * 有筛选词时 Escape 先清空筛选、不关设置面板；组字期间的 Escape 是取消输入。
 */
export function FilterBar({ value, onChange, label, count, clearLabel }: FilterBarProps) {
  const inputRef = React.useRef<HTMLInputElement | null>(null)
  return (
    <div className="yak-ui flex flex-wrap items-center gap-2.5">
      <input
        ref={inputRef} type="text" role="searchbox" value={value} placeholder={label} aria-label={label} spellCheck={false}
        className="yak-filter h-[34px] box-border flex-[0_1_320px] min-w-45 px-3 text-13 leading-normal text-ink bg-surface border border-line-strong rounded-md"
        onChange={event => onChange(event.target.value)}
        onKeyDown={event => {
          if (event.key !== 'Escape' || value === '' || event.nativeEvent.isComposing) return
          event.preventDefault()
          event.stopPropagation()
          onChange('')
        }}
      />
      {value === '' ? null : (
        // 清除按钮点完自己就卸载了：焦点先交还筛选框，别丢在 body 上
        <LinkButton className="m-0" onClick={() => { onChange(''); inputRef.current?.focus({ preventScroll: true }) }}>{clearLabel}</LinkButton>
      )}
      {value.trim() === '' || count === undefined ? null : <Note tone="hint">{count}</Note>}
    </div>
  )
}
