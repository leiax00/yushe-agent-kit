import { React } from '@shared/lib/runtime'

export interface TabItem<K extends string = string> {
  key: K
  label: string
  /** 那一页有没存进去的东西：文字后一枚圆点，读屏念一句说明。 */
  marked?: string
}

export interface SegmentedTabsProps<K extends string = string> {
  tabs: ReadonlyArray<TabItem<K>>
  value: K
  onChange: (key: K) => void
  /** 页签组的 id 前缀：各页签与面板的 id 由此派生（同一页面可能挂着不止一组）。 */
  idPrefix: string
  'aria-label'?: string
}

const PILL_ATTR = 'data-pill'
const PILL_PROPERTIES = ['--yak-pill-x', '--yak-pill-y', '--yak-pill-w', '--yak-pill-h'] as const

/**
 * 把高亮块摆到当前页签上：按实际布局量（页签文案长短不一、窄容器换行时仍对得上），
 * 写成分组元素上的 CSS 变量。分组元素还没有布局（面板尚未显示）时撤掉 data-pill，
 * 由当前页签自己着色，等有了布局再量。两个盒子都按视口像素读，再折回分组元素
 * 自己的 CSS 像素：面板带缩放动画打开时高亮块仍落在页签上。
 */
export function placePill(group: HTMLElement | null): void {
  if (group === null) return
  const item = group.querySelector<HTMLElement>(':scope > [data-active]')
  const box = group.getBoundingClientRect()
  if (item === null || group.offsetWidth === 0 || box.width === 0) {
    group.removeAttribute(PILL_ATTR)
    for (const property of PILL_PROPERTIES) group.style.removeProperty(property)
    return
  }
  const scale = box.width / group.offsetWidth
  const itemBox = item.getBoundingClientRect()
  const values = [
    (itemBox.left - box.left) / scale - group.clientLeft,
    (itemBox.top - box.top) / scale - group.clientTop,
    itemBox.width / scale,
    itemBox.height / scale,
  ]
  values.forEach((value, index) => {
    group.style.setProperty(PILL_PROPERTIES[index], `${Math.round(value * 100) / 100}px`)
  })
  if (!group.hasAttribute(PILL_ATTR)) group.setAttribute(PILL_ATTR, '')
}

/**
 * 分段页签栏（样式见 styles/components.css 的 .yak-tabs / .yak-tab）：浅色轨道铺满
 * 内容宽，页签等宽，高亮块随选中项滑动。方向键在页签间循环，Home / End 跳两端，
 * 按键即选中、焦点跟着走。
 */
export function SegmentedTabs<K extends string>({ tabs, value, onChange, idPrefix, 'aria-label': ariaLabel }: SegmentedTabsProps<K>) {
  const groupRef = React.useRef<HTMLDivElement | null>(null)
  React.useLayoutEffect(() => { placePill(groupRef.current) }, [value, tabs.length])
  // 轨道或页签的尺寸变了（字体到位、容器变宽变窄、窄到换行）重量一次
  React.useLayoutEffect(() => {
    const group = groupRef.current
    if (group === null || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(() => { placePill(group) })
    observer.observe(group)
    for (const item of Array.from(group.children) as HTMLElement[]) observer.observe(item)
    return () => { observer.disconnect() }
  }, [])

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
    const current = buttons.indexOf((event.target as HTMLElement).closest('[role="tab"]') as HTMLButtonElement)
    if (current < 0 || buttons.length === 0) return
    event.preventDefault()
    const next = event.key === 'Home' ? 0
      : event.key === 'End' ? buttons.length - 1
        : (current + (event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length
    onChange(tabs[next].key)
    buttons[next]?.focus()
  }

  return (
    <div ref={groupRef} className="yak-tabs yak-ui" role="tablist" aria-label={ariaLabel} onKeyDown={onKeyDown}>
      {tabs.map(tab => {
        const active = tab.key === value
        return (
          <button
            key={tab.key} type="button" role="tab" id={`${idPrefix}-${tab.key}`} aria-selected={active} aria-controls={`${idPrefix}-panel`}
            data-active={active ? 'true' : undefined} tabIndex={active ? 0 : -1} className="yak-tab" onClick={() => onChange(tab.key)}
          >
            <span className="yak-tabLabel" data-marked={tab.marked ? 'true' : undefined}>
              {tab.label}
              {tab.marked ? <span className="yak-sr-only">（{tab.marked}）</span> : null}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** 页签面板的 id（与 SegmentedTabs 的 idPrefix 配对）。 */
export const panelId = (idPrefix: string) => `${idPrefix}-panel`
