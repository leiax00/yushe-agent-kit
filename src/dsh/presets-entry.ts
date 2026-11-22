/**
 * Presets entry: one bundle row declaring the whole yx agent-preset family.
 *
 * The four preset definitions are built from the fixed skeleton
 * (`presets-skeleton.ts`) plus this row's Config, which owns the variable
 * part — the per-domain model routes exposed on the lead preset's trunk
 * subagent tools. Editing the config (Web configure page or a profile patch)
 * restarts this row, unregisters the old revisions and registers new ones,
 * so route changes reach subsequently created agents without a host restart.
 */
import z from '@deepseek-ai/schemastery'
import {
  buildPresetDefinitions,
  type PresetsConfig,
  type PresetDefinition,
} from './presets-skeleton.js'

/** Structural context surface this entry touches. */
interface PresetsContext {
  readonly agentPresets: {
    register(definition: PresetDefinition): Promise<() => Promise<void>>
  }
  readonly logger?: { warn(message: string): void }
  effect(execute: () => () => Promise<void> | void, label?: string): void
}

/** Default routes mirror the previous per-preset YAML declarations. */
const DEFAULT_CONFIG = {
  fallback: { provider: 'zai-coding-cn', model: 'glm-5.3' },
  routes: [
    { tool: 'subagent_backend', preset: 'yx-backend', provider: 'zai-coding-cn', model: 'glm-5.3', enabled: true },
    { tool: 'subagent_frontend', preset: 'yx-frontend', provider: 'zai-coding-cn', model: 'glm-5.3', enabled: true },
    { tool: 'subagent_docs', preset: 'yx-docs', provider: 'antigravity', model: 'gemini-4-neon', enabled: true },
  ],
} satisfies PresetsConfigInput

/** Cordis plugin identity. */
export const name = 'yushe-agent-kit-presets'
/** Registry used by this entry. */
export const inject = ['agentPresets']

/** Schemastery-facing (mutable) shape of the config; apply reads it as PresetsConfig. */
type PresetsConfigInput = {
  fallback: { provider: string; model: string }
  routes: { tool: string; preset: string; provider: string; model: string; enabled: boolean }[]
}

export const Config: z<PresetsConfigInput> = z.object({
  fallback: z.object({
    provider: z.string().required().default(DEFAULT_CONFIG.fallback.provider),
    model: z.string().required().default(DEFAULT_CONFIG.fallback.model),
  }).required(),
  routes: z.array(z.object({
    tool: z.string().required(),
    preset: z.string().required(),
    provider: z.string().required(),
    model: z.string().required(),
    enabled: z.boolean().default(true),
  })).required(),
}).default(DEFAULT_CONFIG) as unknown as z<PresetsConfigInput>

export async function apply(ctx: PresetsContext, config: PresetsConfigInput): Promise<void> {
  const disposers: (() => Promise<void>)[] = []
  for (const definition of buildPresetDefinitions(config)) {
    try {
      disposers.push(await ctx.agentPresets.register(definition))
    } catch (error) {
      ctx.logger?.warn(`yushe-agent-kit-presets: preset "${definition.id}" 注册失败: ${String(error)}`)
    }
  }
  // cordis `ctx.effect(execute)` runs `execute` immediately and treats its
  // return value as the fiber disposer (fiber.d.ts: `effect(execute: () =>
  // Effect)`). Returning the unregister step — instead of passing it as the
  // effect body — keeps the presets registered until this row unloads; an
  // async arrow passed directly runs the unregister right after registration.
  ctx.effect(() => async () => {
    await Promise.allSettled(disposers.map(dispose => dispose()))
  }, 'yushe-agent-kit-presets: unregister presets')
}
