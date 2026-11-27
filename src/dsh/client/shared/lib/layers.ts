/**
 * 浮层层级。宿主的面板 / 弹窗自己就在 1000 ~ 1101 层（见 ui-plugin-manager、
 * ui-primitives 各 module.css），portal 到 body 的浮层必须高于它们，否则弹出来了
 * 也被压在页面后面。
 */
export const LAYER = {
  /** 模型下拉（带搜索的候选浮层）。 */
  popover: 'z-[1101]',
  /** 菜单：调用方下拉。要盖得住模型下拉之外的一切，包括气泡所指向的触发器。 */
  menu: 'z-[1102]',
  /** 轻提示气泡：永远最上面。 */
  tip: 'z-[1103]',
} as const
