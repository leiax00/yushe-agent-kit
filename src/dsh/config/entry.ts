/**
 * Package-root row: the kit's own configuration center.
 *
 * This row loads the `.` export and owns the whole-kit Config — one volatile
 * container with a section per component (`presets`, `skills`). It is also
 * what carries the browser half: the client-modules scanner serves `./client`
 * only for a package-root row, and subpath component rows are not client
 * rows.
 *
 * On the host side this row:
 * - provides the `kitConfig` service (snapshot + change broadcast) consumed
 *   by component rows through a soft `ctx.inject`;
 * - listens on `settings/document-updated` so official volatile edits reach
 *   the RUNNING config in place and rebroadcast without a fiber restart;
 * - serves the read-only `/yushe-agent-kit/catalog` route: what the package
 *   ships (its skills), which the skills config page lists beside the
 *   configuration the settings channel already carries.
 *
 * See `route.ts` for the catalog route and `kit-config.ts` for the service.
 */
import z from '@deepseek-ai/schemastery'
import {
  DEFAULT_KIT_CONFIG,
  createKitConfigService,
  unwrapVolatile,
  type KitConfigSnapshot,
  type PresetFallbackRoute,
  type PresetRouteLine,
  type PresetsConfigSection,
  type SkillLine,
  type SkillsConfigSection,
} from './kit-config.js'
import { scanKitSkills } from '../components/skills/catalog.js'
import { registerCatalogRoute, type CatalogSkill } from './route.js'

/** Structural context surface this entry touches. */
interface ConfigRowContext {
  readonly fiber?: {
    readonly entry?: { readonly options: { readonly id?: string } }
  }
  readonly logger?: { warn(message: string): void }
  effect(execute: () => () => Promise<void> | void, label?: string): void
  on(event: string, listener: (...args: unknown[]) => void): void
  get?<T = unknown>(name: string): T | undefined
  inject<S>(names: string[], closure: (scope: S) => void): void
  provide(name: string, service: unknown): void
}

/** Cordis plugin identity. */
export const name = 'yushe-agent-kit'
/** No hard services: the webServer route rides a scoped inject. */
export const inject: string[] = []

/** Schemastery-facing (mutable) shape of the container; apply reads the snapshot. */
type KitConfigInput = { presets: PresetsConfigSection; skills: SkillsConfigSection }

/** Mutable mirror of a readonly default for schemastery's `.default()` typing
 * (schemastery expects mutable plain shapes; the shared defaults are readonly). */
const asMutable = <T>(value: T): never => value as never

const candidate = z.union([
  z.object({ provider: z.string(), model: z.string() }),
  z.string(),
])

export const Config: z<KitConfigInput> = z.object({
  presets: z.object({
    // schemastery resolves `required` before `default`, so a defaulted field
    // must not be required: an absent key falls back to the default instead
    // of throwing while the row loads (the pet card's own schema style).
    fallback: z.object({
      // 'inherit' (with an empty model) follows the parent session's route.
      provider: z.string().default(DEFAULT_KIT_CONFIG.presets.fallback.provider),
      model: z.string().default(DEFAULT_KIT_CONFIG.presets.fallback.model),
      // Explicit candidate chain probed in order; each entry is 'inherit' or
      // a {provider, model} pair. The chain always gains an 'inherit' tail.
      candidates: z.array(candidate),
    }).volatile().default(DEFAULT_KIT_CONFIG.presets.fallback as never),
    routes: z.array(z.object({
      tool: z.string(),
      preset: z.string(),
      provider: z.string(),
      model: z.string(),
      enabled: z.boolean().default(true),
      candidates: z.array(candidate),
    })).volatile().default(DEFAULT_KIT_CONFIG.presets.routes as never),
  }).default(asMutable(DEFAULT_KIT_CONFIG.presets)),
  skills: z.object({
    // One line per skill that differs from the defaults (all three on).
    items: z.array(z.object({
      name: z.string(),
      enabled: z.boolean().default(true),
      modelInvocable: z.boolean().default(true),
      userInvocable: z.boolean().default(true),
    })).volatile().default(asMutable<readonly SkillLine[]>(DEFAULT_KIT_CONFIG.skills.items)),
  }).default(asMutable(DEFAULT_KIT_CONFIG.skills)),
}).default({}) as unknown as z<KitConfigInput>

export function apply(ctx: ConfigRowContext, config: KitConfigInput = {} as KitConfigInput): void {
  const entryId = ctx.fiber?.entry?.options?.id ?? name

  /**
   * Project the row's live config into the snapshot. `unwrapVolatile` walks
   * the whole tree: the volatile references sit two levels down
   * (`presets.fallback`, `presets.routes`, `skills.items`), and a reference
   * left in place neither iterates nor serializes.
   */
  const snapshot = (): KitConfigSnapshot => ({
    presets: unwrapVolatile(config?.presets ?? DEFAULT_KIT_CONFIG.presets) ?? DEFAULT_KIT_CONFIG.presets,
    skills: unwrapVolatile(config?.skills ?? DEFAULT_KIT_CONFIG.skills) ?? DEFAULT_KIT_CONFIG.skills,
  })

  const { service, publish, close } = createKitConfigService(snapshot())
  ctx.provide('kitConfig', service)
  ctx.effect(() => () => { close() }, 'yushe-agent-kit: close kitConfig service')

  // The official volatile channel fires this event when the live value moves
  // (the settings describe serves exactly the volatile fields); debounced
  // rebroadcast keeps component rows on the fresh settings without a restart.
  let scheduled = false
  const rebroadcast = (): void => {
    if (scheduled) return
    scheduled = true
    queueMicrotask(() => {
      scheduled = false
      publish(snapshot())
    })
  }
  ctx.on('settings/document-updated', (...args: unknown[]) => {
    if (args[0] !== entryId) return
    rebroadcast()
  })
  // Every in-place volatile commit raises `loader/volatile-update` on this
  // row's own context, whichever channel wrote (settings form, a hand-edited
  // profile patch). It is the direct signal: the settings event above only
  // follows a re-read of the settings surface.
  ctx.on('loader/volatile-update', rebroadcast)

  // Read-only inventory for the config pages; lives and dies with this row.
  if (typeof ctx.inject === 'function') {
    ctx.inject(['webServer'], (scope: { readonly webServer: { register(route: unknown): () => void | Promise<void> } }) => {
      try {
        registerCatalogRoute(ctx, scope, {
          skills: async (): Promise<CatalogSkill[]> => (await scanKitSkills()).map(entry => ({
            name: entry.skill?.name ?? entry.dir,
            ...(entry.skill === undefined ? {} : { description: entry.skill.description }),
            ...(entry.error === undefined ? {} : { error: entry.error }),
          })),
        })
      } catch (error) {
        ctx.logger?.warn(`yushe-agent-kit: catalog route skipped: ${String(error)}`)
      }
    })
  }
}
