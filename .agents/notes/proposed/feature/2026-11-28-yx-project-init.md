# yx-project-init：按 kit 约定初始化新项目

> 状态：proposed ｜ 提出于 2026-11-28

## 背景

kit 已有任务级流程（kickoff → wrapup）与发版流程（release），但一个新仓库从零到"能走这套流程"之间缺一环：docs/ 布局、`.agents/` 落位、AGENTS.md 工作区约定、版本起点与发版记录都要手工按 yx-docs / yx-release 的约定拼，每次拼法不一。需要一个 skill 把这件事标准化，让新项目一出生就贴合 kit 的全部约定。

## 决策

1. **定位是流程，不是代码生成器**：skill 名 `yx-project-init`，与 kickoff / wrapup / release 命名风格一致；代码基线交给官方 initializer（Spring Initializr、create-vite、uv init、go mod init），skill 负责基线生成后"按 kit 约定落位"的清单。不在 skill 内置代码模板——模板会随框架版本过时，且违反"未验证的能力不宣称已验证"。
2. **形态先行**：先判定仓库形态（单服务 / monorepo / 独立发布库）与交付形态（发库 / 发服务），二者决定 docs 布局、releases 位置、版本与 tag 策略；这些语义只在 yx-docs layout 与 yx-release 定义，skill 只做判定与引用。
3. **只建有内容的文件**：遵循 yx-docs "不预建空结构"——初始化落位的 docs 只有 README、`tech/stack.md`（技术栈清单来自实际选型）、`releases/unreleased.md`（monorepo 按单元各一份）、AUTHORING.md；apis/、usage/、glossary 等有实料再建。`.agents/notes/` 不预建，随第一条 note 建立（kickoff 写文件时自然创建）。
4. **`.agents/` 经 yak 项目级安装落位**：不在 skill 里复制 kit；安装命令、目标工具选择与失败处理引用 yak 的实际行为（skills + rules 复制进 `.agents/`，项目侧覆盖插件）。
5. **决策一次问全**：形态、技术栈、单元名与坐标、目标工具、是否 git init / 首提交、库的 LICENSE，动手前一张清单问完，与 yx-release 的发布操作同风格。
6. **版本起点 0.1.0、不发版**：初始化只把版本载体置于 0.1.0，不打包、不 tag；首个版本由 yx-release 在有可发布内容时显式发。
7. **v1 不覆盖存量项目补齐**：审计已有仓库对照布局补缺是另一个场景（涉及迁移与冲突判断），不混进初始化流程。

## 放弃的替代方案

- skill 内置各栈代码模板直接生成骨架：可控但维护成本高，框架版本漂移后模板失真；官方脚手架 + 落位清单把"易变的部分"留给官方工具。
- 把初始化做成 kickoff 的一个任务类型：kickoff 的类型是按任务规模判的（迭代 / 大任务 / 小任务 / 修 bug），初始化是仓库级一次性动作，与任务生命周期不同层；混在一起会让 kickoff 的判类表失焦。
- 只落约定层不碰代码：用户要的是"方便后续开发"的完整脚手架，代码基线不在场时落位清单没有对象。

## 后果

- 新增 1 个 skill（入口 + 4 份 references：形态判定 / 多单元组织 / 代码基线 / 约定落位），README Skills 表、architecture.md 的 skill 清单、install.md 的"全套 N 个"同步。
- 后端 / 前端架构 skill 的模块目录约定成为落位清单的引用目标，不重复定义。

## 范围扩展：多单元与混合形态的沉淀（2026-11-28 讨论）

围绕"多后端 + 多前端 + App + framework + 组件库"的模拟推演出一批 kit 原本没有的约定，同一分支内一并落地，决策如下：

1. **`apps/` 是角色轴，只有两个值**（可部署 / 被消费）：不按技术分组，也不加 `services/` vs `apps/` 第三轴——那是交付形态，按单元记录，落成目录会与技术重合。技术靠单元名辨识。
2. **单元命名 `<领域>-<角色>` 且全局唯一**：单元名 = docs 目录名 = tag 主体，按领域分组目录时也不省略前缀。
3. **规模阶梯**：平铺为默认；按领域分组只在四个信号之一出现时升级（团队所有权、约 20 个单元、领域级共享代码、拆仓候选）；拆仓要三个条件同时成立。yx-docs 布局补了分组下 `docs/services/<领域>/<unit>/` 的递归写法。
4. **Java 每条版本线一个"既是聚合器又是 parent"的 pom**，根 pom 纯聚合：消除 we-portal 式"`versions:set` 升完要还原框架目录"的坑；Python / Go 没有 reactor，workspace 只做源码依赖，版本天然独立。
5. **版本线模型"多线 + 固定组"**写进 yx-release 版本决策：部署型单元 lockstep 为一组，App 线独立，框架线独立，私有包有版本号但不单独发版。
6. **发 App 是独立渠道**（yx-release 新增应用商店型发版）：版本号 + build 号两套语义、tag 按一次商店提交、不可回滚只能发新 patch、升级路径写服务端兼容窗口。
7. **前端与服务的对应按部署制品与消费面判定**，网关 / BFF 是普通服务单元、有触发点、不预建；跨服务路径前缀约定属于契约设计，初始化不预定义（yx-api-design 目前也无此约定，首个多服务任务里定）。
8. **移动端只到"载体 + 官方入口"一级**（Flutter / Expo / RN CLI / 原生），因未确认实际使用哪个栈，不写模块组织；用户确认后再补对应栈小节。

## 验收标准

- 入口 ≤100 行、纯路由；references 相对链接有效，无空目录与 TODO 占位。
- 路由验收：新建 Spring Boot 单服务 → 读形态判定 + Java 基线 + 落位，不读 Node；新建 pnpm workspaces monorepo → 读形态判定 + Node 基线 + 落位 + yx-release 版本策略判定。
- 在临时目录实测一条路径（Node 单服务）：生成基线、落位后 `yak doctor` 通过、docs 内链接有效、构建命令可运行。
