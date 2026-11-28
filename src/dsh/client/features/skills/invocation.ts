import type { SkillLine } from './model'

/** 调用方的三个可选值。`neither`（两个布尔都关）只作旧配置的当前值显示，不作为可选目标。 */
export type InvocationMode = 'all' | 'model' | 'user' | 'neither'

const MODES: ReadonlyArray<[InvocationMode, (line: SkillLine) => boolean]> = [
  ['all', line => line.modelInvocable && line.userInvocable],
  ['model', line => line.modelInvocable && !line.userInvocable],
  ['user', line => !line.modelInvocable && line.userInvocable],
  ['neither', line => !line.modelInvocable && !line.userInvocable],
]

/** 当前值对应的调用方。 */
export const modeOf = (line: SkillLine): InvocationMode => MODES.find(([, hit]) => hit(line))![0]

/**
 * 可选的调用方：全部 / 模型调用 / 用户调用。「不开放调用」效果与关掉「启用」几乎重合
 * （都让技能不出现），没有独立的场景，只在旧配置已经是两关时才出现在候选里——
 * 那样下拉能如实显示当前值，用户选任何一项即离开这一态。
 */
export const offeredModes = (current: InvocationMode): InvocationMode[] =>
  (current === 'neither' ? MODES : MODES.slice(0, 3)).map(([mode]) => mode)

/** 选了一个调用方之后这一行的两个布尔位。 */
export const lineOfMode = (line: SkillLine, mode: InvocationMode): SkillLine => ({
  ...line,
  modelInvocable: mode === 'all' || mode === 'model',
  userInvocable: mode === 'all' || mode === 'user',
})
