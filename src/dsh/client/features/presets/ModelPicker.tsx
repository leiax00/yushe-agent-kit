import { React } from '@shared/lib/runtime'
import { useRemoteStore } from '@shared/hooks/useRemoteStore'
import { LinkButton, Note } from '@shared/components/Text'
import { INHERIT } from '@app/constants'
import { useClient, useT } from '@features/config/context'
import { Combobox, type ComboboxOption } from './Combobox'
import { RouteFields } from './RouteFields'
import { follows, type FallbackRoute } from './model'

export interface ModelPickerProps {
  value: FallbackRoute
  name: string
  onChange: (value: Partial<FallbackRoute>, quiet?: boolean) => void
  onSettle: () => void
  disabled: boolean
  chained: boolean
}

/** 选择框里「跟随会话模型」这一项的值。 */
const INHERIT_KEY = 'inherit'

/**
 * 一条路由的模型选择：第一项「跟随会话模型」，其余按提供方分组、可搜索，
 * 与对话里的模型选择器同源。配置里的路由不在目录中（已下线，或目录还没读到）
 * 时补一项原样显示，不会被悄悄改掉。目录服务不在场或读取失败时退回手填（可重试）。
 */
export function ModelPicker({ value, name, onChange, onSettle, disabled, chained }: ModelPickerProps) {
  const { catalog } = useClient()
  const t = useT()
  const snapshot = useRemoteStore(catalog)

  if (catalog.source === null || snapshot.status === 'error') {
    return (
      <div className="yak-ui flex flex-wrap items-center gap-2.5">
        {snapshot.status === 'error' && (
          <Note tone="error" alert>
            {t('catalogFailed')}
            {snapshot.error}
            <LinkButton onClick={() => { void catalog.load() }}>{t('retry')}</LinkButton>
          </Note>
        )}
        <RouteFields value={value} name={name} onChange={onChange} onSettle={onSettle} disabled={disabled} chained={chained} />
      </div>
    )
  }

  const rows: ComboboxOption[] = []
  for (const group of snapshot.groups ?? []) {
    // 提供方名称即账号（按账号接入的提供方，名称里就是账号）
    const account = group.name || group.id
    for (const model of group.models ?? []) {
      rows.push({
        key: `m${rows.length}`,
        title: model.name || model.id,
        group: account,
        search: `${model.name ?? ''} ${model.id} ${account} ${group.id}`.toLowerCase(),
        route: { provider: group.id, model: model.id },
      })
    }
  }
  const current = rows.find(row => (row.route as FallbackRoute).provider === value.provider && (row.route as FallbackRoute).model === value.model)
  // 「跟随会话模型」不属于任何提供方：排在最前，自成一行
  const follow: ComboboxOption = {
    key: INHERIT_KEY, title: t('inherit'),
    search: `${t('inherit')} inherit follow session 跟随 会话`.toLowerCase(),
    route: { provider: INHERIT, model: '' },
  }
  // 配置里的路由不在目录中：以 'current' 这一原样显示的项保持选中
  const notListed = snapshot.status === 'ready' ? t('notListedSuffix') : ''
  const extra: ComboboxOption[] = follows(value) || current !== undefined ? [] : [{
    key: 'current',
    label: `${value.provider} / ${value.model}${notListed}`,
    title: `${value.model}${notListed}`,
    search: `${value.provider} ${value.model}`.toLowerCase(),
    route: null,
  }]
  return (
    <Combobox
      value={follows(value) ? INHERIT_KEY : (current?.key ?? 'current')}
      options={[follow, ...extra, ...rows]}
      onPick={route => onChange(route as Partial<FallbackRoute>)}
      disabled={disabled || chained} name={name}
      note={rows.length === 0 ? (snapshot.status === 'loading' ? t('catalogLoading') : t('catalogEmpty')) : null}
    />
  )
}
