---
name: yx-project-init
description: 新项目初始化：判定仓库形态（单服务 / monorepo / 独立发布库 / 移动应用）与交付形态（发服务 / 发 App / 发库），用官方脚手架生成代码基线，再按 kit 约定落位 git、.agents/、AGENTS.md、docs/ 布局、版本起点与发版记录，使仓库直接具备走 kickoff → wrapup → release 的条件；monorepo 的目录组织、编排层与版本线模型一并给出。用于用户说"新建项目 / 初始化仓库 / 搭脚手架 / 起 monorepo / 起一个服务"时加载；存量项目补齐不在范围。
---

# 项目初始化

初始化是**仓库级一次性动作**，产出 = 可运行的代码基线 + 齐备的约定层。代码基线由官方 initializer 生成，本 skill 不内置代码模板；约定层按 yx-docs / yx-release 的既有定义落位，本 skill 只做判定与清单。存量项目对照布局补缺不在本 skill 范围。

## 流程路由

| 步骤 | 何时读 | 参考 |
|---|---|---|
| 形态判定 | 新仓库，需定单服务 / monorepo / 库 / 移动应用、发服务 / 发 App / 发库、docs 与 releases 落位差异 | [形态判定](references/shape.md) |
| 多单元组织 | monorepo：单元命名、平铺还是按领域分组、每种栈的编排层、版本线模型、前端与服务对应、框架 / 私有包、拆仓判据 | [多单元组织](references/monorepo.md) |
| 代码基线 | 形态与技术栈已定，需选 initializer、生成后按 kit 模块目录约定调整 | [代码基线](references/baseline.md)（只读本次栈的小节） |
| 约定落位 | 基线就位，需建 git、`.agents/`、AGENTS.md、docs、版本起点与发版记录，并验收 | [约定落位](references/landing.md) |

多栈仓库（如 monorepo 含 Java 服务 + 前端应用 + 移动应用）取各栈小节的并集，不默认全读。

## 执行步骤

1. **收集信息**（只读）：目标目录是否存在、是否为空、是否已是 git 仓库；本机已装的工具链版本（node / java / uv / go 等，与所选栈对应）；`yak` 是否可用（`npx @leiax00/yushe-agent-kit --version`）。目录非空且已有代码 → 不是初始化场景，停下说明。
2. **一次问全**：按[形态判定](references/shape.md)整理决策清单——仓库形态、交付形态、版本策略、技术栈与版本、单元名与坐标（`<领域>-<角色>`；包名 / groupId+artifactId / module path）、编排层、`.agents/` 落位的目标工具、是否 `git init` 与首提交、库的 LICENSE 与 scope——一张清单问完，答复后不再中途询问；只有清单之外的情况（initializer 失败、工具版本不满足）才再问。
3. **代码基线**：按[代码基线](references/baseline.md)本次栈的小节运行 initializer，完成"生成后调整"清单；验证基线可构建 / 可运行，失败如实报告不进入下一步。
4. **约定落位**：按[约定落位](references/landing.md)执行清单：git → `.agents/` → AGENTS.md → README → docs 最小集 → 版本起点 → `.gitignore` 核对 → 首提交（如已授权）。
5. **验收**：跑落位参考的验收项（`yak doctor`、docs 内链有效、构建命令可运行、kickoff 可直接开始）；验证过的与未验证的分开记录。
6. **汇报**：仓库路径与形态、基线命令与版本、落位文件清单、验证状态、未做的事（未 tag、未推送、未发版）；下一个任务从 **yx-task-kickoff** 开始。

## 通用边界

- **只建有内容的文件**：docs 最小集之外（apis/、usage/、glossary 等）有实料再建，`.agents/notes/` 随第一条 note 建立；布局权威在 **yx-docs** 的布局参考，本 skill 不重复定义目录语义。
- **版本起点 0.1.0，不发版**：初始化只把版本载体置于 0.1.0；tag、推送、发布 MUST 显式授权，由 **yx-release** 执行，初始化指令不隐含任何一步。
- **`.agents/` 经 yak 项目级安装落位**（`npx @leiax00/yushe-agent-kit install <target> .`），不在 skill 里复制 kit；安装结果以 yak 输出为准，失败时报告 yak 给出的手动命令。
- 模块目录、分层与命名约定以 **yx-backend-architecture** / **yx-frontend-architecture** 为准，基线参考只指出"生成后要调整到哪"，不重定义。
- 不安装全局工具、不强制升级框架版本；initializer 命令与参数按所用版本核实（`--help`）后再用，未验证的命令不写成保证。
- 提交格式、提交 / 推送授权由**宿主注入的 git 工作流规则**约束（kit 仓库为 `.agents/rules/git-workflow.md`，其他项目以该项目实际注入的规则为准）。
- 跨 skill 协作：初始化完成后任务走 **yx-task-kickoff**，收尾走 **yx-task-wrapup**，发版走 **yx-release**。
