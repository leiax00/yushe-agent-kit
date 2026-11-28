/**
 * Presets row: declares the whole yx agent-preset family.
 *
 * The four preset definitions are built from the fixed skeleton
 * (`skeleton.ts`) plus the `presets` section of the kit-wide configuration
 * owned by the package-root row. This row consumes the `kitConfig` service
 * through a soft `ctx.inject`: when the config row is active, routes follow
 * its live snapshot and every change re-registers the presets in place; when
 * it is switched off, the row still runs on the built-in defaults.
 *
 * Before registration each route's candidate chain is resolved through the
 * Host's llm service (`ctx.get('llm')`): the first candidate whose provider
 * advertises the model wins, `inherit` always wins when reached, and the
 * chain's tail is `inherit`, so a dead model route degrades to following the
 * parent session instead of failing the spawn.
 */
import {
  DEFAULT_KIT_CONFIG,
  INHERIT,
  routeChain,
  unwrapVolatile,
  type KitConfigService,
  type KitConfigSnapshot,
  type PresetFallbackRoute,
  type PresetsConfigSection,
  type ResolvedRoute,
} from '../../config/kit-config.js'
import { buildPresetDefinitions, type PresetDefinition, type ResolvedPresetsConfig } from './skeleton.js'

/** Structural context surface this entry touches. */
interface PresetsContext {
  readonly agentPresets: {
    register(definition: PresetDefinition): Promise<() => Promise<void>>
  }
  readonly logger?: { warn(message: string): void }
  get?<T = unknown>(name: string): T | undefined
  effect(execute: () => () => Promise<void> | void, label?: string): void
  inject<S>(names: string[], closure: (scope: S) => void): void
}

/** The Host llm service subset used for candidate probing. */
interface LlmProbe {
  listModels(provider: string): Promise<readonly { id: string }[]>
}

/** Cordis plugin identity. */
export const name = 'yushe-agent-kit-presets'
/** Hard services only: kitConfig and llm are soft lookups below. */
export const inject = ['agentPresets']

export async function apply(ctx: PresetsContext): Promise<void> {
  /** Routes to register with; live while the kitConfig service is served. */
  let current: KitConfigSnapshot = DEFAULT_KIT_CONFIG
  /** Currently held preset disposers; replaced on every re-registration. */
  let disposers: (() => Promise<void>)[] = []
  /** Serialized section the held registrations were built from. */
  let registeredKey = ''

  /**
   * Resolve one candidate chain into a single route. `inherit` wins the
   * moment it is reached; a concrete pair wins when its provider advertises
   * the model; a provider whose catalog cannot be read (probe error, not a
   * missing model) is trusted rather than skipped.
   */
  const resolveRoute = async (llm: LlmProbe | undefined, chain: readonly ResolvedRoute[]): Promise<ResolvedRoute> => {
    for (const candidate of chain) {
      if (candidate === INHERIT) return candidate
      if (llm === undefined) return candidate
      try {
        const models = await llm.listModels(candidate.provider)
        // 模型不在目录：确定不可用，继续下一个候选。
        if (models.some(model => model.id === candidate.model)) return candidate
      } catch {
        // 目录读不出来：未知而非不可用，信任该候选。
        return candidate
      }
    }
    return INHERIT
  }

  /** The plain presets section of one snapshot (defaults when it carries none). */
  const sectionOf = (snapshot: KitConfigSnapshot): PresetsConfigSection =>
    unwrapVolatile(snapshot.presets) ?? DEFAULT_KIT_CONFIG.presets

  /**
   * Comparable form of one section: it decides whether a broadcast changes
   * the presets. Key order is fixed and an absent candidate chain equals an
   * empty one (the schema resolves an unset `candidates` to `[]`), so the
   * built-in defaults compare equal to an untouched live config.
   */
  const sectionKey = (section: PresetsConfigSection): string => JSON.stringify({
    fallback: { provider: section.fallback.provider, model: section.fallback.model, candidates: section.fallback.candidates ?? [] },
    routes: (section.routes ?? []).map(line => ({
      tool: line.tool, preset: line.preset, provider: line.provider, model: line.model,
      enabled: line.enabled !== false, candidates: line.candidates ?? [],
    })),
  })

  /** Resolve the snapshot's section into the skeleton's input shape. */
  const resolveSection = async (section: PresetsConfigSection): Promise<ResolvedPresetsConfig> => {
    const llm = ctx.get?.('llm') as LlmProbe | undefined
    const fallback = await resolveRoute(llm, routeChain(section.fallback))
    const routes = []
    for (const line of section.routes ?? []) {
      routes.push({ tool: line.tool, preset: line.preset, enabled: line.enabled !== false, route: await resolveRoute(llm, routeChain(line)) })
    }
    return { fallback, routes }
  }

  /** Build every preset definition one snapshot declares. */
  const resolveDefinitions = async (snapshot: KitConfigSnapshot): Promise<readonly PresetDefinition[]> =>
    buildPresetDefinitions(await resolveSection(sectionOf(snapshot)))

  /** Register a resolved set; a definition the registry refuses is logged and skipped. */
  const registerAll = async (definitions: readonly PresetDefinition[]): Promise<(() => Promise<void>)[]> => {
    const fresh: (() => Promise<void>)[] = []
    for (const definition of definitions) {
      try {
        fresh.push(await ctx.agentPresets.register(definition))
      } catch (error) {
        ctx.logger?.warn(`yushe-agent-kit-presets: preset "${definition.id}" 注册失败: ${String(error)}`)
      }
    }
    return fresh
  }

  disposers = await registerAll(await resolveDefinitions(current))
  registeredKey = sectionKey(sectionOf(current))

  // Serial re-registration: a burst of kitConfig updates collapses into one
  // pass; an update arriving mid-pass runs another one right after. The new
  // set is resolved BEFORE the old registrations are disposed, and a
  // snapshot equal to what is already registered causes no churn — so old
  // registrations only ever make way for a set that is ready to take over.
  let rerunning = false
  let pending = false
  const reRegister = async (): Promise<void> => {
    pending = true
    if (rerunning) return
    rerunning = true
    try {
      while (pending) {
        pending = false
        const snapshot = current
        const key = sectionKey(sectionOf(snapshot))
        if (key === registeredKey) continue
        let definitions: readonly PresetDefinition[]
        try {
          definitions = await resolveDefinitions(snapshot)
        } catch (error) {
          ctx.logger?.warn(`yushe-agent-kit-presets: 路由解析失败，保留当前已注册的预设: ${String(error)}`)
          continue
        }
        registeredKey = key
        const old = disposers
        disposers = []
        await Promise.allSettled(old.map(dispose => dispose()))
        disposers = await registerAll(definitions)
      }
    } finally {
      rerunning = false
    }
  }

  // cordis `ctx.effect(execute)` runs `execute` immediately and treats its
  // return value as the fiber disposer; returning the unregister step —
  // instead of passing it as the effect body — keeps the presets registered
  // until this row unloads.
  ctx.effect(() => async () => {
    await Promise.allSettled(disposers.map(dispose => dispose()))
  }, 'yushe-agent-kit-presets: unregister presets')

  // Soft dependency on the config row's service: absent means the config row
  // is switched off and the built-in defaults keep serving.
  if (typeof ctx.inject === 'function') {
    ctx.inject<{ readonly kitConfig: KitConfigService }>(['kitConfig'], (scope) => {
      const service = scope.kitConfig
      // The service object closes with its owning row; follow the live value
      // right away (it may differ from the defaults apply started with) and
      // re-register on every broadcast.
      const unsubscribe = service.subscribe(next => {
        current = next
        void reRegister()
      })
      current = service.get()
      void reRegister()
      ctx.effect(() => unsubscribe, 'yushe-agent-kit-presets: kitConfig subscription')
    })
  }
}
