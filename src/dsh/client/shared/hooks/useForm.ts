import { React } from '@shared/lib/runtime'

/** 宿主 configForms 活表单的最小形状（官方 ConfigForm 的子集）。 */
export interface LiveForm<S = unknown> {
  getSnapshot: () => FormSnapshot<S> | undefined
  subscribe: (listener: () => void) => () => void
  mutate: (ops: Array<Record<string, unknown>>, expectedRevision?: number) => Promise<boolean>
}

export type FormStatus = 'loading' | 'ready' | 'error'

export interface FormSnapshot<S = unknown> {
  status: FormStatus
  value?: S
  writable?: boolean
}

/**
 * 订阅 configForms 活表单。表单的 getSnapshot / subscribe 是原型方法，
 * 而 React 以裸函数形式调用它们（不绑定 this）：必须包一层闭包，否则
 * 渲染即抛错、座位被宿主降席成空白（导航项还在、内容为空）。
 */
export function useForm<S = unknown>(form: LiveForm<S>): FormSnapshot<S> | undefined {
  return React.useSyncExternalStore(
    listener => form.subscribe(listener),
    () => form.getSnapshot(),
    () => form.getSnapshot(),
  )
}
