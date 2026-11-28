---
name: yx-task-kickoff
description: 开始一个开发任务时的启动流程：判断任务类型（迭代 / 大任务 / 小任务 / 修 bug），按类型走对应的启动清单（恢复上下文、开分支、开 note、拆解计划）。用于会话开始接到新任务、用户说"开始做 X / 修 X / 开始这个迭代"时加载。
---

# 任务启动

启动一个任务前先判断类型，再加载对应参考；类型判断依据任务本身的规模与意图，不是用户措辞的强弱。

## 任务类型判类

| 类型 | 判断特征 | 参考 |
|---|---|---|
| 迭代 | 一个开发周期/版本，含多个任务，需要排期与汇总 | [开始迭代](references/iteration.md) |
| 大任务 | 单一目标但需多步实现、跨模块或超过一两天量级，需要拆解 | [大任务](references/large-task.md) |
| 小任务 | 单一主题、可一次会话内完成并验证 | [小任务](references/small-task.md) |
| 修 bug | 修复既有缺陷，以定位根因为前提 | [修 bug](references/bugfix.md) |
| 继续已有任务 | 接手/恢复一个进行中的任务分支，含同步 main 与漂移检查 | [继续任务](references/resume-task.md) |

判断含糊时向用户确认类型，不赌方向。一个迭代中的单个任务按大/小任务或修 bug 处理，迭代参考仅负责周期层面的启动。

各类型开分支时共用 [开分支与 worktree 操作流程](references/branch-setup.md)；类型参考只补充该类型特有的步骤，不重复操作细节。

## 通用边界

- 分支命名、提交格式、推送授权由**宿主注入的 git 工作流规则**约束（kit 仓库为 `.agents/rules/git-workflow.md`，其他项目以该项目实际注入的规则为准；无注入规则时按[开分支与 worktree](references/branch-setup.md)的默认命名）。本 Skill 只引用不重定义。
- 会话启动的恢复上下文、对齐理解由宿主注入的交互规则（kit 仓库为 `interaction.md`）约束。
- note 的写作与生命周期规则以 **yx-docs skill 的「决策记录」参考**（`references/notes.md`）为权威定义，本 Skill 只约定"何时开、开在哪"；需要细则时加载 yx-docs，不依赖文件路径直达。
- 任务结束（完成或中止）的收尾流程见 **yx-task-wrapup** skill；本 Skill 开出的分支由它收口。
- 不因空目录或缺少 `.agents/`、`docs/` 自动转入初始化。若用户只想了解如何起项目，可提示 `/yx-project-init`，不代为调用。

多类型任务（如迭代启动后立即做第一个大任务）取对应参考的并集。
