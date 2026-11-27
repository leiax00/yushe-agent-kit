import { createRemoteStore, type RemoteStore } from '@shared/hooks/useRemoteStore'

/** 模型目录的分组：每组一个提供方（账号），下面若干模型。 */
export interface CatalogGroups { groups: CatalogGroup[] }
export interface CatalogGroup { id: string; name?: string; models?: CatalogModel[] }
export interface CatalogModel { id: string; name?: string }

/** 预设名册的一行。 */
export interface PresetMeta {
  id: string
  name?: string
  description?: string
  /** 预设注册异常的诊断。 */
  broken?: string
}
export interface PresetRosterRows { rows: PresetMeta[] }

/** 技能清单的一项：加载不了的技能带 `error`。 */
export interface SkillEntry { name: string; description?: string; error?: string }
export interface SkillCatalogEntries { skills: SkillEntry[] }

/** 三个宿主数据源的空实例（来源在 apply 里 attach）。 */
export function createStores() {
  return {
    catalog: createRemoteStore<CatalogGroups>({ groups: [] }) as RemoteStore<CatalogGroups>,
    roster: createRemoteStore<PresetRosterRows>({ rows: [] }) as RemoteStore<PresetRosterRows>,
    skillCatalog: createRemoteStore<SkillCatalogEntries>({ skills: [] }) as RemoteStore<SkillCatalogEntries>,
  }
}
