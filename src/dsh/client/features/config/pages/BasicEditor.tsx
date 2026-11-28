import { React } from '@shared/lib/runtime'
import { Note } from '@shared/components/Text'
import { useT } from '@features/config/context'

/** 「基础配置」：占位页——套件本身的基础设置将来放这里，现在还没有这类设置项。 */
export function BasicEditor() {
  const t = useT()
  return <div className="yak-ui grid gap-3"><Note tone="hint">{t('basicPlaceholder')}</Note></div>
}
