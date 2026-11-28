/**
 * 中文词典——文案的事实来源：键集合以这里为准，`Dictionary` 由它推导，
 * 英文词典必须逐键对齐（少一个键、多一个键都过不了类型检查）。
 *
 * 文案按界面分区，键名语义化；`{name}` 形式的占位由宿主 locale 服务替换。
 */
export const zh = {
  // ---- 入口与外壳
  settingsNav: '语枢套件',
  sectionTitle: '语枢套件',
  sectionDesc: '技能与 Agent 预设的配置。改动自动保存，保存后即时生效。',
  configTitle: '套件配置',
  cardDesc: '技能与 Agent 预设的套件配置，改动自动保存、即时生效。下方与套件同名的组件只承载这份配置，本身没有设置项。',
  summarySkills: '套件自带技能的开关与调用方',
  summaryPresets: '通用 subagent 与各领域 Agent 的模型路由',
  tabBasic: '基础配置',
  tabSkills: '技能配置',
  tabPresets: 'Agent 预设配置',
  basicPlaceholder: '套件级通用设置（如各类总开关）将放在这里，目前暂无可配置项。',

  // ---- 通用：加载 / 只读 / 自动保存
  loading: '正在读取配置…',
  unavailable: '套件配置暂不可用：承载它的组件「语枢套件」未启用或尚未就绪，可在「插件」里查看它的状态',
  readonly: '当前配置只读（宿主未开放写入）',
  autoSaveNote: '改动自动保存，保存后即时生效',
  saving: '保存中…',
  saveRejected: '有一处修改没能保存，已恢复为当前已保存的配置',
  retry: '重试',
  dropChange: '放弃这次修改',
  tabUnsaved: '有修改还没保存',
  tabFailed: '保存失败',
  clearFilter: '清除筛选',
  noMatch: '没有匹配的模型',

  // ---- Agent 预设
  noRoutes: '暂无领域专线',
  fallback: '通用默认路由',
  fallbackHint: '通用 subagent 未另行指定模型时使用',
  agents: '领域 Agent',
  inherit: '跟随会话模型',
  inheritHint: '不指定模型，跟随发起派发的会话所用的模型',
  provider: '提供方',
  model: '模型',
  enabled: '启用',
  enabledHint: '关闭后该专线不出现在主力预设的派发工具里',
  emptyRoute: '未填写时仍跟随会话模型',
  incompleteNamed: '有路由没填全（提供方与模型要同时填写），填全后自动保存：{names}',
  incompleteHidden: '（有未填全的 Agent 被筛选隐藏了）',
  chainKept: '含候选链（{n} 个候选，按序探测）：此时提供方 / 模型不生效，本面板不编辑候选链',
  rules: '所选模型不在宿主模型目录中时（例如后来被移除），该路由自动退回「跟随会话模型」。',
  presetBroken: '预设注册异常：',
  filterAgents: '筛选 Agent 预设',
  agentCount: '匹配 {m} / {n} 个 Agent',
  noMatchAgents: '没有匹配的 Agent 预设，换个关键词试试',
  savedPresets: '已保存，预设已按新路由重新注册',

  // ---- 模型下拉
  catalogLoading: '正在读取模型目录…',
  catalogEmpty: '模型目录为空：可在「模型」设置里添加或获取可用模型',
  catalogFailed: '模型目录读取失败，可直接填写提供方与模型：',
  notListedSuffix: '（不在当前模型目录中）',
  searchModels: '搜索模型',
  clearSearch: '清除搜索',
  pickModel: '选择模型',

  // ---- 技能
  skillsLoading: '正在读取技能清单…',
  skillsFailed: '技能清单读取失败：',
  skillsEmpty: '套件里没有技能',
  skillsStale: '技能配置尚未就绪：宿主半还是旧结构，重启宿主后可用',
  filterSkills: '筛选技能',
  skillCount: '匹配 {m} / {n} 个技能',
  noMatchSkills: '没有匹配的技能，换个关键词试试',
  skillEnabledHint: '关闭后模型看不到这个技能，也不能用 / 调用',
  invocationLabel: '调用方',
  optAll: '全部',
  optModel: '模型调用',
  optUser: '用户调用',
  optNeither: '不开放调用',
  skillBroken: '无法加载：',
  skillOffNote: '已关闭：模型看不到这个技能，也不能用 / 调用。调用方式会保留，重新开启后照旧生效。',
  nobodyMayInvoke: '模型与用户都已关闭：这个技能实际上不会出现。',
  offTag: '已关闭',
  nobodyTag: '未开放调用',
  skillsRules: '只关掉「模型可调用」的技能，仍可在输入框里用 / 加技能名手动调用；项目或用户目录里的同名技能不受这里的开关影响。',
  savedSkills: '已保存，技能清单已更新',

  // ---- 领域名（预设 id 的兜底译名；名册可用时不用）
  'domain.yx-backend': '后端工程',
  'domain.yx-frontend': '前端工程',
  'domain.yx-docs': '文档与交付',
} as const

export type Dictionary = { [K in keyof typeof zh]: string }
export type MessageKey = keyof typeof zh
