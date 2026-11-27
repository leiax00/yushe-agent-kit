import type * as ReactType from 'react'
import type * as ReactDOMType from 'react-dom'

/**
 * React 的运行时绑定。
 *
 * 宿主的模块加载器把 React 经 factory 的 `require` 参数注入（浏览器里只有那一份，
 * 插件不得自带）。源码是 ESM 模块、由 esbuild 打成一个文件，静态 import 会在
 * 脚本求值时、factory 被调用之前就执行——那时 `require` 还不存在。所以各模块
 * 一律 `import { React } from '@shared/lib/runtime'`：这是对模块里 `let` 的活绑定，
 * 用到时（渲染时）才取值，那时 main.tsx 已经在 factory 里装好了。
 */
export let React: typeof ReactType
export let createPortal: typeof ReactDOMType.createPortal

/** 在 factory 里、创建任何组件之前调用一次。 */
export function installRuntime(react: typeof ReactType, dom: typeof ReactDOMType) {
  React = react
  createPortal = dom.createPortal.bind(dom)
}
