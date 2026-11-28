import { React } from '@shared/lib/runtime'
import { KIT_PANELS, ROWS } from './constants'
import { useT } from '@features/config/context'
import { ConfigPage } from '@features/config/pages/ConfigPage'

/**
 * 插件页的配置卡片（`plugins.bundle.config`，key = 包名）：套件整体的配置，三个
 * 页签（基础配置占位、技能、Agent 预设）。页面已经画了插件标题与简介，这里只画这一节
 * 的小标题（h4，与该页「组件」「来源」各节同级）；说明里顺带交代紧挨在下面的、与套件
 * 同名那个组件是干什么的——它没有配置入口，用户不免会找。
 */
export function BundlePanel({ view }: { view?: string } & Record<string, unknown>) {
  const t = useT()
  if (view !== 'page') return null
  return (
    <div className="yak-ui">
      <ConfigPage heading="h4" title={t('configTitle')} desc={t('cardDesc')} panels={KIT_PANELS} memory="kit" />
    </div>
  )
}

/** 组件行的配置页：`view === 'summary'` 要的是一句话简介（该行缺描述时才用得上），`page` 是整页表单。标题与描述由插件页自己画，这里不再重复。 */
export function RowPanel({ row, view }: { row: (typeof ROWS)[number]; view?: string } & Record<string, unknown>) {
  const t = useT()
  if (view === 'summary') return <>{t(row.summaryKey)}</>
  return (
    <div className="yak-ui">
      <ConfigPage heading="h4" title={null} desc={null} panels={row.panels} />
    </div>
  )
}

/** 设置面板的「语枢套件」节：基础配置（占位）、技能、Agent 预设三个页签。 */
export function SettingsSection() {
  const t = useT()
  return (
    <div className="yak-ui">
      <ConfigPage heading="h2" title={t('sectionTitle')} desc={t('sectionDesc')} panels={KIT_PANELS} memory="settings" />
    </div>
  )
}
