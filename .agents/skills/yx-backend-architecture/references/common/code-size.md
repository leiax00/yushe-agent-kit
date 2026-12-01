# 文件与函数行数建议

## 团队默认评审线

Java、Python、TypeScript 和 Go 统一 **SHOULD（强烈建议）**：单个源码文件不超过 **300 行**，单个函数或方法不超过 **60 行**。这是便于团队评审的默认值，不是语言标准、质量评分或默认 CI 阻断线；项目已有明确门禁时遵循项目约定。

达到阈值不算超限。超过时先判断拆分能否改善可读性；如果保留在一起更清楚，或拆分会割裂一个完整流程，MAY 超限，在评审中简述理由即可。职责明显混杂时，即使未超限也 SHOULD 拆。重构取舍见[简洁设计](clean-design.md)。

外部参考：[《阿里巴巴 Java 开发手册》嵩山版「代码格式」第 11 条](https://developer.aliyun.com/article/1589862)将「单个方法的总行数不超过 80 行」列为【推荐】，其口径计入签名、大括号和空行，但不计注释。本文的 60 行按下文口径计入实现范围内的注释，300 行文件阈值也是团队自定，均不是阿里规约。

## 怎么计数

- **文件**：用项目格式化器处理后，数物理行。空行、注释、导入、类型声明及多行字符串均计入；文件末尾的换行符只结束当前行，不额外算一行。文件长度不是每行字符数。
- **函数／方法**：从定义（含多行签名，不含前置注释、装饰器或注解）到实现语法的最后一行，首尾均计入；范围内的空行、注释、多行字符串、括号和嵌套实现都计入。适用于有实现的顶层函数、方法、构造器和回调；纯声明无实现者只计文件行数。嵌套函数分别检查，也计入其外层函数跨度；不把嵌套回调当绕过手段。
- 上述是评审的参考口径。项目用现成工具作 CI 门禁时 MUST 声明任何计数差异，并用「刚好等于上限」和「超一行」样例确认行为；不能把语句数或圈复杂度当成行数检查。

## 超限怎么处理

1. **优先按职责或变化原因拆。** 文件按业务能力、协议、存储等真实边界拆；方法按可命名的业务步骤或独立规则拆。MUST NOT 仅为达标挤成一行、删除必要注释、按行号切文件或引入只转发的辅助方法。
2. **例外就近说明。** 生成代码、第三方原样代码和构建产物可按显式路径排除。人工维护的迁移、协议映射和表驱动测试数据不是自动豁免，但同一份迁移或测试表完整保留更好审阅时，可以说明原因后保留，不必另走审批流程。
3. **存量逐步改善。** 不因无关改动强制重构超限文件。自动检查默认只提示；若项目另行决定启用阻断门禁，先记录存量超限项，并为有理由的例外提供窄范围豁免。

## 工具落地

| 语言 | 接入建议与口径差异 |
|---|---|
| Java | [Checkstyle `FileLength`](https://checkstyle.org/checks/sizes/filelength.html) 限定 `.java`；[`MethodLength`](https://checkstyle.org/checks/sizes/methodlength.html) 开启 `countEmpty` 检查方法和构造器，不能单靠它覆盖 lambda，也不要假定其起点等于完整签名起点。 |
| Python | 文件用物理行检查，函数可用 Python AST 的 `lineno` / `end_lineno` 检查 `FunctionDef`、`AsyncFunctionDef`；若要检查多行 lambda，同样纳入 `Lambda`。[Ruff `PLR0915`](https://docs.astral.sh/ruff/rules/too-many-statements/) 是语句数的补充检查，不替代行数。 |
| TypeScript | ESLint [`max-lines`](https://eslint.org/docs/latest/rules/max-lines) 与 [`max-lines-per-function`](https://eslint.org/docs/latest/rules/max-lines-per-function)；`skipBlankLines`、`skipComments` 均为 `false`，函数规则需要覆盖 IIFE 时设 `IIFEs: true`。用项目的 TS parser 验证方法、箭头函数与签名边界。 |
| Go | 文件用物理行检查；[golangci-lint `funlen`](https://golangci-lint.run/docs/linters/configuration/#funlen) 可作函数长度的近似检查，单独验证计数范围和回调覆盖。要求与参考口径一致时，用 `go/parser` / `go/token` 分别量 `FuncDecl` 和 `FuncLit` 的起止行。 |

已有合适检查器时优先复用；项目尚未配置时先按评审口径检查，不把读取本篇当成 CI 已启用。
