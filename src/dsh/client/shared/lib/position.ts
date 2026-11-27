/** 浮层像样的高度：下面放不下这么多、上面更宽敞时向上展开。 */
export const POPUP_ROOM = 400
/** 浮层里列表之外的高度：搜索行、间距、内边距；定高度时另留 8px 余量。 */
export const POPUP_CHROME = 48

export interface Anchor {
  /** 浮层的左边、宽度、顶边（版面视口坐标，与 position: fixed 同一套）。 */
  left: number
  width: number
  top: number
  /** 列表的最大高度。 */
  list: number
}

/**
 * 触发按钮此刻在版面里的位置，换算成浮层的落点。移动端软键盘弹出后只有
 * visualViewport 那一块看得见，可视区按它算；被滚动容器 / 裁切容器挡住的部分不算。
 *
 * 下方放不下就向上展开。按钮被滚出可视区时浮层也不收起（只有选中、点到别处才
 * 收起），而是整块夹回可视区内，仍然可以操作。
 */
export function measureAnchor(box: HTMLElement): Anchor {
  const vv = window.visualViewport ?? undefined
  // WebKit 的 client 坐标以可视视口原点计，而 position: fixed 以版面原点计
  // （宿主菜单同样折算）：把量到的矩形统一挪到版面原点
  const webkit = typeof window.CSS !== 'undefined' && typeof window.CSS.supports === 'function'
    && window.CSS.supports('-webkit-backdrop-filter', 'none')
  const shift = webkit && vv !== undefined ? { x: vv.offsetLeft, y: vv.offsetTop } : { x: 0, y: 0 }
  type Box = { top: number; bottom: number; left: number; right: number; width: number; height: number }
  const toLayout = (bounds: Box): Box => (shift.x === 0 && shift.y === 0 ? bounds
    : { ...bounds, top: bounds.top + shift.y, bottom: bounds.bottom + shift.y, left: bounds.left + shift.x, right: bounds.right + shift.x })
  const rect = toLayout(box.getBoundingClientRect())
  const clip = vv === undefined
    ? { top: 0, bottom: window.innerHeight, left: 0, right: window.innerWidth }
    : { top: vv.offsetTop, bottom: vv.offsetTop + vv.height, left: vv.offsetLeft, right: vv.offsetLeft + vv.width }
  for (let node = box.parentElement; node !== null && node !== document.body; node = node.parentElement) {
    const style = getComputedStyle(node)
    if (!/(auto|scroll|hidden|clip)/.test(`${style.overflowY} ${style.overflowX}`)) continue
    const bounds = toLayout(node.getBoundingClientRect())
    clip.top = Math.max(clip.top, bounds.top)
    clip.bottom = Math.min(clip.bottom, bounds.bottom)
    clip.left = Math.max(clip.left, bounds.left)
    clip.right = Math.min(clip.right, bounds.right)
  }
  const below = clip.bottom - rect.bottom
  const above = rect.top - clip.top
  const up = below < POPUP_ROOM && above > below
  // 列表最长到那一侧看得见的高度；再按可视区总高封顶（按钮被键盘盖住时
  // 浮层整块被夹进可视区，不能比可视区还高）
  const list = Math.max(72, Math.min(
    320,
    Math.floor((up ? above : below) - POPUP_CHROME - 8),
    Math.floor(clip.bottom - clip.top - 8 - POPUP_CHROME),
  ))
  const height = POPUP_CHROME + list
  const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), Math.max(high, low))
  return {
    left: clamp(rect.left, clip.left + 4, clip.right - 4 - rect.width),
    width: rect.width,
    top: clamp(up ? rect.top - 4 - height : rect.bottom + 4, clip.top + 4, clip.bottom - 4 - height),
    list,
  }
}
