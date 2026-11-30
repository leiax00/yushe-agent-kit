# 架构

> 受众：维护者与 agent ｜ 范围：本 kit 的资源模型与文档结构 ｜ 最后核实：2026-11-18

## 定位

智能体脚手架资源的**单一事实来源**：skills、rules（commands/hooks 随内容增加建立）。各 CLI 工具的目录只能由源映射产生（软链/复制/安装器），禁止目标侧修改后回漏。

## 资源模型：rules 与 skills 的分工

| 载体 | 性质 | 加载方式 | 适合的内容 |
|---|---|---|---|
DSH 插件的源码布局（`src/dsh/`）：

| 目录 | 内容 |
|---|---|
| `index.ts`、`cordis/` | 配置中心行（包根行）的入口与装配方 |
| `config/` | 配置中心行自己的宿主半：kit Config、技能清单只读 route |
| `components/` | 三个组件行各占一个子目录：`skills/`、`rules/`、`presets/`，各自的 `locale/` 就近放在组件内 |
| `components/presets/prompts.ts` | 预设的全部提示词：共用底线、主力预设、三个领域预设、计划模式规则（中文），改提示词只动这个文件 |
| `client/` | 配置界面的前端工程（三个入口共用），编译成单文件 `client.js` |
| `locale/` | 配置中心行自己的词典 |

| `.agents/rules/*.md` | 强制约定 | **机制注入**（DSH 经 kit 整体插件的 rules 组件；Claude Code 原生支持），可选 frontmatter 门控（`alwaysApply`/`paths`） | 每会话必守的底线、按文件类型触发的强制规则 |
| `.agents/skills/<name>/` | 领域知识 | **模型按任务加载**（SKILL.md 路由 + references 条件加载） | 触发条件在用户消息中可见的任务型知识 |

判定标准：模型能否可靠判断"何时需要"——不能（新会话/压缩后）走机制注入，能（git 操作、文档读写、架构设计）走 skill。

## Skills

9 个 skill，`yx-` 前缀，互相显式协作不自动依赖：

- `yx-backend-architecture` / `yx-frontend-architecture`：实现与评审规范（Java 完整，Python 与 TypeScript 核心专题并按任务路由，Go 基础指南）
- `yx-api-design` / `yx-database-design`：契约与数据设计
- `yx-docs`：文档体系（结构/读/写/记录，含本仓库文档结构的定义）
- `yx-project-init`：手动优先的新项目初始化（仓库形态与交付形态判定、多单元组织、官方脚手架出代码基线、按 kit 约定落位 git / `.agents/` / AGENTS.md / docs / 版本起点）
- `yx-task-kickoff` / `yx-task-wrapup`：任务启动与收尾流程（类型/场景判类，成对使用）
- `yx-release`：发版流程（版本决策与策略判定含多线 + 固定组、记录迁移、tag 与渠道发布；版本落位分技术栈参考 npm/Maven/Python/Go，另含服务部署型与应用商店型发版）

设计约定（详见 [skill 编写规范](../standards/skill-authoring.md)）：入口纯路由 ≤100 行、references 一文件一主题、RFC 2119 强度、诚实标注成熟度；可执行检查放技能的 `scripts/`，默认只读。

## 决策记录

`.agents/notes/`：一次变更一条记录，与特性分支对应；proposed → implemented，rejected 保留防重复踩坑。本 kit 自身的设计决策（如 rules/skills 分工、yx-docs 结构取舍）均记录于此。

## 本仓库文档结构

单服务形态：

```text
docs/
├── usage/          # install.md、dsh-discovery.md
├── tech/           # 本文件（架构综述）
├── standards/      # skill-authoring.md（skill 编写规范）
├── releases/       # unreleased.md（发版记录）
├── glossary.md     # 术语表
└── AUTHORING.md    # 贡献指南
```

暂不预建：product/（工具库无产品定义需求）、modules/（skills 自含文档即模块文档；CLI 的模块文档待其稳定后再建）、references/、iterations/、apis/——有实料再建。

## yak CLI（安装器）

单包发布：根 `package.json`（bin: `yak` / `yushe-agent-kit`，TypeScript 源码 → `dist/` 产物分发，运行时依赖 commander），`.agents/` 载荷随包分发，`npx @leiax00/yushe-agent-kit install <target>` 安装到各工具。**依赖边界**：CLI 可用外部依赖；`.agents/dsh/plugins/*` 保持零依赖（link: 安装不装依赖，插件硬约束）。

- `src/cli/targets/registry.ts` 是"资源 → 目标路径"映射的**唯一权威**；未核实目录约定的目标拒绝安装。
- 软链优先、复制兜底；实体目录判 conflict 不覆盖（保护用户自有安装）。
- `doctor` 诊断实际踩过的坑：项目 `.dsh/skills` 遮蔽、双源副本、失效软链、SKILL.md 命名不一致。
- 设计取舍详见 [.agents/notes/implemented/feature/2026-11-19-yak-cli.md](../../.agents/notes/implemented/feature/2026-11-19-yak-cli.md)。

## 安装映射

映射唯一权威是 [src/cli/targets/registry.ts](../../src/cli/targets/registry.ts)；已支持 DSH 与 Claude Code，其余目标核实目录约定后登记。

Claude Code 另有不经 CLI 的**插件市场通道**：本仓库即单插件市场（`.claude-plugin/`，插件 source 为仓库根、`skills` 指向 `.agents/skills/`），仅分发 skills——插件组件没有 rules 形态，rules 只能走 CLI 映射；两条 skills 通道二选一（双装即双源）。
