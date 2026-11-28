import { INHERIT } from '@app/constants'

/** 配置里的一条模型路由。 */
export interface Route {
  tool: string
  preset: string
  provider: string
  model: string
  enabled: boolean
  /** 候选链：非空时提供方 / 模型不生效，本面板不编辑它，但保存时不能丢。 */
  candidates?: unknown[]
}

/** 通用默认路由：只有提供方 / 模型（可能带候选链）。 */
export interface FallbackRoute { provider: string; model: string; candidates?: unknown[] }

export interface PresetsSection {
  fallback: FallbackRoute
  routes: Route[]
}

export type RawRoute = Partial<Route> | undefined
type RawFallback = Partial<FallbackRoute> | undefined
export type RawSection = { fallback?: RawRoute; routes?: RawRoute[] } | undefined

/** 候选链非空时原样透传。 */
export const chainOf = (route: RawRoute): unknown[] | undefined =>
  Array.isArray(route?.candidates) && route.candidates.length > 0 ? route.candidates.map(entry => entry) : undefined
const withChain = <T,>(route: RawRoute | RawFallback, copy: T): T & { candidates?: unknown[] } => {
  const chain = chainOf(route)
  return (chain === undefined ? copy : { ...copy, candidates: chain }) as T & { candidates?: unknown[] }
}

/** 跟随会话模型的两种写法：显式 inherit，或提供方与模型都为空。 */
export const follows = (route: { provider: string; model: string }) => route.provider === INHERIT || (route.provider === '' && route.model === '')
/** 指定模型却只填了一半的路由（有候选链时提供方 / 模型本就不生效）。 */
export const isIncomplete = (route: FallbackRoute) => chainOf(route) === undefined && !follows(route)
  && (route.provider === '') !== (route.model === '')
/** 卡片上兜底的标识：预设 id，其次专线工具名。 */
export const labelOf = (route: Route, i: number) => route.preset || route.tool || `#${i + 1}`

export const cloneRoute = (route: RawRoute): Route => withChain(route, {
  tool: route?.tool ?? '',
  preset: route?.preset ?? '',
  provider: route?.provider ?? '',
  model: route?.model ?? '',
  enabled: route?.enabled !== false,
})
export const clonePresets = (section: RawSection): PresetsSection => ({
  fallback: withChain(section?.fallback, {
    provider: section?.fallback?.provider ?? '',
    model: section?.fallback?.model ?? '',
  }),
  routes: Array.isArray(section?.routes) ? section.routes.map(cloneRoute) : [],
})

/** 两条路由是不是同一条：按专线工具名，其次按预设 id。都没有就不算——重放修改时宁可
 *  落空，也不落到别的行上（路由表可能在别处被重排、删行）。 */
export const isSameRoute = (a: Route, b: Route) => ((a.tool ?? '') !== '' && a.tool === b.tool)
  || ((a.preset ?? '') !== '' && a.preset === b.preset)

const sameChain = (a: RawRoute | RawFallback, b: RawRoute | RawFallback) => JSON.stringify(a?.candidates ?? []) === JSON.stringify(b?.candidates ?? [])
const sameRoute = (a: FallbackRoute, b: FallbackRoute) => (follows(a) && follows(b)) || (a.provider === b.provider && a.model === b.model)
const routesEqual = (a: Route[], b: Route[]) => a.length === b.length && a.every((route, i) => {
  const other = b[i]
  return route.tool === other.tool && route.preset === other.preset
    && sameRoute(route, other) && route.enabled === other.enabled && sameChain(route, other)
})
export const presetsEqual = (a: PresetsSection | null, b: PresetsSection | null) => (a === null || b === null ? a === b
  : sameRoute(a.fallback, b.fallback) && sameChain(a.fallback, b.fallback) && routesEqual(a.routes, b.routes))
