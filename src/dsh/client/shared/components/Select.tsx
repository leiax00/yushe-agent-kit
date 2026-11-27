import { React } from '@shared/lib/runtime'
import { createPortal } from '@shared/lib/runtime'
import { cn } from '@shared/lib/cn'
import { Caret, CheckIcon } from './icons'
import { LAYER } from '@shared/lib/layers'

export interface SelectOption { value: string; label: string }
export interface SelectProps {
  'aria-label': string
  value: string
  options: ReadonlyArray<SelectOption>
  onChange: (value: string) => void
  disabled?: boolean
  /** 指向页面上确实画出来的那句说明。 */
  describedBy?: string
  className?: string
}

/** 选中项的查找：当前值不在候选里时显示第一个候选的标签退不了——直接显示值本身。 */
const labelOf = (value: string, options: ReadonlyArray<SelectOption>) => options.find(option => option.value === value)?.label ?? value

const itemsOf = (menu: HTMLElement | null) => Array.from(menu?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? [])

/**
 * 下拉选择（与 we-portal 的 WeSelect 同语义）：按钮触发器 + portal 到 body 的菜单。
 * 底部优先、放不下翻到上方；打开时焦点落在选中项，方向键在项间移动，Home / End
 * 跳两端，Tab / Escape 关闭并把焦点还给触发器，点到别处关闭，滚动 / 缩放跟随重算。
 * 项是 menuitemradio（选中项带对勾）。当前值随 `data-mode` 带在触发器上。
 */
export function Select({ value, options, onChange, disabled, describedBy, className, ...aria }: SelectProps) {
  const ariaLabel = aria['aria-label']
  const [open, setOpen] = React.useState(false)
  const [pos, setPos] = React.useState<{ left: number; top: number; width: number } | null>(null)
  const btnRef = React.useRef<HTMLButtonElement | null>(null)
  const menuRef = React.useRef<HTMLDivElement | null>(null)
  const id = `yushe-agent-kit-sel-${React.useId().replaceAll(':', '')}`

  const place = () => {
    const btn = btnRef.current
    const menu = menuRef.current
    if (btn === null || menu === null) return
    const rect = btn.getBoundingClientRect()
    const width = menu.offsetWidth
    const height = menu.offsetHeight
    const vw = window.innerWidth
    const vh = window.innerHeight
    const left = Math.min(Math.max(rect.left, 6), Math.max(6, vw - width - 6))
    const below = rect.bottom + height + 4 <= vh || rect.top - height - 4 < 6
    const top = below ? Math.min(rect.bottom + 4, Math.max(6, vh - height - 6)) : Math.max(6, rect.top - height - 4)
    setPos(prev => (prev !== null && prev.left === left && prev.top === top && prev.width === rect.width ? prev : { left, top, width: rect.width }))
  }

  const focusBtn = () => btnRef.current?.focus({ preventScroll: true })
  const focusItem = (offset: number) => {
    const items = itemsOf(menuRef.current)
    const current = items.indexOf(document.activeElement as HTMLButtonElement)
    ;(items[(current + offset + items.length) % items.length] ?? items[0])?.focus()
  }

  React.useLayoutEffect(() => {
    if (!open) return
    place()
    const items = itemsOf(menuRef.current)
    ;(items.find(item => item.dataset.value === value) ?? items[0])?.focus()
  })

  React.useEffect(() => {
    if (!open) return undefined
    const follow = () => place()
    const onDown = (event: MouseEvent) => {
      if (btnRef.current?.contains(event.target as Node) || menuRef.current?.contains(event.target as Node)) return
      setOpen(false)
    }
    window.addEventListener('scroll', follow, { capture: true, passive: true })
    window.addEventListener('resize', follow)
    window.addEventListener('mousedown', onDown, { capture: true })
    return () => {
      window.removeEventListener('scroll', follow, { capture: true })
      window.removeEventListener('resize', follow)
      window.removeEventListener('mousedown', onDown, { capture: true })
    }
  }, [open])

  React.useEffect(() => { if (disabled) setOpen(false) }, [disabled])

  const onMenuKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); focusItem(1) }
    else if (event.key === 'ArrowUp') { event.preventDefault(); focusItem(-1) }
    else if (event.key === 'Home') { event.preventDefault(); itemsOf(menuRef.current)[0]?.focus() }
    else if (event.key === 'End') { event.preventDefault(); itemsOf(menuRef.current).at(-1)?.focus() }
    else if (event.key === 'Escape') { event.preventDefault(); setOpen(false); focusBtn() }
    else if (event.key === 'Tab') { setOpen(false); focusBtn() }
  }
  const onBtnKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') { event.preventDefault(); setOpen(false); return }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) { event.preventDefault(); setOpen(true) }
  }

  return (
    <>
      <button
        ref={btnRef} type="button" disabled={disabled} data-mode={value} data-open={open ? 'true' : undefined}
        aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} aria-label={ariaLabel} aria-describedby={describedBy}
        className={cn('yak-selBtn yak-ui flex flex-1 basis-0 min-w-0 items-center gap-1.5 h-7 box-border px-2 text-12 leading-4 text-left text-ink bg-surface border border-line-strong rounded-md cursor-pointer hover:not-disabled:bg-menu-hover disabled:cursor-default', className)}
        onClick={() => setOpen(current => !current)} onKeyDown={onBtnKeyDown}
      >
        <span className="yak-selLabel flex-1 basis-0 min-w-0 whitespace-nowrap overflow-hidden text-ellipsis">{labelOf(value, options)}</span>
        <Caret open={open} />
      </button>
      {open && createPortal(
        <div
          ref={menuRef} id={id} role="menu" aria-label={ariaLabel} tabIndex={-1} onKeyDown={onMenuKeyDown}
          className={cn(`yak-selMenu yak-ui fixed ${LAYER.menu} flex flex-col min-w-0 max-h-50 overflow-y-auto p-1 rounded-md yak-menu-fill shadow-menu outline-none forced-colors:outline-1 forced-colors:outline-solid forced-colors:outline-CanvasText`)}
          style={pos === null ? { visibility: 'hidden' } : { left: pos.left, top: pos.top, minWidth: pos.width }}
        >
          {options.map(option => (
            <button
              key={option.value} type="button" role="menuitemradio" tabIndex={-1} data-value={option.value} aria-checked={option.value === value}
              className="yak-selItem yak-ui flex items-center gap-1.5 box-border min-h-[26px] px-2 py-0.5 border-0 rounded-xs bg-transparent text-12 leading-4 text-left text-ink cursor-pointer hover:not-disabled:bg-menu-hover focus-visible:outline-none focus-visible:bg-menu-hover data-checked:bg-blue-wash data-checked:text-blue-ink data-checked:forced-colors:outline-1 data-checked:forced-colors:outline-solid data-checked:forced-colors:outline-Highlight"
              onClick={() => { onChange(option.value); setOpen(false); focusBtn() }}
            >
              <span aria-hidden className="yak-selCheck grid place-items-center flex-none w-3">{option.value === value ? <CheckIcon /> : null}</span>
              <span className="yak-selLabel flex-1 basis-0 min-w-0 whitespace-nowrap overflow-hidden text-ellipsis">{option.label}</span>
            </button>
          ))}
        </div>,
        document.body,
      )}
    </>
  )
}
