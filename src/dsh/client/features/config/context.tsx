import { React } from '@shared/lib/runtime'
import type { RemoteStore } from '@shared/hooks/useRemoteStore'
import type { LiveForm } from '@shared/hooks/useForm'
import type { createAutosave } from './autosave'
import type { CatalogGroups, PresetRosterRows, SkillCatalogEntries } from './stores'

/** 宿主 locale 服务的取词函数：键 + `{name}` 占位的值。 */
export type T = (key: string, vars?: Record<string, string | number>) => string

/** 一次客户端装配的全部共享对象：各入口的页面都从这里取，不各自建。 */
export interface ClientEnv {
  t: T
  /** configForms 活表单（配置中心行的 namespace）。 */
  form: LiveForm<any>
  /** 改一下存一下的保存队列（见 autosave.ts）。 */
  autosave: ReturnType<typeof createAutosave>
  /** 宿主模型目录：与对话里的模型选择器同源。 */
  catalog: RemoteStore<CatalogGroups>
  /** 预设名册：每个已注册预设的名称、简介与注册诊断。 */
  roster: RemoteStore<PresetRosterRows>
  /** 技能清单：套件自带的技能（宿主半自建的只读 route）。 */
  skillCatalog: RemoteStore<SkillCatalogEntries>
}

let context: React.Context<ClientEnv | null> | null = null
const getContext = () => (context ??= React.createContext<ClientEnv | null>(null))

export function ClientProvider({ env, children }: { env: ClientEnv; children: React.ReactNode }) {
  const Ctx = getContext()
  return <Ctx.Provider value={env}>{children}</Ctx.Provider>
}

/** 当前客户端装配；在插件自己的组件树之外调用是编程错误。 */
export function useClient(): ClientEnv {
  const env = React.useContext(getContext())
  if (env === null) throw new Error('yushe-agent-kit: component rendered outside ClientProvider')
  return env
}

export const useT = () => useClient().t
