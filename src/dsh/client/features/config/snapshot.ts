import type { FormSnapshot } from '@shared/hooks/useForm'

/** 表单快照里取出某一节；不是对象（缺席）时返回 undefined。 */
export function sectionOf<V = unknown>(value: unknown, key: string): V | undefined {
  const section = (value as Record<string, unknown> | null | undefined)?.[key]
  return section !== null && typeof section === 'object' ? (section as V) : undefined
}

export interface SnapshotView<P, S> {
  /** 只表示通道尚未应答；其余拿不到值的情形（行未激活、schema 不接受、通道缺席）都按「不可用」呈现。 */
  loading: boolean
  writable: boolean
  presets: P | undefined
  skills: S | undefined
  /** 通道已就绪却没有 skills 节——宿主半还是旧结构（浏览器半刷新即生效，宿主半要重启）。 */
  skillsStale: boolean
}

/** 表单快照 → 各节的服务端当前值。 */
export function fromSnapshot<P, S>(snapshot: FormSnapshot<Record<string, unknown>> | undefined): SnapshotView<P, S> {
  const value = snapshot?.status === 'ready' ? snapshot.value : undefined
  const skills = sectionOf<S>(value, 'skills')
  return {
    loading: snapshot?.status === 'loading',
    writable: snapshot?.writable !== false,
    presets: sectionOf<P>(value, 'presets'),
    skills,
    skillsStale: value !== undefined && skills === undefined,
  }
}
