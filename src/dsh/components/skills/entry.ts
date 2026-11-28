/**
 * DSH bundle entry that registers only the kit skills provider.
 *
 * Per-skill settings (on/off, model- and user-invocable) come from the
 * `skills` section of the kit-wide configuration owned by the package-root
 * row. This row consumes the `kitConfig` service through a soft `ctx.inject`:
 * while the config row is active the provider reads its live snapshot at
 * every listing and the registry's catalogs are dropped on every change;
 * when the config row is switched off, the row still runs on the built-in
 * defaults (every shipped skill on).
 */
import { registerSkillsProvider } from './provider.js'
import { DEFAULT_KIT_CONFIG, skillLinesOf, type KitConfigService, type KitConfigSnapshot } from '../../config/kit-config.js'
import type { KitContext } from '../../types.js'

export const inject = ['skills']

export function apply(ctx: KitContext): void {
  /** Settings to serve with; live while the kitConfig service is served. */
  let current: KitConfigSnapshot = DEFAULT_KIT_CONFIG
  const skills = registerSkillsProvider(ctx, () => skillLinesOf(current.skills))

  // Soft dependency on the config row's service: absent means the config row
  // is switched off and the built-in defaults keep serving.
  if (typeof ctx.inject !== 'function') return
  ctx.inject<{ readonly kitConfig: KitConfigService }>(['kitConfig'], (scope) => {
    const service = scope.kitConfig
    // The service object closes with its owning row; follow the live value
    // right away (it may differ from the defaults apply started with) and
    // rediscover the catalog on every broadcast.
    const unsubscribe = service.subscribe(next => {
      current = next
      skills.refresh()
    })
    current = service.get()
    skills.refresh()
    ctx.effect(() => unsubscribe, 'yushe-agent-kit-skills: kitConfig subscription')
  })
}
