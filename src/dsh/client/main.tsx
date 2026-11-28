/**
 * 浏览器半入口：向 DSH 客户端模块加载器注册懒工厂（id = 包名）。
 *
 * factory 被调用时才注入 React、创建插件——工厂本身保持无副作用。
 * 加载器约定的格式与构建见 scripts/build-client.mjs。
 */
import { installRuntime } from './shared/lib/runtime'
import { createClient } from './plugin'

declare global {
  interface Window {
    __ModuleLoader__?: { load(module: { id: string; factory: (require: (id: string) => any) => unknown }): void }
  }
}

const BUNDLE_NAME = '@leiax00/yushe-agent-kit'

window.__ModuleLoader__?.load({
  id: BUNDLE_NAME,
  factory(require: (id: string) => any) {
    installRuntime(require('react'), require('react-dom'))
    return createClient()
  },
})
