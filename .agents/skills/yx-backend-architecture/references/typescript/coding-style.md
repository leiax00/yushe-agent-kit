# TypeScript 最小编码基线

> 受众：TypeScript 后端开发与评审者 ｜ 范围：工具链、编码和类型边界 ｜ 最后核实：2026-11-29（Node 官方发布计划与工具链 fixture）

每次 TypeScript 变更必读。目录与公开面见[项目结构](structure.md)，环境变量见[配置管理](config.md)，异常映射见 [Fastify](fastify.md)，检查流程见[验证指南](verification.md)。

## 版本与锁文件

- 新服务的 Node SHOULD 优先选当前 Active LTS，按[官方发布计划](https://github.com/nodejs/Release/blob/main/schedule.json)核对，以 `engines.node` 声明主版本范围。若关键框架或驱动尚未明确支持当前 Active LTS，可选其正式支持且未 EOL 的 LTS，并注明迁移条件（例如关键依赖正式支持且完整门禁通过）。支持矩阵优先于安装成功或冒烟通过。示例：截至核实日期，Node 26 自 2026-10-28 起处于 Active LTS，示例范围为 `"^26"`；Node 24 已进入 Maintenance LTS。存量服务不因此自动升级。
- 依赖和工具 SHOULD 选最新稳定且**互相兼容**的组合，不以 RC、alpha 或 beta 作基线。安装前核对 `engines`、`peerDependencies` 和上游兼容说明；锁定后验证实际编译器（如 `pnpm exec tsc --version`）及 lint、测试和构建。独立安排运行时升级，不混入业务改动。
- **兼容示例，不是默认选型**：TypeScript 7.0.2 的原生编译器没有旧 JS 编译器 API；如果所选 lint 工具仍依赖该 API，可按 [TypeScript 发布说明](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/)并存：`"@typescript/native": "npm:typescript@7.0.2"` 提供 `tsc`，`"typescript": "npm:@typescript/typescript6@6.0.2"` 提供 JS API 与 `tsc6`。实测 npm 在普通安装中可能为满足 peer 约束选用较旧编译器，安装成功不代表选中了预期版本。工具已兼容原生编译器时不保留双版本；若无可用组合，选受支持的稳定版本并说明取舍。
- 每仓库只用一种包管理器，MUST 声明 `packageManager` 并提交对应锁文件。团队默认 pnpm，npm 为替代；CI 固定安装方式见[验证指南](verification.md)。CI 显式安装声明的包管理器并校验 Node 版本，不依赖 `engines` 自动硬失败。安装依赖脚本按工具版本与项目策略审批，不为让 CI 通过而一律放行（[pnpm 审批](https://pnpm.io/cli/approve-builds)）。

## ESM、运行与构建

- 服务 MUST 在 `package.json` 声明 `"type": "module"` 与 `"private": true`。生产先编译到 `dist/` 再用 Node 启动；开发用 `tsx watch`。脚本示例：

```json
{
  "scripts": {
    "build": "tsc -p tsconfig.build.json",
    "start": "node --enable-source-maps dist/server.js",
    "dev": "tsx watch src/server.ts",
    "lint": "eslint . --max-warnings 0",
    "typecheck": "tsc --noEmit -p tsconfig.json",
    "test": "vitest run",
    "format": "prettier --check ."
  }
}
```

- 团队约定：源码中的 ESM 相对说明符 MUST 写实际扩展名，例如 `./order-service.ts`、`./index.ts`、`../generated/prisma/client.ts`；启用 `rewriteRelativeImportExtensions` 后，编译产物改写为 `.js`。纯类型导入用 `import type`，混合导入用内联 `type`。命名导出为主，跨领域经公开面导入。
- Node 的类型剥离不做类型检查，也不读取 `tsconfig` 的 `paths`；只用于直接运行无需转译语法的脚本。默认不用路径别名；确需时可考察 `package.json` 的 `#` 子路径导入，并验证源码、测试与产物均能解析。行为边界见 [Node TypeScript 文档](https://nodejs.org/api/typescript.html)。

## 两份 tsconfig

`tsconfig.json` 供 `typecheck` 与类型感知 lint：覆盖源码、测试和需要检查的工具配置。`tsconfig.build.json` 只给应用入口及其依赖产生产物，不引入测试或工具配置。示例的 `target` 应按目标 Node 支持的语法选择；引入 `prisma.config.ts` 等文件时将其加到检查配置的 `include`，不要加进构建配置（[TSConfig 参考](https://www.typescriptlang.org/tsconfig/)）。

```jsonc
// tsconfig.json
{
  "compilerOptions": {
    "module": "nodenext",
    "target": "es2025",
    "strict": true,
    "types": ["node"],
    "rewriteRelativeImportExtensions": true,
    "verbatimModuleSyntax": true,
    "erasableSyntaxOnly": true,
    "noUncheckedIndexedAccess": true
  },
  "include": ["src", "tests", "vitest.config.ts"]
}
```

```jsonc
// tsconfig.build.json
{
  "extends": "./tsconfig.json",
  "compilerOptions": { "rootDir": "./src", "outDir": "./dist", "sourceMap": true },
  "include": ["src"]
}
```

## ESLint 与 Prettier

- 格式交给 Prettier，ESLint 只查代码质量；`eslint-config-prettier` 放在其他规则之后（[集成说明](https://prettier.io/docs/integrating-with-linters)）。`.prettierignore` 和 ESLint 都排除 `dist/`、`coverage/` 及生成目录，示例用 `src/generated/`；生成源码仍参与编译。`format` 是只读检查，本地修复显式执行 `pnpm exec prettier --write <文件>`（npm 用 `npx prettier`）。
- ESLint 用平铺配置，显式安装配置引用的包。对 TS 启用 `strictTypeChecked` 和 [`projectService`](https://typescript-eslint.io/packages/parser/#projectservice)；受检查的 TS 文件应加入对应 `tsconfig.json`，不要用宽泛的 `allowDefaultProject` 绕过。示例 `eslint.config.js`：

```js
import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier";
import tseslint from "typescript-eslint";

export default defineConfig(
  globalIgnores(["dist/", "coverage/", "src/generated/"]),
  { files: ["**/*.js"], extends: [js.configs.recommended] },
  {
    files: ["**/*.ts"],
    extends: [js.configs.recommended, tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  prettier,
);
```

## 命名、类型与金额

- 变量与函数用 `camelCase`，类型与类用 `PascalCase`，模块级常量用 `UPPER_SNAKE_CASE`，布尔量可用 `is` / `has` 前缀；团队约定文件名用 `kebab-case`。命名应表达业务意图，见[简洁设计](../common/clean-design.md)。
- 外部输入 MUST 先按 `unknown` 处理，收窄或[校验](validation.md)后再使用，MUST NOT 让 `any` 穿透边界。状态集合用 `as const` 对象加派生联合代替需运行时转译的 `enum`；联合分支可用 `never` 做穷尽检查。
- 只读数据用 `readonly`，约束形状又保留字面量推断时用 `satisfies`。索引访问可能返回 `undefined` 时显式处理；不要用非空断言 `!` 代替边界检查。
- 金额默认 MUST 用**整数最小单位**（如分）。若使用 `number` 承载整数，输入与运算结果 MUST 满足 `Number.isSafeInteger`，不得用二进制浮点小数做金额运算。业务确需十进制精度或不固定的小数位时，显式选 `Prisma.Decimal` / decimal.js，并定义精度与舍入；JSON 表示见 [Zod 校验](validation.md)，列类型见 [Prisma](prisma.md)。

## 异常与 Promise

- 领域错误放相应的 `errors.ts`，MUST 继承 `Error` 并设置 `name`；包装低层错误 SHOULD 用 `new Error(message, { cause })` 保留因果链。默认抛异常，由 [Fastify](fastify.md) 集中映射；需要类型化错误分支时才考虑 Result 类型。
- MUST NOT 吞 Promise 拒绝；`void` 并不处理拒绝。独立后台任务必须自行捕获并记录上下文（见[日志](logging.md)）；lint 可拦部分未处理 Promise，空 `catch` 仍要靠评审。进程级失败与停机见 [Node.js 运行时](nodejs.md)。
