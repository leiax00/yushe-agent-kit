/** 触屏判定：主输入是触摸 / 无悬停。 */
const TOUCH_QUERY = '(hover: none), (pointer: coarse)'

/** 这次会话里是否碰过屏幕（触屏上展开下拉时不自动聚焦搜索框）。 */
let touched = false

export function isTouchUI(): boolean {
  return touched || window.matchMedia?.(TOUCH_QUERY)?.matches === true
}

/** 记录这次会话里的触摸：装上插件就生效，第一次点按之前就在了。返回撤销函数。 */
export function armTouch(): () => void {
  const mark = () => { touched = true }
  window.addEventListener('touchstart', mark, { capture: true, passive: true })
  return () => {
    window.removeEventListener('touchstart', mark, { capture: true })
    touched = false
  }
}
