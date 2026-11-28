import { React } from '@shared/lib/runtime'
import { cn } from '@shared/lib/cn'

export interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  /** 读屏用的名字；必填——开关旁可以没有可见文字，但读屏总得知道它是什么。 */
  'aria-label': string
  'aria-describedby'?: string
  disabled?: boolean
  title?: string
  /** 开关右侧的可见文字；省略则只有拨杆。 */
  label?: React.ReactNode
  className?: string
}

/**
 * 拨杆开关（与 we-portal 的 WeSwitch 同形）：input 视觉上隐掉但仍可聚焦，
 * 轨道 + 圆点用 peer 变体画；选中着品牌色，暗色主题下略提亮保证对比。
 * 高对比模式下轨道描边、圆点用系统色；「减少动态效果」时去掉滑动过渡。
 */
export function Switch({ checked, onChange, disabled, title, label, className, ...aria }: SwitchProps) {
  return (
    <label title={title} className={cn('yak-switch yak-ui inline-flex items-center gap-2 text-12 leading-4 text-ink-3', disabled ? undefined : 'cursor-pointer', className)}>
      <input
        type="checkbox" className="yak-switchBox yak-sr-only peer" checked={checked} disabled={disabled}
        onChange={event => onChange(event.target.checked)} {...aria}
      />
      <span aria-hidden className="yak-switchTrack relative flex-none w-8 h-[18px] rounded-full bg-[color-mix(in_srgb,var(--dsw-alias-label-primary)_16%,transparent)] transition-colors duration-150 peer-checked:bg-blue dark:peer-checked:bg-[color-mix(in_srgb,var(--dsw-alias-brand-primary)_85%,#fff)] peer-disabled:opacity-45 peer-focus-visible:outline-2 peer-focus-visible:outline-solid peer-focus-visible:outline-focus-ring peer-focus-visible:outline-offset-1 forced-colors:outline-1 forced-colors:outline-solid forced-colors:outline-ButtonText motion-reduce:transition-none after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:size-3.5 after:rounded-full after:bg-on-knob after:shadow-[0_1px_2px_rgb(20_20_19/20%)] after:transition-transform after:duration-150 after:peer-checked:translate-x-3.5 after:forced-colors:bg-ButtonText after:motion-reduce:transition-none" />
      {label === undefined ? null : label}
    </label>
  )
}
