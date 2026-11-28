/** 本 bundle 的 npm 包名：行配置座位 key 的前缀，也是加载器注册的模块 id。 */
export const BUNDLE_NAME = '@leiax00/yushe-agent-kit'
/** 配置中心行（包根行）的行 id，也是 settings 的 namespace。它只承载配置
 *  与浏览器半，自己没有配置入口：套件整体的配置在插件页的卡片里。 */
export const CONFIG_ROW_ID = 'yushe-agent-kit'
/** 插件页卡片（套件整体的配置）放哪些编辑器：顺序即页签顺序。 */
export const KIT_PANELS = ['basic', 'skills', 'presets'] as const
export type PanelKey = (typeof KIT_PANELS)[number]
/** 有「配置」按钮的两个组件行：技能行、预设行，各自打开哪个编辑器（只有
 *  一个，不画页签栏），`summaryKey` 是该行缺描述时的一句简介。规则行没有
 *  设置项，不在此列。 */
export const ROWS: ReadonlyArray<{ id: string; panels: PanelKey[]; summaryKey: 'summarySkills' | 'summaryPresets' }> = [
  { id: 'yushe-agent-kit-skills', panels: ['skills'], summaryKey: 'summarySkills' },
  { id: 'yushe-agent-kit-presets', panels: ['presets'], summaryKey: 'summaryPresets' },
]
/** 宿主半自建的只读 route：套件自带的技能清单。 */
export const CATALOG_ROUTE = '/yushe-agent-kit/catalog'
/** locale 词典 namespace。 */
export const NS = 'yushe-agent-kit'
/** 「跟随会话模型」在配置里的写法（提供方与模型都为空是同一含义）。 */
export const INHERIT = 'inherit'
