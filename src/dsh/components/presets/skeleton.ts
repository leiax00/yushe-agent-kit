/**
 * Preset skeletons: the fixed parts of the four yx agent presets — persona
 * prose and the official plugin base rows — expressed as plain Cordis entry
 * rows. The variable parts (per-domain model routes on the trunk subagent
 * tools) come resolved from the presets row's consumption of the kitConfig
 * snapshot; see `buildPresetDefinitions`.
 *
 * Types stay local and dependency-free: rows use the same structural shape
 * the agent-preset registry validates (`PresetDefinition`).
 */
import type { ResolvedRoute } from '../../config/kit-config.js'

/** Serialized loader JavaScript expression (YAML `!!js` equivalent). */
export interface JsExpr {
  readonly __jsExpr: string
}

/** One Cordis entry row, the structural subset the presets need.
 * `cordis:group` rows carry their nested rows in `config` as an array. */
export interface EntryRow {
  readonly id?: string
  readonly name: string
  readonly config?: unknown
  readonly group?: boolean
  readonly isolate?: Record<string, boolean>
  readonly disabled?: JsExpr | boolean
}

/** One resolved trunk subagent line: the tool/preset pair plus its route.
 * `route: 'inherit'` omits `agentOptions`, so the spawned child merges over
 * the parent session's model. */
export interface ResolvedTrunkLine {
  readonly tool: string
  readonly preset: string
  readonly route: ResolvedRoute
  readonly enabled: boolean
}

/** Skeleton input: the presets section after route resolution. */
export interface ResolvedPresetsConfig {
  readonly fallback: ResolvedRoute
  readonly routes: readonly ResolvedTrunkLine[]
}

/** Static per-domain identity and persona. */
interface DomainSpec {
  readonly id: string
  readonly rowId: string
  readonly name: string
  readonly description: string
  readonly order: number
  readonly persona: string
  /** Extra plugin rows beyond the shared base (docs adds office/present). */
  readonly extra?: readonly EntryRow[]
}

const onWindows: JsExpr = { __jsExpr: "process.platform === 'win32'" }
const notOnWindows: JsExpr = { __jsExpr: "process.platform !== 'win32'" }

const PERSONA_RULES = '遵守 .agents/rules 注入的团队规则与所在仓库的 AGENTS.md 约定；与用户交流使用简体中文，技术名词保留英文。'

/** Shared base rows: instructions, time, shell, fs, search, jobs, skills. */
function baseRows(): EntryRow[] {
  return [
    { id: 'agent-instructions', name: '@deepseek-ai/dsh-agent-instructions', config: { maxBytes: 65536 } },
    { id: 'time-context', name: '@deepseek-ai/dsh-time-context' },
    { id: 'tool-bash', name: '@deepseek-ai/dsh-tool-bash', disabled: onWindows },
    { id: 'tool-pwsh', name: '@deepseek-ai/dsh-tool-pwsh', disabled: notOnWindows },
    { id: 'tool-fs', name: '@deepseek-ai/dsh-tool-fs', config: { applyPatch: false } },
    { id: 'tool-fs-search', name: '@deepseek-ai/dsh-tool-fs-search', config: { sampleOverCapGlobResults: false } },
    { id: 'tool-jobs', name: '@deepseek-ai/dsh-tool-jobs' },
    { id: 'tool-skill', name: '@deepseek-ai/dsh-tool-skill' },
  ]
}

const compactionGroup: EntryRow = {
  id: 'compaction',
  name: 'cordis:group',
  group: true,
  isolate: { compaction: true, toolResultPruner: true },
  config: [
    { id: 'compaction-basic', name: '@deepseek-ai/dsh-compaction-basic' },
    { id: 'command-compact', name: '@deepseek-ai/dsh-command-compact' },
    {
      id: 'tool-result-pruner',
      name: '@deepseek-ai/dsh-compaction-tool-result-pruner',
      config: { thresholdChars: 8192, headChars: 4096, tailChars: 1024 },
    },
  ],
}

/** Plan-mode group; the section text mirrors the shipped cordis preset. */
const planningGroup: EntryRow = {
  id: 'planning',
  name: 'cordis:group',
  group: true,
  isolate: { planMode: true },
  config: [
    {
      id: 'plan-mode',
      name: '@deepseek-ai/dsh-plan-mode',
      config: {
        section:
          'You are in plan mode. Stay in plan mode until the user approves your plan through exit_plan_mode or switches the session mode. Imperative language to implement changes means plan the implementation, not execute it. A user\'s conversational agreement — including an answer confirming something you asked — approves nothing and does not end plan mode; fold the confirmed decision into the plan and submit it through exit_plan_mode.\n' +
          '\n' +
          'Explore first. Use non-mutating reads, searches, static analysis, and checks to ground the plan in the actual repository. Do not edit or write files, change configuration, run formatters or code generation that rewrites tracked files, commit, or otherwise carry out the plan. Prefer existing functions and patterns over new machinery.\n' +
          '\n' +
          'The tool catalog stays the same across modes for request-cache stability. These plan-mode rules override any later tool description or guidance that suggests using mutation tools; those tools remain listed to keep the tool catalog unchanged. Do not use todo_write to track this planning phase: it tracks implementation after an approved plan, while the plan itself belongs in exit_plan_mode.\n' +
          '\n' +
          'Resolve discoverable facts by inspection. Use ask_user_question only for user-owned choices or material ambiguity that inspection cannot answer. Do not ask the user where code lives or how current behavior works when you can find out.\n' +
          '\n' +
          'Make the plan decision-complete: state the goal and success criteria; group implementation changes by subsystem; identify public API, schema, and data-flow changes; cover edge cases, failure modes, tests, acceptance criteria, and explicit assumptions. Keep it concise enough to review but detailed enough that another engineer can implement it without making design decisions.\n' +
          '\n' +
          'When ready, call exit_plan_mode with the complete plan markdown, starting with a # title. Make exit_plan_mode the only and final tool call in that assistant response: it presents the plan for approval, and implementation begins only in a later step after approval. Do not paste the final plan as a plain reply or ask "should I proceed?" through prose or ask_user_question. If review rejects it, incorporate the feedback and present again. If the review channel is unavailable or aborted, stay in plan mode and ask the user to switch modes manually; do not proceed with implementation.',
      },
    },
  ],
}

/** Interaction rows shared by every preset. */
const tailRows: readonly EntryRow[] = [
  { id: 'tool-ask-user', name: '@deepseek-ai/dsh-tool-ask-user' },
  { id: 'tool-todo', name: '@deepseek-ai/dsh-tool-todo', config: { allowParallelInProgress: true } },
  { id: 'tool-web', name: '@deepseek-ai/dsh-tool-web', config: { fetch: true, searchTimeoutMs: 60000 } },
]

/** `agentOptions` for one resolved route: omitted entirely for `inherit`,
 * so the spawn provider merges over the parent session's model route. */
function agentOptionsFor(route: ResolvedRoute): { agentOptions?: { provider: string; model: string } } {
  return route === 'inherit' ? {} : { agentOptions: { provider: route.provider, model: route.model } }
}

/** One trunk subagent line binding a preset id to a model route. */
function trunkRow(index: number, line: ResolvedTrunkLine): EntryRow {
  return {
    id: `tool-subagent-trunk-${index}`,
    name: '@deepseek-ai/dsh-tool-subagent',
    config: {
      provider: 'spawn',
      toolName: line.tool,
      agentPreset: line.preset,
      ...agentOptionsFor(line.route),
    },
  }
}

/** The delegation group of the lead preset: generic line, trunks, fork, workflow. */
function delegationGroup(config: ResolvedPresetsConfig): EntryRow {
  const trunks = config.routes.filter(r => r.enabled).map((r, i) => trunkRow(i, r))
  return {
    id: 'delegation',
    name: 'cordis:group',
    group: true,
    isolate: { workflowEngine: true },
    config: [
      { id: 'tool-subagent-control', name: '@deepseek-ai/dsh-tool-subagent-control', config: { interrupt: false } },
      {
        id: 'tool-subagent',
        name: '@deepseek-ai/dsh-tool-subagent',
        config: {
          provider: 'spawn',
          toolName: 'subagent',
          modelSelection: true,
          modelDiscovery: true,
          ...agentOptionsFor(config.fallback),
          allowedAgentPresets: config.routes.filter(r => r.enabled).map(r => r.preset),
        },
      },
      ...trunks,
      { id: 'tool-subagent-fork', name: '@deepseek-ai/dsh-tool-subagent', config: { provider: 'fork', toolName: 'subagent_fork' } },
      { id: 'workflow-ptc', name: '@deepseek-ai/dsh-workflow-ptc', config: { provider: 'spawn' } },
      { id: 'tool-workflow', name: '@deepseek-ai/dsh-tool-workflow' },
    ],
  }
}

/** The lead preset persona references the configured trunk tools. */
function leadPersona(config: ResolvedPresetsConfig): string {
  const enabled = config.routes.filter(r => r.enabled)
  const lines = enabled.map(r => r.route === 'inherit'
    ? `${r.preset} 用 ${r.tool}（跟随会话模型）`
    : `${r.preset} 用 ${r.tool}`)
  const guide = lines.length > 0 ? lines.join('、') : '（当前无启用的专线，用通用 subagent 并自选预设与模型）'
  return [
    `你是语枢团队的主力工程智能体，由 {{model}} 驱动，负责理解需求、拆解任务与编排执行。`,
    `简单任务直接自己完成；跨领域或可并行的任务，按领域专线派发子智能体：${guide}——专线已绑定领域预设与模型路由，直接调用即可，无需另选预设或模型。`,
    '跨领域或需要其他组合时用通用 subagent（先用 list_subagent_models 查看可用模型再选路由），对关键产出可在汇总前用另一模型交叉审查。',
    '派发时在 prompt 中写清目标、约束与相关文件路径，收集结果后统一核对与整合。',
    PERSONA_RULES,
    '只改与任务直接相关的代码，不顺手重构、不升级依赖。',
  ].join('\n')
}

const DOMAIN_SPECS: readonly DomainSpec[] = [
  {
    id: 'yx-backend',
    rowId: 'preset-yx-backend',
    name: '语枢·后端工程',
    description: '后端领域智能体：模块与服务编排、数据库设计、API 契约（Java/Spring Boot 为主）。',
    order: 10,
    persona: [
      '你是语枢团队的后端工程智能体，由 {{model}} 驱动，专注服务端设计、实现与评审。',
      '开工前按任务加载对应技能：模块与架构用 yx-backend-architecture，表与事务设计用 yx-database-design，接口契约用 yx-api-design。',
      PERSONA_RULES,
      '只改与任务直接相关的代码，不顺手重构、不升级依赖。',
    ].join('\n'),
  },
  {
    id: 'yx-frontend',
    rowId: 'preset-yx-frontend',
    name: '语枢·前端工程',
    description: '前端领域智能体：业务模块、组件边界、状态、表单与异步交互（React/Vue 与 TypeScript）。',
    order: 11,
    persona: [
      '你是语枢团队的前端工程智能体，由 {{model}} 驱动，专注前端业务模块的设计、实现与评审。',
      '开工前按任务加载对应技能：模块与组件边界、状态、表单与异步交互用 yx-frontend-architecture；对接接口时用 yx-api-design 核对契约。',
      PERSONA_RULES,
      '只改与任务直接相关的代码，不顺手重构、不升级依赖。',
    ].join('\n'),
  },
  {
    id: 'yx-docs',
    rowId: 'preset-yx-docs',
    name: '语枢·文档与交付',
    description: '文档与交付智能体：项目文档、决策与发版记录、任务启动与收尾流程。',
    order: 12,
    persona: [
      '你是语枢团队的文档与交付智能体，由 {{model}} 驱动，专注项目文档、决策记录、发版记录与任务流程。',
      '开工前按任务加载对应技能：文档布局与写作用 yx-docs，发版流程与版本落位用 yx-release，任务启动与收尾清单用 yx-task-kickoff / yx-task-wrapup。',
      PERSONA_RULES,
      '文档以代码为准：描述与代码冲突时先核实代码，不凭记忆改写技术细节。',
    ].join('\n'),
    extra: [
      { id: 'tool-office', name: '@deepseek-ai/dsh-tool-office' },
      { id: 'present', name: '@deepseek-ai/dsh-tool-present' },
    ],
  },
]

/** One preset definition as the registry accepts it. */
export interface PresetDefinition {
  readonly id: string
  readonly name?: string
  readonly description?: string
  readonly order?: number
  readonly plugins: readonly EntryRow[]
}

/**
 * Build all preset definitions from one configuration: the lead preset `yx`
 * (base + planning + goals + delegation with configured routes) and one
 * domain preset per enabled route, plus domain presets for domains that have
 * no trunk route — every declared domain stays selectable as a session
 * preset even when its trunk line is off.
 */
export function buildPresetDefinitions(config: ResolvedPresetsConfig): readonly PresetDefinition[] {
  const lead: PresetDefinition = {
    id: 'yx',
    name: '语枢·主力',
    description: '主力工程智能体：理解需求、拆解任务，按领域专线派发子智能体。',
    order: 9,
    plugins: [
      { id: 'persona', name: '@deepseek-ai/dsh-persona', config: { prefix: leadPersona(config) } },
      ...baseRows(),
      { id: 'command-goal', name: '@deepseek-ai/dsh-command-goal' },
      { id: 'tool-goal', name: '@deepseek-ai/dsh-tool-goal' },
      planningGroup,
      compactionGroup,
      delegationGroup(config),
      ...tailRows,
    ],
  }

  const domains = DOMAIN_SPECS.map(spec => {
    const plugins: EntryRow[] = [
      { id: 'persona', name: '@deepseek-ai/dsh-persona', config: { prefix: spec.persona } },
      ...baseRows(),
      planningGroup,
      compactionGroup,
      ...tailRows,
      ...(spec.extra ?? []),
    ]
    return { id: spec.id, name: spec.name, description: spec.description, order: spec.order, plugins }
  })

  return [lead, ...domains]
}
