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

/** One kit skill's settings. A line exists only for a skill that differs from
 * the defaults (all three on); lines naming a skill the package no longer
 * ships are ignored and dropped by the next save of the skills page. */
export interface SkillLine {
  /** Skill name as the frontmatter declares it (what `/name` invokes). */
  readonly name: string
  /** Off: the skill leaves the registry — neither the model nor `/name` sees it. */
  readonly enabled: boolean
  /** Whether model-facing catalogs and the skill tool may offer and load it. */
  readonly modelInvocable: boolean
  /** Whether the user may invoke it as `/name`. */
  readonly userInvocable: boolean
}

/** The skills section of the kit-wide configuration. */
export interface SkillsConfigSection {
  readonly items: readonly SkillLine[]
}

/**
 * The whole-kit configuration snapshot the service carries. Sections are
 * per component; adding a configurable component means adding a section here
 * and to the package-root row's Config.
 */
export interface KitConfigSnapshot {
  readonly presets: PresetsConfigSection
  readonly skills: SkillsConfigSection
}

/** A route resolved for registration: `INHERIT`, or a concrete pair. */
export type ResolvedRoute = 'inherit' | PresetFallbackRoute

/** The route that follows the session model: it names no provider or model of
 * its own, so the subagent runs on whatever model the spawning session uses. */
const FOLLOW_SESSION: PresetFallbackRoute = { provider: INHERIT, model: '' }

/** Every default route follows the session model. Naming a fixed model is an
 * explicit choice made in the kit's configuration; nothing here assumes a
 * provider the installation may not have. */
export const DEFAULT_KIT_CONFIG: KitConfigSnapshot = {
  presets: {
    fallback: { ...FOLLOW_SESSION },
    routes: [
      { tool: 'subagent_backend', preset: 'yx-backend', ...FOLLOW_SESSION, enabled: true },
      { tool: 'subagent_frontend', preset: 'yx-frontend', ...FOLLOW_SESSION, enabled: true },
      { tool: 'subagent_docs', preset: 'yx-docs', ...FOLLOW_SESSION, enabled: true },
    ],
  },
  // No line: every shipped skill is on and invocable from both surfaces.
  skills: { items: [] },
}

/**
 * The settings a skill runs with: its own line when the configuration has
 * one, the defaults otherwise. A line with a field absent (hand-written
 * configuration) also takes the default for that field.
 */
export function skillLineOf(section: SkillsConfigSection | undefined, name: string): SkillLine {
  const line = section?.items?.find(item => item?.name === name)
  return {
    name,
    enabled: line?.enabled !== false,
    modelInvocable: line?.modelInvocable !== false,
    userInvocable: line?.userInvocable !== false,
  }
}

/** The section's lines keyed by skill name; a later duplicate wins. */
export function skillLinesOf(section: SkillsConfigSection | undefined): ReadonlyMap<string, SkillLine> {
  const lines = new Map<string, SkillLine>()
  for (const item of section?.items ?? []) {
    if (typeof item?.name === 'string' && item.name !== '') lines.set(item.name, skillLineOf({ items: [item] }, item.name))
  }
  return lines
}

/** The service surface component rows consume. */
export interface KitConfigService {
  /** Current plain snapshot (volatile proxies already unwrapped). */
  get(): KitConfigSnapshot
  /** Subscribe to snapshot changes; returns the unsubscribe function. */
  subscribe(listener: (next: KitConfigSnapshot) => void): () => void
}

/**
 * Read a config value into its plain form, unwrapping every volatile
 * reference at any depth.
 *
 * The Host hands a plugin its resolved Config with each `.volatile()` field
 * (cosmokit `createVolatile`) replaced by a frozen `{ get() }` reference — at
 * whatever nesting level the field sits. Such a reference is neither iterable
 * nor serializable (it walks and stringifies as an empty object), so a plain
 * object holding volatile children is NOT plain yet. The walk mirrors the
 * Host's own `plainConfig`: a reference is replaced by its snapshot, arrays
 * and objects are rebuilt around their unwrapped children.
 */
function toPlain(value: unknown): unknown {
  if (typeof value === 'object' && value !== null && typeof (value as { get?: unknown }).get === 'function') {
    return toPlain((value as { get(): unknown }).get())
  }
  if (Array.isArray(value)) return value.map(toPlain)
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, toPlain(child)]))
  }
  return value
}

/** Read a volatile reference or a plain value into its plain form (recursive). */
export function unwrapVolatile<T>(value: T): T {
  return toPlain(value) as T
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
