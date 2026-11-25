/**
 * The kit-wide configuration service: one snapshot container provided by the
 * package-root row (`config/entry.ts`) and consumed by the component rows
 * through `ctx.inject(['kitConfig'], …)` (soft dependency — a component row
 * still runs with the defaults when the config row is switched off).
 *
 * Provided as a plain object through `ctx.provide('kitConfig', …)`, so the
 * package keeps its zero-runtime-dependency stance (no cordis import).
 */

/** Sentinel provider value: follow the parent session's model route.
 * A route resolved to `INHERIT` omits `agentOptions`, and the spawn provider
 * merges over the parent route — so the child runs on whatever model the
 * calling session uses. */
export const INHERIT = 'inherit'

/** Model route for one trunk subagent line. `provider: 'inherit'` (with an
 * empty `model`) follows the parent session; an explicit candidate chain in
 * `candidates` is probed in order at registration time. */
export interface PresetRouteLine {
  readonly tool: string
  readonly preset: string
  readonly provider: string
  readonly model: string
  readonly enabled: boolean
  /** Explicit candidate chain, probed in order: each entry is `INHERIT` or
   * `{provider, model}`. Omitted when the single `provider`/`model` pair (plus
   * the automatic `INHERIT` tail) is enough. */
  readonly candidates?: readonly (string | PresetFallbackRoute)[]
}

/** Fallback model route for the generic subagent line; same semantics as a
 * route's primary pair. */
export interface PresetFallbackRoute {
  readonly provider: string
  readonly model: string
  readonly candidates?: readonly (string | PresetFallbackRoute)[]
}

/** The presets section of the kit-wide configuration. */
export interface PresetsConfigSection {
  readonly fallback: PresetFallbackRoute
  readonly routes: readonly PresetRouteLine[]
}

/**
 * The whole-kit configuration snapshot the service carries. Sections are
 * per component; adding a configurable component means adding a section here
 * and to the package-root row's Config.
 */
export interface KitConfigSnapshot {
  readonly presets: PresetsConfigSection
}

/** A route resolved for registration: `INHERIT`, or a concrete pair. */
export type ResolvedRoute = 'inherit' | PresetFallbackRoute

/** Default routes mirror the previous per-preset YAML declarations; a route
 * can switch to the codex (ChatGPT subscription) channel or `inherit` in the
 * kit's configuration. */
export const DEFAULT_KIT_CONFIG: KitConfigSnapshot = {
  presets: {
    fallback: { provider: 'zai-coding-cn', model: 'glm-5.3' },
    routes: [
      { tool: 'subagent_backend', preset: 'yx-backend', provider: 'zai-coding-cn', model: 'glm-5.3', enabled: true },
      { tool: 'subagent_frontend', preset: 'yx-frontend', provider: 'zai-coding-cn', model: 'glm-5.3', enabled: true },
      { tool: 'subagent_docs', preset: 'yx-docs', provider: 'zai-coding-cn', model: 'glm-5.3', enabled: true },
    ],
  },
}

/** The service surface component rows consume. */
export interface KitConfigService {
  /** Current plain snapshot (volatile proxies already unwrapped). */
  get(): KitConfigSnapshot
  /** Subscribe to snapshot changes; returns the unsubscribe function. */
  subscribe(listener: (next: KitConfigSnapshot) => void): () => void
}

/** Read a volatile proxy or a plain value into its plain form. */
export function unwrapVolatile<T>(value: T): T {
  const live = value as { get?: () => T }
  return typeof live?.get === 'function' ? live.get() : value
}

/** Candidate chain of one route: the explicit `candidates` when present,
 * otherwise the primary pair; the tail is always `INHERIT` so probing can
 * never run out of options. */
export function routeChain(route: PresetRouteLine | PresetFallbackRoute): readonly ResolvedRoute[] {
  const explicit = route.candidates === undefined || route.candidates.length === 0
    ? undefined
    : route.candidates.map((entry): ResolvedRoute =>
      typeof entry === 'string' ? INHERIT : { provider: entry.provider, model: entry.model })
  const chain: ResolvedRoute[] = explicit !== undefined
    ? [...explicit]
    : route.provider === INHERIT || route.provider === '' ? [INHERIT] : [{ provider: route.provider, model: route.model }]
  const last = chain[chain.length - 1]
  if (last !== INHERIT) chain.push(INHERIT)
  return chain
}

/**
 * Create the kitConfig service instance. `publish(next)` is the internal
 * write face reserved for the owning config row; the effect disposer handed
 * back closes the service so a row that unloads stops notifying.
 */
export function createKitConfigService(initial: KitConfigSnapshot): {
  service: KitConfigService
  publish(next: KitConfigSnapshot): void
  close(): void
} {
  let snapshot = initial
  let closed = false
  const listeners = new Set<(next: KitConfigSnapshot) => void>()
  return {
    service: {
      get: () => snapshot,
      subscribe(listener) {
        listeners.add(listener)
        return () => { listeners.delete(listener) }
      },
    },
    publish(next) {
      if (closed || next === snapshot) return
      snapshot = next
      for (const listener of [...listeners]) {
        try {
          listener(next)
        } catch {
          /* a broken consumer must not break the broadcast */
        }
      }
    },
    close() {
      closed = true
      listeners.clear()
    },
  }
}
