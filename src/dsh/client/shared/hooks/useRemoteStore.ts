import { React } from '@shared/lib/runtime'

/** 远端一次读取的结果：成功带 `value`，失败带 `code` / `message`。 */
export interface RemoteResult<V> {
  ok: boolean
  value?: V
  error?: { code?: string; message?: string }
}

export interface RemoteSource<V, P> {
  /** 发请求。 */
  read: () => Promise<RemoteResult<V>>
  /** 把应答值投影成状态里除 status / error 之外的字段。 */
  project: (value: V) => P
}

export type RemoteStatus = 'idle' | 'loading' | 'ready' | 'error'

/**
 * 一个「读一次、可刷新」的宿主数据源（模型目录、预设名册、技能清单共用）：按宿主
 * 代际读取，源数据变化时刷新（有人在看才重读，否则等下次挂载）。来源不在场时
 * 保持 idle，由使用方决定退化形态。
 */
export interface RemoteStore<P> {
  readonly state: { status: RemoteStatus; error: string } & P
  readonly source: RemoteSource<unknown, P> | null
  getSnapshot: () => { status: RemoteStatus; error: string } & P
  subscribe: (listener: () => void) => () => void
  attach: (source: RemoteSource<unknown, P>) => void
  /** 读一次；`force` 用于刷新（读的过程中保留上一份数据可用）。 */
  load: (force?: boolean) => Promise<void> | undefined
  /** 源数据变了：有人在看就重读，否则标记过期，下次挂载再读。 */
  refresh: () => Promise<void> | undefined
  /** 换了宿主代际（重连）：数据作废后重读。 */
  reset: () => Promise<void> | undefined
  /** 宿主代际结束：之后到达的应答一律作废，状态清空。 */
  detach: () => void
}

export function createRemoteStore<P extends object>(initial: P): RemoteStore<P> {
  type State = { status: RemoteStatus; error: string } & P
  const blank = (): State => ({ status: 'idle', error: '', ...initial })
  const store = {
    state: blank() as State,
    source: null as RemoteSource<unknown, P> | null,
    listeners: new Set<() => void>(),
    inflight: null as Promise<void> | null,
    generation: 0,
    getSnapshot: () => store.state,
    subscribe(listener: () => void) {
      store.listeners.add(listener)
      return () => { store.listeners.delete(listener) }
    },
    set(state: State) {
      store.state = state
      for (const listener of [...store.listeners]) listener()
    },
    attach(source: RemoteSource<unknown, P>) {
      if (store.source === null) store.source = source
    },
    detach() {
      store.generation += 1
      store.source = null
      store.inflight = null
      store.set(blank())
    },
    async load(force = false) {
      if (store.source === null || (!force && store.state.status === 'ready')) return undefined
      if (store.inflight !== null) return store.inflight
      const generation = store.generation
      const source = store.source
      store.set({ ...store.state, status: 'loading', error: '' })
      store.inflight = (async () => {
        try {
          const response = await source.read()
          // 读取期间换了宿主代际：这份应答作废
          if (generation !== store.generation) return
          if (response.ok) store.set({ status: 'ready', error: '', ...source.project(response.value) })
          else store.set({ ...store.state, status: 'error', error: `${response.error?.code ?? ''} ${response.error?.message ?? ''}`.trim() })
        } catch (error) {
          if (generation !== store.generation) return
          store.set({ ...store.state, status: 'error', error: error instanceof Error ? error.message : String(error) })
        } finally {
          if (generation === store.generation) store.inflight = null
        }
      })()
      return store.inflight
    },
    refresh() {
      if (store.listeners.size > 0) return store.load(true)
      store.set({ ...store.state, status: 'idle' })
      return undefined
    },
    reset() {
      store.generation += 1
      store.inflight = null
      store.set(blank())
      if (store.listeners.size > 0) return store.load(true)
      return undefined
    },
  }
  return store
}

/** 订阅一个数据源（挂载时读一次；有人在看，数据源变化才会重读）。 */
export function useRemoteStore<P extends object>(store: RemoteStore<P>): { status: RemoteStatus; error: string } & P {
  const value = React.useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
  React.useEffect(() => { void store.load() }, [store])
  return value
}
