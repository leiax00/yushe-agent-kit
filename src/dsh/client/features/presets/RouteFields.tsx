import { React } from '@shared/lib/runtime'
import { Note } from '@shared/components/Text'
import { INHERIT } from '@app/constants'
import type { FallbackRoute } from './model'
import { follows } from './model'
import { useT } from '@features/config/context'

export interface RouteFieldsProps {
  value: FallbackRoute
  /** 这条路由的名字（卡片标题），进 aria-label。 */
  name: string
  onChange: (value: Partial<FallbackRoute>, quiet?: boolean) => void
  /** 输入框失焦：还在等停手的修改现在就存。 */
  onSettle: () => void
  disabled: boolean
  /** 有候选链：提供方 / 模型不生效，只展示。 */
  chained: boolean
}

type Mode = 'follow' | 'custom'

/**
 * 一条路由的手填控件：勾「跟随会话模型」，或填写 provider / model。
 * 宿主把空的 provider 与 inherit 解析为同一件事，所以「跟随 / 指定」是
 * 本地的二选一状态：初值按配置判定，切换由用户掌握，不会因为把输入
 * 清空又跳回「跟随」。
 */
export function RouteFields({ value, name, onChange, onSettle, disabled, chained }: RouteFieldsProps) {
  const t = useT()
  const [local, setLocal] = React.useState(() => ({ mode: (follows(value) ? 'follow' : 'custom') as Mode, provider: value.provider, model: value.model }))
  // 配置变了（保存回写或别处修改）就按新值重判；本地编辑期间保持所选模式
  const mode: Mode = chained ? 'custom'
    : local.provider === value.provider && local.model === value.model ? local.mode
      : (follows(value) ? 'follow' : 'custom')
  // 手填一次只改一个字段（另一个字段保持宿主当前的值，重放时不连带覆盖）；打字算「停手再存」
  const edit = (next: Partial<FallbackRoute>, nextMode: Mode, quiet = false) => {
    setLocal({ mode: nextMode, provider: next.provider ?? value.provider, model: next.model ?? value.model })
    onChange(next, quiet)
  }
  // 有候选链时提供方 / 模型不生效：只展示，锁定
  const off = disabled || chained
  const field = (key: 'provider' | 'model') => (
    <label className="yak-ui flex items-center gap-1.5">
      <span className="text-13 text-ink-3">{t(key)}</span>
      <input
        type="text" value={value[key]} disabled={off} spellCheck={false} aria-label={`${name} ${t(key)}`}
        className={off ? 'yak-input yak-ui h-[34px] box-border flex-[1_1_140px] min-w-35 px-3 text-13 leading-normal text-ink bg-surface border-[0.5px] border-line-strong rounded-md opacity-55' : 'yak-input yak-ui h-[34px] box-border flex-[1_1_140px] min-w-35 px-3 text-13 leading-normal text-ink bg-surface border-[0.5px] border-line-strong rounded-md'}
        onChange={event => edit({ [key]: event.target.value }, mode, true)} onBlur={onSettle}
      />
    </label>
  )
  return (
    <div className="yak-ui flex flex-wrap items-center gap-2.5">
      <label className="yak-ui flex items-center gap-1.5">
        <input
          type="checkbox" checked={mode === 'follow'} disabled={off} title={t('inheritHint')}
          onChange={event => (event.target.checked
            ? edit({ provider: INHERIT, model: '' }, 'follow')
            : edit({ provider: '', model: '' }, 'custom'))}
        />
        {t('inherit')}
      </label>
      {mode === 'follow' ? null : (
        <span className="yak-ui flex-[1_1_280px] min-w-0 grid gap-x-2.5 gap-y-1.5 [grid-template-columns:repeat(auto-fit,minmax(160px,1fr))]">
          {field('provider')}
          {field('model')}
          {/* 两个都空着的提示横跨整行 */}
          {!disabled && !chained && follows(value) ? <Note tone="hint" className="col-[1/-1]">{t('emptyRoute')}</Note> : null}
        </span>
      )}
    </div>
  )
}
