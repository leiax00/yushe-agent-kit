/**
 * Skills component: a SkillProvider serving every skill from the package's
 * `.agents/skills/` at the bundled-like rank, so project- and user-level
 * same-name skills override the kit copy.
 *
 * The `skills` section of the kit-wide configuration decides, per skill,
 * whether it is offered at all and from which surface (`enabled`,
 * `modelInvocable`, `userInvocable` — the Host's invocation policy). The
 * provider reads the settings at every listing through `overrides`, and the
 * owning row calls `refresh()` after they change so the registry drops its
 * cached catalogs.
 */
import { basename, dirname, join } from 'node:path'
import { skillLineOf, type SkillLine } from '../../config/kit-config.js'
import { kitSkillDir, loadKitSkill, scanKitSkills, type KitSkillEntry } from './catalog.js'
import type { SkillCandidate, SkillControl, KitContext } from '../../types.js'

const PROVIDER = 'yushe-agent-kit'
/** Bundled-like rank: project (200) and user (400) same-name skills win. */
const KIT_RANK = 600

/** Live per-skill settings, keyed by skill name; read at every listing. */
export type SkillOverrides = () => ReadonlyMap<string, SkillLine>

/** What the owning row keeps so it can react to configuration changes. */
export interface KitSkillsHandle {
  /** The settings changed: make the registry rediscover the catalog. A no-op before the registry handed over its control. */
  refresh(): void
}

/** Register the kit skills provider on `ctx`. */
export function registerSkillsProvider(ctx: KitContext, overrides: SkillOverrides = () => new Map()): KitSkillsHandle {
  const warn = (message: string) => ctx.logger?.warn(message)
  const reported = new Set<string>()
  let control: SkillControl | undefined

  ctx.skills.registerProvider(received => {
    control = received
    return {
      name: PROVIDER,
      async list(options) {
        const lines = overrides()
        const candidates: SkillCandidate[] = []
        let entries: KitSkillEntry[]
        try {
          entries = await scanKitSkills(options.signal)
        } catch (error) {
          // The skills root could not be read: that is a failed discovery, not
          // "no skills" — offer nothing and report the observation incomplete,
          // the way the Host registry tells the two apart.
          if (!reported.has(PROVIDER)) {
            reported.add(PROVIDER)
            warn(`yushe-agent-kit: skill catalog is unavailable: ${error instanceof Error ? error.message : String(error)}`)
          }
          return { candidates, complete: false }
        }
        let complete = true
        for (const entry of entries) {
          if (entry.skill === undefined) {
            if (!entry.persistent) complete = false
            if (!reported.has(entry.dir)) {
              reported.add(entry.dir)
              warn(`yushe-agent-kit: skill "${entry.dir}" is unavailable: ${entry.error ?? 'unknown error'}`)
            }
            continue
          }
          const line = lines.get(entry.skill.name) ?? skillLineOf(undefined, entry.skill.name)
          // Switched off: not offered at all, from either surface.
          if (!line.enabled) continue
          candidates.push({
            name: entry.skill.name,
            description: entry.skill.description,
            invocation: { modelInvocable: line.modelInvocable, userInvocable: line.userInvocable },
            provider: PROVIDER,
            source: 'bundled',
            rank: KIT_RANK,
            resourceBase: { kind: 'directory', path: kitSkillDir(entry.dir).split('\\').join('/') },
            locator: join(kitSkillDir(entry.dir), 'SKILL.md'),
          })
        }
        return { candidates, complete }
      },
      async get(candidate, options) {
        const { rank: _rank, ...summary } = candidate
        // The locator is the SKILL.md path the listing issued; its directory names the skill dir.
        const skillDir = basename(dirname(String(candidate.locator)))
        const read = await loadKitSkill(skillDir, options.signal)
        if ('error' in read) {
          if (!read.persistent) throw read.error
          control?.invalidate()
          return undefined
        }
        return { ...summary, name: read.skillName, description: read.description, content: read.content }
      },
    }
  })

  return { refresh: () => control?.invalidate() }
}
