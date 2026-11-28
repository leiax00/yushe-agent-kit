/**
 * Preset skeletons: the fixed parts of the four yx agent presets — the
 * official plugin base rows — expressed as plain Cordis entry rows. The
 * persona prose lives next door in `prompts.ts`. The variable parts (per-domain model routes on the trunk subagent
 * tools) come resolved from the presets row's consumption of the kitConfig
 * snapshot; see `buildPresetDefinitions`.
 *
 * Types stay local and dependency-free: rows use the same structural shape
 * the agent-preset registry validates (`PresetDefinition`).
 */
import type { ResolvedRoute } from '../../config/kit-config.js'
import { DOMAIN_PERSONAS, leadPersona, NO_TRUNK_GUIDE, PLAN_MODE_SECTION, type DomainPresetId } from './prompts.js'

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
  /** 预设 id，同时是 `prompts.ts` 里人设的键。 */
  readonly id: DomainPresetId
  readonly rowId: string
  readonly name: string
  readonly description: string
  readonly order: number
  /** Extra plugin rows beyond the shared base (docs adds office/present). */
  readonly extra?: readonly EntryRow[]
}

const onWindows: JsExpr = { __jsExpr: "process.platform === 'win32'" }
const notOnWindows: JsExpr = { __jsExpr: "process.platform !== 'win32'" }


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

/** Plan-mode group; the guidance text is `PLAN_MODE_SECTION` in prompts.ts. */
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
        // 文本见 prompts.ts（对照宿主自带预设的那段规则，中译）
        section: PLAN_MODE_SECTION,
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
function leadPersonaOf(config: ResolvedPresetsConfig): string {
  const enabled = config.routes.filter(r => r.enabled)
  const lines = enabled.map(r => r.route === 'inherit'
    ? `${r.preset} 用 ${r.tool}（跟随会话模型）`
    : `${r.preset} 用 ${r.tool}`)
  return leadPersona(lines.length > 0 ? lines.join('、') : NO_TRUNK_GUIDE)
}


const DOMAIN_SPECS: readonly DomainSpec[] = [
  {
    id: 'yx-backend',
    rowId: 'preset-yx-backend',
    name: '语枢·后端工程',
    description: '后端领域智能体：模块与服务编排、数据库设计、API 契约（Java/Spring Boot 为主）。',
    order: 10,
  },
  {
    id: 'yx-frontend',
    rowId: 'preset-yx-frontend',
    name: '语枢·前端工程',
    description: '前端领域智能体：业务模块、组件边界、状态、表单与异步交互（React/Vue 与 TypeScript）。',
    order: 11,
  },
  {
    id: 'yx-docs',
    rowId: 'preset-yx-docs',
    name: '语枢·文档与交付',
    description: '文档与交付智能体：项目文档、决策与发版记录、任务启动与收尾流程。',
    order: 12,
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
      { id: 'persona', name: '@deepseek-ai/dsh-persona', config: { prefix: leadPersonaOf(config) } },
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
      { id: 'persona', name: '@deepseek-ai/dsh-persona', config: { prefix: DOMAIN_PERSONAS[spec.id] } },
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
