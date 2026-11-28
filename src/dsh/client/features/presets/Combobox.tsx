import { React } from '@shared/lib/runtime'
import { createPortal } from '@shared/lib/runtime'
import { cn } from '@shared/lib/cn'
import { isTouchUI } from '@shared/hooks/useTouchUI'
import { measureAnchor, type Anchor } from '@shared/lib/position'
import { LAYER } from '@shared/lib/layers'
import { cancelFrame, nextFrame, type Frame } from '@shared/lib/frames'
import { Caret, CheckIcon, CloseIcon } from '@shared/components/icons'
import { useT } from '@features/config/context'

export interface ComboboxOption {
  /** 不透明的序号；选中后只按它查回 `route`，绝不从值里解析（model id 里可能有任何字符）。 */
  key: string
  title: string
  /** 分组名（提供方 / 账号）；相邻的同组项归为一段。 */
  group?: string
  /** 选择框上的文字；缺省同 `title`。 */
  label?: string
  /** 已转小写的匹配串。 */
  search: string
  /** 选中后交出去的值；null 的项只是占位（当前值不在目录中），不可选。 */
  route: unknown | null
}

export interface ComboboxProps {
  value: string
  options: ReadonlyArray<ComboboxOption>
  onPick: (route: unknown) => void
  disabled?: boolean
  /** 这条路由的名字，进各处 aria-label。 */
  name: string
  /** 候选之外的一行说明（目录读取中 / 为空）。 */
  note?: string | null
}

let listSeq = 0

/**
 * 带搜索的下拉选择（与 we-portal 的 WeSelect 同职责）：触发按钮始终是同一个元素、
 * 宽度不随展开变化；点开后浮层里顶上是搜索框、下面是候选列表，输入即时过滤，
 * 方向键在候选间移动，Enter 选中。浮层 portal 到 body（设置面板的内容列自带滚动并
 * 裁切溢出），宽度严格等于触发按钮，下方空间不够时向上展开。
 *
 * 只在用户明确离开时收起：选中一项、点到浮层与按钮之外、Escape、Tab。其余一律不
 * 收起——失焦、页面滚动、窗口缩放都不算（移动端软键盘一弹出就会失焦、滚动、缩放
 * 一齐来）。这些时候浮层只是跟着触发按钮重新定位。触屏上展开后不自动聚焦搜索框
 * （一聚焦软键盘就弹出来），焦点落在浮层本身。
 *
 * 浮层挂在面板 DOM 之外，而设置面板的焦点循环只认自己 DOM 里的焦点：在搜索框里按
 * Tab 时先把焦点同步还给触发按钮，浏览器接着从按钮的位置走向下一个控件。Escape
 * 就地处理，不冒泡给面板。
 */
export function Combobox({ value, options, onPick, disabled, name, note }: ComboboxProps) {
  const t = useT()
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const [active, setActive] = React.useState(-1)
  const [anchor, setAnchor] = React.useState<Anchor | null>(null)
  const [touch, setTouch] = React.useState(false)
  const boxRef = React.useRef<HTMLDivElement | null>(null)
  const triggerRef = React.useRef<HTMLButtonElement | null>(null)
  const popoverRef = React.useRef<HTMLDivElement | null>(null)
  const searchRef = React.useRef<HTMLInputElement | null>(null)
  const [ids] = React.useState(() => ({ popup: `yushe-agent-kit-picker-${++listSeq}`, list: `yushe-agent-kit-list-${++listSeq}` }))
  const selected = options.find(option => option.key === value)
  const needle = query.trim().toLowerCase()
  const shown = needle === '' ? options : options.filter(option => option.search.includes(needle))
  const caption = selected?.label ?? selected?.title

  const close = (refocus: boolean) => {
    setOpen(false)
    setQuery('')
    setActive(-1)
    // 收起后的下一拍把焦点还给触发按钮；不因聚焦而滚动
    if (refocus) setTimeout(() => triggerRef.current?.focus({ preventScroll: true }), 0)
  }
  const openMenu = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled) return
    setTouch(isTouchUI() || (event.nativeEvent as PointerEvent).pointerType === 'touch')
    setAnchor(boxRef.current === null ? null : measureAnchor(boxRef.current))
    setQuery('')
    setActive(-1)
    setOpen(true)
  }
  const choose = (option: ComboboxOption) => {
    close(true)
    if (option.key !== value && option.route !== null) onPick(option.route)
  }

  // 点到浮层与按钮之外：按下或触摸开始即收起
  React.useEffect(() => {
    if (!open) return undefined
    const outside = (target: Node | null) => !boxRef.current?.contains(target) && !popoverRef.current?.contains(target)
    const onDown = (event: Event) => { if (outside(event.target as Node)) close(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('touchstart', onDown, { capture: true, passive: true })
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('touchstart', onDown, { capture: true } as EventListenerOptions)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // 浮层跟着触发按钮走：页面滚动、窗口缩放、软键盘弹出与收起都只是重新定位，
  // 从不因此收起。列表自己滚动不算。
  React.useEffect(() => {
    if (!open) return undefined
    let frame: Frame | 0 = 0
    const relocate = () => {
      frame = 0
      const box = boxRef.current
      if (box === null) return
      const next = measureAnchor(box)
      // 落点没变就不重渲染
      setAnchor(previous => (previous !== null && previous.left === next.left && previous.top === next.top
        && previous.width === next.width && previous.list === next.list ? previous : next))
    }
    const schedule = (event?: Event) => {
      if (event !== undefined && event.type === 'scroll' && popoverRef.current?.contains(event.target as Node)) return
      if (frame === 0) frame = nextFrame(relocate)
    }
    const vv = window.visualViewport
    window.addEventListener('scroll', schedule, true)
    window.addEventListener('resize', schedule)
    vv?.addEventListener?.('resize', schedule)
    vv?.addEventListener?.('scroll', schedule)
    return () => {
      if (frame !== 0) cancelFrame(frame)
      window.removeEventListener('scroll', schedule, true)
      window.removeEventListener('resize', schedule)
      vv?.removeEventListener?.('resize', schedule)
      vv?.removeEventListener?.('scroll', schedule)
    }
  }, [open])

  // 展开后的落焦：桌面直接进搜索框（autoFocus）；触屏落到浮层本身——
  // 读屏会念出「选择模型」对话框，又不会调起软键盘
  React.useEffect(() => {
    if (open && touch) popoverRef.current?.focus({ preventScroll: true })
  }, [open, touch])

  // 高亮项滚进列表的可视区。只滚列表自己：scrollIntoView 会连文档一起滚，
  // 而文档滚动会让触发按钮挪位。
  React.useEffect(() => {
    if (!open) return
    const list = popoverRef.current?.querySelector<HTMLElement>('[role="listbox"]')
    const item = list?.querySelector<HTMLElement>('[data-active="true"]')
    const listBox = list?.getBoundingClientRect()
    const itemBox = item?.getBoundingClientRect()
    if (list === null || list === undefined || listBox === undefined || itemBox === undefined
      || listBox.height === 0 || itemBox.height === 0) return
    // 往上滚时，这一组吸顶的小标题正盖在列表顶上，高亮行要落在它下面
    const heading = item?.closest('[role="group"]')?.firstElementChild as HTMLElement | null
    const sticky = heading === null || heading === undefined ? 0 : heading.offsetHeight
    if (itemBox.top < listBox.top + sticky) list.scrollTop -= listBox.top + sticky - itemBox.top + 4
    else if (itemBox.bottom > listBox.bottom) list.scrollTop += itemBox.bottom - listBox.bottom + 4
  }, [open, active, query])

  // 展开期间变成只读（如保存开始）：收起
  React.useEffect(() => {
    if (open && disabled) close(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, disabled])

  // 一个候选一行：模型名在左，选中项右侧对勾
  const optionRow = ({ option, index }: { option: ComboboxOption; index: number }) => (
    <li
      key={option.key} id={`${ids.list}-${option.key}`} role="option"
      aria-selected={option.key === value} aria-disabled={option.route === null ? 'true' : undefined}
      data-active={index === active ? 'true' : undefined} title={option.title}
      className={cn('yak-option yak-ui flex items-center gap-[5px] box-border min-h-6 px-1.5 py-0.5 rounded-xs cursor-pointer', index === active && 'bg-menu-hover')}
      onMouseEnter={() => setActive(index)} onClick={() => choose(option)}
    >
      <span className="flex-1 basis-0 min-w-0 text-11 leading-[17px] font-normal whitespace-nowrap overflow-hidden text-ellipsis">{option.title}</span>
      <span aria-hidden className="grid place-items-center flex-[0_0_12px]">{option.key === value ? <CheckIcon /> : null}</span>
    </li>
  )

  // 相邻的同组候选归为一段；没有组的候选项自成一段
  const segments = shown.reduce<Array<{ group: string | undefined; rows: Array<{ option: ComboboxOption; index: number }> }>>((acc, option, index) => {
    const last = acc.at(-1)
    const rows = [{ option, index }]
    if (option.group !== undefined && last !== undefined && last.group === option.group) last.rows.push(...rows)
    else acc.push({ group: option.group, rows })
    return acc
  }, [])

  return (
    <div ref={boxRef} className="yak-field yak-ui relative flex-[1_1_240px] min-w-50 max-w-120">
      <button
        ref={triggerRef} type="button" disabled={disabled} title={caption}
        aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? ids.popup : undefined}
        aria-label={`${name} ${t('model')}：${caption ?? ''}`}
        className={cn('yak-trigger yak-ui w-full h-[34px] box-border px-3 flex items-center justify-between gap-2 text-left appearance-none text-13 leading-normal text-ink bg-surface border-[0.5px] border-line-strong rounded-md', disabled ? 'opacity-55 cursor-default' : 'cursor-pointer')}
        onClick={open ? () => close(true) : openMenu}
      >
        <span className="yak-triggerLabel flex-1 basis-0 min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">{caption}</span>
        <Caret open={open} />
      </button>
      {open && anchor !== null ? createPortal(
        <div
          ref={popoverRef} id={ids.popup} role="dialog" aria-label={`${name} ${t('pickModel')}`} tabIndex={-1}
          // 浮层里按下不抢搜索框的焦点：点候选、拖列表滚动条时，输入与方向键
          // 状态都还在。搜索框自身除外——否则鼠标没法定位光标、没法拖选。
          onMouseDown={event => { if ((event.target as HTMLElement).tagName !== 'INPUT') event.preventDefault() }}
          onKeyDown={event => {
            // 输入法组字期间的按键不算操作（回车是上屏，Escape 是取消组字）
            if (event.nativeEvent.isComposing) return
            // 焦点在浮层里的按钮上（清除搜索）：回车 / 空格是按钮自己的事，不去选候选
            if ((event.target as HTMLElement).tagName === 'BUTTON' && (event.key === 'Enter' || event.key === ' ')) return
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              setActive(index => (shown.length === 0 ? -1
                : event.key === 'ArrowDown' ? (index + 1) % shown.length : (index <= 0 ? shown.length : index) - 1))
            } else if (event.key === 'Enter') {
              event.preventDefault()
              const option = shown[active] ?? shown[0]
              if (option !== undefined) choose(option)
            } else if (event.key === 'Tab') {
              // 焦点同步回到触发按钮，默认行为照常：浏览器从按钮的位置走向下一个控件
              close(false)
              triggerRef.current?.focus({ preventScroll: true })
            } else if (event.key === 'Escape') {
              event.preventDefault()
              event.stopPropagation()
              close(true)
            } else if (event.target !== searchRef.current && event.key.length === 1
              && !event.ctrlKey && !event.metaKey && !event.altKey) {
              // 焦点在浮层上时直接打字：转进搜索框
              event.preventDefault()
              setQuery(event.key)
              setActive(-1)
              searchRef.current?.focus()
            }
          }}
          className={cn(`yak-popover yak-ui fixed ${LAYER.popover} grid p-1 box-border border-0 rounded-md yak-menu-fill shadow-popover text-ink outline-none`)}
          style={{ left: anchor.left, width: anchor.width, top: anchor.top }}
        >
          <div className="relative mt-0.5 mb-[3px]">
            <input
              ref={searchRef}
              className={cn('yak-search yak-ui box-border w-full h-7 py-0 pl-[7px] border-0 rounded-md bg-transparent leading-normal text-ink', query === '' ? 'pr-[7px]' : 'pr-[30px]')}
              type="text" role="searchbox" autoFocus={!touch} value={query} placeholder={t('searchModels')}
              spellCheck={false}
              // 占位文字靠样式表里的 .yak-search::placeholder 上色
              aria-label={t('searchModels')} aria-controls={ids.list}
              aria-activedescendant={shown[active] === undefined ? undefined : `${ids.list}-${shown[active].key}`}
              onChange={event => { setQuery(event.target.value); setActive(-1) }}
            />
            {query === '' ? null : (
              <button
                type="button" title={t('clearSearch')} aria-label={t('clearSearch')}
                className="yak-ui absolute top-1/2 right-1 -translate-y-1/2 grid place-items-center w-6 h-6 p-0 border-0 rounded-full bg-transparent text-ink-3 cursor-pointer"
                onClick={() => { setQuery(''); setActive(-1); searchRef.current?.focus() }}
              >
                <CloseIcon />
              </button>
            )}
          </div>
          <ul role="listbox" id={ids.list} aria-label={`${name} ${t('model')}`} className="yak-ui list-none m-0 p-0 max-h-80 overflow-y-auto" style={{ maxHeight: anchor.list }}>
            {segments.map((segment, n) => (segment.group === undefined ? segment.rows.map(optionRow) : (
              // 组间距只加在相邻两组之间
              <li key={`group:${n}`} role="group" aria-labelledby={`${ids.list}-group-${n}`} className={cn('yak-group yak-ui list-none', n > 0 && shown[segment.rows[0].index - 1]?.group !== undefined && 'mt-0.5')}>
                <div id={`${ids.list}-group-${n}`} className="yak-groupHead yak-menu-fill block sticky top-0 z-10 px-1.5 pt-0.5 text-10 font-medium text-ink-faint">{segment.group}</div>
                <ul role="presentation" className="yak-ui list-none m-0 p-0">{segment.rows.map(optionRow)}</ul>
              </li>
            )))}
            {shown.length === 0
              ? <li role="presentation" className="yak-note yak-ui list-none px-2.5 py-2 text-12 leading-normal text-ink-faint">{needle === '' ? (note ?? t('noMatch')) : t('noMatch')}</li>
              : (note === null || note === undefined ? null : <li role="presentation" className="yak-note yak-ui list-none px-2.5 py-2 text-12 leading-normal text-ink-faint">{note}</li>)}
          </ul>
        </div>,
        document.body,
      ) : null}
    </div>
  )
}
