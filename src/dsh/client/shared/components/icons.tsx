import { React } from '@shared/lib/runtime'

const svgProps = { viewBox: '0 0 16 16', width: 12, height: 12, fill: 'none', 'aria-hidden': 'true' } as const

/** 对勾：菜单 / 下拉的选中项。只用 currentColor，随文字色。 */
export function CheckIcon() {
  return (
    <svg {...svgProps}>
      <path d="M3 8.5l3.2 3.2L13 5" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** 叉：搜索框里的清除。 */
export function CloseIcon() {
  return (
    <svg {...svgProps}>
      <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
    </svg>
  )
}

/** 下箭头：选择框的展开指示；`open` 时朝上。 */
export function Caret({ open = false }: { open?: boolean }) {
  return (
    <span aria-hidden="true" className={open ? 'yak-selCaret yak-ui inline-flex flex-none text-10 opacity-60 rotate-180' : 'yak-selCaret yak-ui inline-flex flex-none text-10 opacity-60'}>
      ▾
    </span>
  )
}
