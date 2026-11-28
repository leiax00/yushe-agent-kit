import { React } from '@shared/lib/runtime'
import css from '@styles/tailwind.css'

/**
 * 插件半的全部样式（Tailwind 编译产物，内联成字符串）：随配置页挂载、卸载即移除
 * （组件局部样式的做法，不往宿主的样式表里留东西）。
 */
export function KitStylesheet() {
  return <style data-yak="tabs">{css}</style>
}
