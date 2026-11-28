/** 技能清单里的一项（宿主半的只读 route 给的形状）。 */
export interface SkillEntry { name: string; description?: string; error?: string }

/** 配置里技能的一行：缺省（未写入配置）时三项全开。 */
export interface SkillLine { name: string; enabled: boolean; modelInvocable: boolean; userInvocable: boolean }

export interface SkillsSection { items: SkillLine[] }
export type RawLine = Partial<SkillLine> | null | undefined
export type RawSection = { items?: RawLine[] } | undefined

export const DEFAULT_SKILL: SkillLine = { name: '', enabled: true, modelInvocable: true, userInvocable: true }
/** 与配置缺省同一个含义：三项全开。 */
export const isDefaultSkill = (line: SkillLine) => line.enabled !== false && line.modelInvocable !== false && line.userInvocable !== false

/** 草稿与比较都只看与默认值不同的行：显式写成默认值的行等于没写，
 *  所以保存时不会把「全是默认值」的行写进配置。 */
export const cloneSkills = (section: RawSection): SkillsSection => ({
  items: (Array.isArray(section?.items) ? section.items : [])
    .filter((item): item is RawLine & { name: string } => typeof item?.name === 'string' && item.name !== '')
    .map(item => ({
      name: item.name,
      enabled: item.enabled !== false,
      modelInvocable: item.modelInvocable !== false,
      userInvocable: item.userInvocable !== false,
    }))
    .filter(line => !isDefaultSkill(line)),
})

export const skillMap = (items: SkillLine[]): Map<string, SkillLine> => new Map(items.map(line => [line.name, line]))

export const skillsEqual = (a: SkillsSection | null, b: SkillsSection | null) => {
  if (a === null || b === null) return a === b
  const left = skillMap(a.items)
  const right = skillMap(b.items)
  return left.size === right.size && [...left].every(([name, line]) => {
    const other = right.get(name)
    return other !== undefined && other.enabled === line.enabled
      && other.modelInvocable === line.modelInvocable && other.userInvocable === line.userInvocable
  })
}

/** 改一个技能的设置：改回默认值就从草稿里去掉这一行。 */
export const withSkillLine = (items: SkillLine[], name: string, change: (line: SkillLine) => SkillLine): SkillLine[] => {
  // name 放最后：change 可能基于无名默认行（DEFAULT_SKILL.name = ''），不能让它盖掉真名
  const next = { ...change(items.find(line => line.name === name) ?? DEFAULT_SKILL), name }
  const rest = items.filter(line => line.name !== name)
  return isDefaultSkill(next) ? rest : [...rest, next]
}
