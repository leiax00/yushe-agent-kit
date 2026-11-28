/**
 * What the package ships under `.agents/skills/`, read the same way by the
 * skills provider (which serves the skills) and by the config center's
 * catalog route (which lists them for the skills config page).
 */
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { SKILLS_ROOT } from '../../paths.js'

/** A skill directory whose SKILL.md parsed: its declared name and description. */
export interface KitSkillSummary {
  readonly name: string
  readonly description: string
}

/** One shipped skill directory, whether or not it can be served. */
export interface KitSkillEntry {
  /** Directory name under `.agents/skills/`. */
  readonly dir: string
  /** Present when SKILL.md is well-formed. */
  readonly skill?: KitSkillSummary
  /** Why the skill cannot be served, when it cannot. */
  readonly error?: string
  /** False when the read was interrupted (aborted): the condition is not a property of the package. */
  readonly persistent: boolean
}

interface ParsedSkillFile {
  readonly skillName: string
  readonly description: string
  readonly content: string
}

type SkillRead = ParsedSkillFile | { readonly error: unknown; readonly persistent: boolean }

function parseSkillFile(raw: string, dirName: string): ParsedSkillFile {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(raw)
  if (match?.[1] === undefined) throw new Error(`${dirName}/SKILL.md has no YAML frontmatter`)
  const fm = match[1]
  const name = fm.match(/^name:\s*(.+)$/m)?.[1]?.trim() ?? dirName
  const description = fm.match(/^description:\s*(.+)$/m)?.[1]?.trim()
  if (description === undefined || description.length === 0) {
    throw new Error(`${dirName}/SKILL.md has no description`)
  }
  return { skillName: name, description, content: raw.slice(match[0].length).trim() }
}

function isAbsentError(error: unknown): boolean {
  const code = error instanceof Error && 'code' in error ? (error as NodeJS.ErrnoException).code : undefined
  return code === 'ENOENT' || code === 'ENOTDIR'
}

/** The shipped skill directories, sorted. An absent skills root means the
 * package ships none; any other failure (permissions, a busy handle, an
 * interrupted read) propagates so callers can tell "none" from "could not read". */
async function listSkillDirs(): Promise<string[]> {
  try {
    const entries = await readdir(SKILLS_ROOT, { withFileTypes: true })
    return entries.filter(e => e.isDirectory()).map(e => e.name).sort()
  } catch (error) {
    if (isAbsentError(error)) return []
    throw error
  }
}

async function readSkill(dirName: string, signal?: AbortSignal): Promise<SkillRead> {
  let raw: string
  try {
    raw = await readFile(join(SKILLS_ROOT, dirName, 'SKILL.md'), { encoding: 'utf8', signal })
  } catch (error) {
    return { error, persistent: isAbsentError(error) }
  }
  try {
    return parseSkillFile(raw, dirName)
  } catch (error) {
    return { error, persistent: true }
  }
}

/** One directory as the catalog reports it. */
function entryOf(dirName: string, read: SkillRead): KitSkillEntry {
  if ('error' in read) {
    return {
      dir: dirName, error: read.error instanceof Error ? read.error.message : String(read.error),
      persistent: read.persistent,
    }
  }
  return {
    dir: dirName,
    skill: { name: read.skillName, description: read.description },
    persistent: true,
  }
}

/**
 * Read every shipped skill directory, sorted by name. A directory that
 * cannot be served still appears, with `error` set, so the config page can
 * say which one is broken instead of silently omitting it. A skills root
 * that cannot be read at all rejects: that is "could not read", not "none".
 */
export async function scanKitSkills(signal?: AbortSignal): Promise<KitSkillEntry[]> {
  const entries: KitSkillEntry[] = []
  for (const dirName of await listSkillDirs()) {
    entries.push(entryOf(dirName, await readSkill(dirName, signal)))
  }
  return entries
}

/** Load one skill's body again when the registry asks for it (see the provider's `get`). */
export async function loadKitSkill(dirName: string, signal?: AbortSignal): Promise<SkillRead> {
  return readSkill(dirName, signal)
}

/** Absolute path of one shipped skill directory (the registry's resource base). */
export function kitSkillDir(dirName: string): string {
  return join(SKILLS_ROOT, dirName)
}
