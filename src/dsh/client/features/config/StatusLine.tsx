import { React } from '@shared/lib/runtime'
import { LinkButton, Note } from '@shared/components/Text'
import type { SectionKey } from './autosave'
import { useClient, useT } from './context'

export interface StatusLineProps {
  section: SectionKey
  /** 宿主未开放写入时另起一行说明。 */
  writable: boolean | undefined
  /** 改出来的值不合法时说明是哪几处（空串 = 没有要说的）。 */
  blockedLine?: string
  /** 这一节存上后的一句话（两节各不相同：预设重新注册 / 技能清单更新）。 */
  savedText: string
}

/**
 * 状态行（代替保存栏）：编辑器顶上一块稳定的状态区——没要说的就写「改动自动保存」；
 * 保存中 / 已保存 / 没填全各是一句。没保存上的那一笔单独一行，带着「重试」「放弃」
 * 一直留着，直到用户拿主意（期间再改别处，这一行不让位）。
 */
export function StatusLine({ section, writable, blockedLine = '', savedText }: StatusLineProps) {
  const { autosave } = useClient()
  const t = useT()
  const state = autosave.state[section]
  // 失败时主行让位给下面那一笔的说明；其余按状态各一句，没事就写「改动自动保存」
  const line = state.status === 'saving' ? t('saving')
    : state.status === 'saved' ? savedText
      : state.status === 'blocked' ? blockedLine
        : state.status === 'failed' ? ''
          : t('autoSaveNote')
  const tone = state.status === 'blocked' ? 'error' : state.status === 'idle' ? 'hint' : 'status'
  return (
    <div className="yak-ui flex flex-wrap items-center gap-2.5">
      {writable === false ? <Note>{t('readonly')}</Note> : null}
      {line === '' ? null : <Note tone={tone} alert={state.status === 'blocked'}>{line}</Note>}
      {state.failed === null ? null : (
        <p role="alert" className="yak-ui m-0 basis-full text-12 text-danger">
          {t('saveRejected')}
          <LinkButton onClick={() => autosave.retry(section)}>{t('retry')}</LinkButton>
          <LinkButton onClick={() => autosave.giveUp(section)}>{t('dropChange')}</LinkButton>
        </p>
      )}
    </div>
  )
}
