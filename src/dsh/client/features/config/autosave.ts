import { React } from '@shared/lib/runtime'

/** 有配置页的两节。 */
export type SectionKey = 'presets' | 'skills'
/** 一个排队中的修改：整节的当前值 → 新值（纯函数，重放时落到最新值上）。 */
export type Patch<V = any> = (value: V) => V
export type SectionStatus = 'idle' | 'saving' | 'saved' | 'blocked' | 'failed'

/** 页面为某一节提供的保存通道。 */
export interface EditorSource<V = any> {
  /** 服务端当前值；null = 还拿不到。 */
  server: () => V | null
  equal: (a: V, b: V) => boolean
  /** 改出来的值不合法（如路由没填全）就先不存。 */
  valid: (value: V) => boolean
  /** 写入。true = 存上了；false = 被拒（宿主已重读）；抛错 = 失败。 */
  save: (value: V) => Promise<boolean>
}

export interface SectionState<V = any> {
  /** 排队中的修改。 */
  patches: Patch<V>[]
  source: EditorSource<V> | null
  status: SectionStatus
  error: unknown
  /** 没保存上、等用户拿主意的那几笔（「重试」/「放弃」）。 */
  failed: { patches: Patch<V>[]; source: EditorSource<V> | null } | null
  /** 单飞标记：同一节同时只有一轮在跑。 */
  running: boolean
  /** 手打字的停手定时器。 */
  timer: number
}

/** 手打字后停手多久再存（毫秒）。 */
export const TYPING_PAUSE = 300

const sectionState = <V,>(): SectionState<V> => ({ patches: [], source: null, status: 'idle', error: null, failed: null, running: false, timer: 0 })

/**
 * 自动保存：改一下存一下，没有保存按钮。
 *
 * - 界面显示的是排队中的修改依次作用在服务端当前值上的结果（乐观值）。服务端值在
 *   别处变了，乐观值自动按新值重算——修改按字段落到最新值上，不会整节覆盖别处的改动。
 * - 同一节的写入串行（单飞），保存途中再改只是往后排。
 * - 被拒（版本过期等）：宿主已重读，同样的修改落到新值上重试一次；再不行才算失败。
 * - `blocked`：改出来的值不合法，先不存，等合法了再存。
 * - `failed`：修改撤回（界面回到服务端当前值），记在 `failed` 里等「重试」或「放弃」——
 *   期间再改别处不清掉（那笔修改还得有人收尾）。
 *
 * 各入口共用同一个实例（只挂载当前页签的编辑器：切走时在途的保存要有人收尾；
 * 别的入口同时开着，看到的也得是同一份）。
 */
export function createAutosave() {
  const state: Record<SectionKey, SectionState> = { presets: sectionState(), skills: sectionState() }
  let version = 0
  const listeners = new Set<() => void>()
  const notify = () => {
    version += 1
    for (const listener of [...listeners]) listener()
  }

  const fail = (key: SectionKey, error: unknown) => {
    const current = state[key]
    // 这一次没存成的修改全部撤回：界面回到服务端当前值
    current.failed = { patches: [...(current.failed?.patches ?? []), ...current.patches.splice(0)], source: current.source }
    current.error = error
    current.status = 'failed'
    notify()
  }

  /** 把排队的修改存进去（单飞）。 */
  const flush = (key: SectionKey) => {
    const current = state[key]
    if (current.running) return
    current.running = true
    void (async () => {
      try {
        let retried = false
        while (current.patches.length > 0) {
          const source = current.source
          const server = source === null ? null : source.server()
          if (source === null || server === null) {
            fail(key, { kind: 'unavailable' })
            break
          }
          const desired = current.patches.reduce((value, change) => change(value), server)
          if (source.equal(desired, server)) {
            // 改回去了（开关拨了两下）：没有要存的。若是被拒后重读才发现值已经一样
            // （别处存了同样的内容），对用户来说结果就是「已保存」
            current.patches.splice(0)
            current.status = retried ? 'saved' : 'idle'
            notify()
            break
          }
          if (!source.valid(desired)) {
            current.status = 'blocked'
            notify()
            break
          }
          const count = current.patches.length
          current.status = 'saving'
          notify()
          let outcome: true | false | { kind: string; message?: string }
          try {
            outcome = await source.save(desired) ? true : false
          } catch (error) {
            outcome = { kind: 'error', message: error instanceof Error ? error.message : String(error) }
          }
          if (outcome === true) {
            current.patches.splice(0, count)
            current.status = 'saved'
            notify()
          } else if (outcome === false && !retried) {
            // 被拒：宿主已重读（表单快照换了一版），同样的修改落到新值上再来一次
            retried = true
          } else {
            fail(key, outcome === false ? { kind: 'rejected' } : outcome)
            break
          }
        }
      } finally {
        current.running = false
      }
    })()
  }

  /**
   * 改一下：排进队列，界面马上显示改后的值。
   * @param quiet 手打字：停手 `TYPING_PAUSE` 再存（每个合法的中间串都去存一遍没有
   *   意义），失焦时由 `settle` 立刻存。
   */
  const edit = <V,>(key: SectionKey, source: EditorSource<V>, change: Patch<V>, quiet = false) => {
    const current = state[key] as SectionState<V>
    current.source = source
    current.patches.push(change)
    current.error = null
    clearTimeout(current.timer)
    if (quiet) {
      current.timer = setTimeout(() => { current.timer = 0; flush(key) }, TYPING_PAUSE)
      notify()
      return
    }
    current.timer = 0
    current.status = 'saving'
    notify()
    flush(key)
  }

  /** 输入框失焦：还在等停手的修改现在就存。 */
  const settle = (key: SectionKey) => {
    const current = state[key]
    if (current.timer !== 0) {
      clearTimeout(current.timer)
      current.timer = 0
    }
    if (current.patches.length > 0 && !current.running && current.status !== 'saving') {
      current.status = 'saving'
      notify()
    }
    flush(key)
  }

  /** 「重试」：把没存成的修改按到服务端最新值上再存一遍。 */
  const retry = (key: SectionKey) => {
    const current = state[key]
    if (current.failed === null || current.failed.patches.length === 0) return
    current.source = current.failed.source
    current.patches.push(...current.failed.patches)
    current.failed = null
    current.error = null
    current.status = 'saving'
    notify()
    flush(key)
  }

  /** 「放弃这次修改」：那一笔没保存上的修改不要了。 */
  const giveUp = (key: SectionKey) => {
    const current = state[key]
    current.failed = null
    if (current.status === 'failed') current.status = 'idle'
    notify()
  }

  /** 那一页有没存进去的东西（没填全 / 有一笔没保存上）；没挂载的页签同样算数。 */
  const needsAttention = (key: string): boolean => {
    const current = (state as Record<string, SectionState | undefined>)[key]
    return current !== undefined && (current.status === 'blocked' || current.status === 'failed' || current.failed !== null)
  }

  /** 订阅保存状态的变化（任何一节）。 */
  const useVersion = () => React.useSyncExternalStore(
    listener => { listeners.add(listener); return () => { listeners.delete(listener) } },
    () => version,
    () => version,
  )

  return { state, edit, settle, retry, giveUp, needsAttention, useVersion }
}

export type Autosave = ReturnType<typeof createAutosave>

/**
 * 取某一节的乐观值：排队中的修改依次作用在服务端值上的结果。
 * `server` 为 null（还没拿到）时原样返回 null。
 */
export function useDraft<V>(autosave: Autosave, key: SectionKey, server: V | null, clone: (value: V) => V): V | null {
  // 队列是原地 push 的（引用不变），所以要按保存状态的版本号重算，不能只盯数组引用
  const version = autosave.useVersion()
  const patches = autosave.state[key].patches as Patch<V>[]
  return React.useMemo(
    () => (server === null || patches.length === 0 ? server : patches.reduce((value, change) => change(value), clone(server))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [server, version, clone],
  )
}
