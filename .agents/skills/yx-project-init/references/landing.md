# 约定落位

代码基线就位后，把仓库变成"约定层齐备、可直接走 kickoff → wrapup → release"的形态。顺序：git → `.agents/` → AGENTS.md → README → docs 最小集 → 版本起点 → `.gitignore` 核对 → 验收 → 已授权的首提交。每步只建**有内容的文件**，布局语义以 yx-docs 布局参考为权威，本文只列清单与模板。

## 目录预检

任何写入（包括生成骨架、下载、`git init`、安装 kit）前，从当前技能目录运行只读[预检脚本](../scripts/preflight.mjs)：`node scripts/preflight.mjs <目标绝对路径> <dsh|claude>`。显示解析后的目标位置；与用户意图不符即停。没有 Node 时人工执行同样检查，不能把检查失败当作空目录。

| 现场 | 处理 |
|---|---|
| `empty`：不存在或确为空 | 确认方案后在该目标生成；不是对安装或首提交的授权。 |
| `review`：非空（包括只有 `.git`、README 的目录） | 检查隐藏文件、Git 根与工作区状态。只有用户确认是刚生成的骨架，且列明新增/改动范围后才继续；保留已有文件，不再运行生成器。存量代码或无法确认来源则停下。 |
| `stop` 或读取失败 | 打印冲突路径并退出，不执行生成、安装、清理或覆盖。`yak install` 会刷新同名副本，所以只要 kit 目标 skills/rules 目录非空或为软链（或 `.agents/`、`.claude/` 本身不是普通目录），即保守停下；另选空目录或把现有安装作为单独迁移任务。 |

安装前再核对一次（生成器也可能写入隐藏文件）。若本次约定文件已存在，只补缺；需要修改已有文件时先给差异，不整份替换。检查上级仓库，避免在无意选中的子目录里建立嵌套仓库或提交到父仓库。

## 1. git

- 获准且未初始化时 `git init -b main`（默认分支 main，与 git 工作流规则的 trunk 对应）；已是仓库则跳过，不改动既有历史与分支。
- 首提交前核对 `.gitignore`：生成器自带的基础项保留；补齐本栈构建产物、`.env*`、IDE 目录；**MUST NOT 忽略 `.agents/` 与 `docs/`**（项目级 kit 随仓库走）。

## 2. `.agents/` 落位（经 yak，不手工复制）

```bash
npx @leiax00/yushe-agent-kit install <target> .     # target：dsh | claude（yak 当前核实的两个目标）
```

实际行为（以 yak 输出为准）：kit 的 `skills/` 与 `rules/` 复制进项目 `.agents/`；`claude` 另建 `.claude/{skills,rules}` 相对软链指向它；`dsh` 额外确保 kit 整体插件已装，项目内容以更高优先级覆盖插件。`.agents/notes/` **不由安装器创建**——随第一条 note（kickoff 开任务时）建立，不预建。

- `npx` 拉取的是已发布版本；开发期验证用 `node /绝对路径/kit/dist/bin/yak.js install <target> .`（从目标目录调用 kit CLI 的绝对路径，勿把 kit 源仓库当作目标）。
- 安装失败时报告 yak 给出的手动命令，不自行拼目录。
- 验证：`npx @leiax00/yushe-agent-kit doctor` 无同名遮蔽、双源、失效软链。

## 3. AGENTS.md（工作区约定）

放在仓库根，≤40 行，只写本项目事实与指针，不复述 kit 规则正文：

```markdown
# AGENTS.md — 本仓库的工作约定

## 仓库定位
<一句话：项目是什么、给谁用。>

## 目录地图
<按形态列顶层目录及一句话职责；monorepo 列 apps/ 与 packages/ 下各单元。>

## 约定来源
- `.agents/rules/`：机制注入的强制约定（交互、git 工作流、文档底线），不依赖模型判断。
- `.agents/skills/`：模型按任务加载的领域知识（`yx-` 前缀），入口 SKILL.md 只做路由。
- `.agents/notes/`：决策记录，`{生命周期}/{class}/yyyy-mm-dd-主题.md`，一次变更一条；写法见 yx-docs 的决策记录参考。
- 文档布局与写法以 `yx-docs` 为准：README 是索引不是内容堆场、就近放置、单一权威定义、四层分工（git history / releases / 模块 history / notes）。

## 变更流程
任务走 `yx-task-kickoff` → `yx-task-wrapup`，发版走 `yx-release`；分支、提交格式与授权以 `.agents/rules/git-workflow.md` 为准。
```

## 4. README.md（路由入口）

```markdown
# <项目名>

<一两句：是什么、解决什么。>

## 快速上手
<基线验证过的命令：安装依赖、运行、测试；按栈写实际命令。>

## 文档
<只列已存在的文档：docs/tech/stack.md 等；monorepo 另加"仓库地图"表：单元 → 一句话职责。>
```

## 5. docs 最小集

| 文件 | 单单元 | monorepo | 内容 |
|---|---|---|---|
| `docs/releases/unreleased.md` | 建 | 每个可发布单元建 `docs/services/<unit>/releases/unreleased.md` | yx-docs 发版参考的 unreleased 空模板；根级 MUST NOT 放汇总 |
| `docs/tech/stack.md` | 建 | 建（覆盖全部单元） | 技术栈清单表：单元 / 技术 / 版本 / 用途；选型理由留一句摘要，完整论证将来链接 `.agents/notes/` |
| `docs/tech/architecture.md` | 不建 | 建 | 单元表：职责、依赖/消费者、版本组、交付渠道和成员记录位置；细化的模块文档在首个功能时按 yx-docs 模块目录建 |
| `docs/AUTHORING.md` | 建 | 建 | 5 行以内：怎么改这个仓库——先读 AGENTS.md，文档按 yx-docs，提交按 git 规则，note 随变更开 |

其余目录（`apis/`、`usage/`、`product/`、`modules/`、`glossary.md` 等）有实料再建，不在初始化时创建。`docs/tech/stack.md` 示例：

```markdown
# 技术栈

| 单元 | 技术 | 版本 | 用途 |
|---|---|---|---|
| order-service | Java / Spring Boot / Maven | 21 / <核实> / — | 后端服务 |

选型理由：<一句摘要；完整论证见对应 note（落地后补链接）。>
```

## 6. 版本起点

各单元版本载体已在代码基线阶段置于 `0.1.0`（Go 无载体，tag 即版本）；此处只核对载体与 `releases/` 的对应关系——每个可发布单元都有一份 `unreleased.md`，即使没有版本文件；不单独发布的私有包即使有 `version` 也不建记录。**不 tag、不发布**：首个版本由 yx-release 在有可发布内容时显式发。

## 7. 验收（可观察）

1. `yak doctor`：无遮蔽 / 双源 / 失效软链。
2. `.agents/skills/yx-task-kickoff/SKILL.md` 与 `.agents/rules/git-workflow.md` 存在——kickoff 可直接开始。
3. docs 内相对链接全部可解析（README → docs、AGENTS.md → 规则文件）。
4. 基线构建 / 测试命令在落位后重跑仍通过。
5. `.gitignore` 未忽略 `.agents/`、`docs/`。
6. 没有 TODO 占位与空目录。

验证过的与未验证的分开写进汇报：仓库路径与形态、基线命令与版本、落位文件清单、未做的事（未 tag / 未推送 / 未发版）、下一步从 yx-task-kickoff 开始。

## 8. 首提交

验收通过后才提交。`git init` 与首提交的授权在"一次问全"里取得；首提交信息沿用 kit 的 git 工作流格式（`type(scope): 中文描述`）作为新仓库的起点：

```text
chore(init): 初始化 <项目名>（<形态>，<技术栈>）
```

推送 MUST 另行显式授权，初始化指令不隐含。首提交后 `git status` 应为空。

## 边界

- 不安装全局工具、不创建 CI / 容器 / 环境配置文件：它们在对应任务里按实际平台建立。
- 编排层文件（根聚合 `pom.xml`、`pnpm-workspace.yaml`、uv workspace 根、`go.work`）按[多单元组织](monorepo.md)第 4 节的触发条件建，单单元不建；网关、BFF 不预建。
- 生成器已给的文件保留；团队已有的 README、LICENSE 等不按模板覆盖。
- 存量仓库不走本清单（无 git init、不覆盖已有 README / AGENTS.md / docs）。
