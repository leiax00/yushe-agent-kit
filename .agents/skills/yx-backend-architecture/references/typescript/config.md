# 配置管理

本文件是 Node.js 服务配置的权威定义：环境变量加载、启动时校验与唯一配置对象、`NODE_ENV`、密钥与 `.env` 文件。不覆盖：配置代码的归属目录见[项目结构](structure.md)，排版与命名见[编码基线](coding-style.md)，Zod 的校验语义（coerce、strict、错误格式）见 [Zod 校验](validation.md)，日志级别的消费方式见[日志](logging.md)，Fastify 构建方式见 [Fastify](fastify.md)。跨语言的“凭据不入源码”原则见[通用原则](../common/common.md)，本文只引用不重复。实测环境：Node 26.13.1（24.15.0 对照）、Zod 4.6.7、npm 11.12.1、pnpm 11.28.5；Node 大版本或依赖升级后复测下文标注的行为。

## 配置来源

- 环境变量是部署差异的载体，检验标准是代码库可随时开源而不泄露凭据（[12-Factor 配置](https://12factor.net/config)）；Docker 与编排系统里 MUST 用真实环境变量注入，生产启动 MUST NOT 依赖 `.env` 文件。
- 本地开发用 Node 内置的 `--env-file`，团队约定不引入 dotenv，理由是运行时已覆盖、少一个依赖。实测 Node 26.13.1（24.15.0 一致）：路径相对当前目录解析，文件不存在报 `node: .env: not found`、退出码 9，所以 MUST 在项目根执行脚本；同一变量同时存在于 shell 与文件时 shell 优先；多个 `--env-file` 后者覆盖前者；`$VAR` 不展开、`export` 前缀被忽略、引号被去掉（[CLI 文档](https://nodejs.org/api/cli.html#--env-filefile)）。`--env-file-if-exists` 在文件缺失时只提示 `not found. Continuing without it.` 并继续（[CLI 文档](https://nodejs.org/api/cli.html#--env-file-if-existsfile)），dev 脚本用它：`"dev": "tsx watch --env-file-if-exists=.env src/server.ts"`（实测 tsx 4.23.15 透传该参数）。

## 构造与校验

- 启动时调用一次 `loadConfig()`，用 Zod 解析 `process.env`（社区主流做法，[refine](https://zod.dev/api?id=refine)、[coerce](https://zod.dev/api?id=coercion)）：必填项（`DATABASE_URL`、`API_KEY`）MUST NOT 给默认值，缺失即失败；`PORT`、`LOG_LEVEL` 这类有合理默认的才 `.default()`；跨字段规则用 `.refine(fn, { error, path })` 挂到具体字段。校验失败 MUST 终止进程（fail-fast），不带着错误配置提供服务：实测 Node 26.13.1 未捕获的 `ConfigError` 退出码 1，输出如下。

```text
ConfigError: 配置校验失败：
✖ Invalid input: expected string, received undefined
  → at DATABASE_URL
```

- 后续代码只读 `Config` 对象，MUST NOT 在业务代码里散读 `process.env`；未声明的键被 Zod 剥掉，`Config` 只含 schema 列出的字段（实测 4.6.7）。`PORT=""` 会被 `z.coerce.number()` 变成 0，靠 `min(1)` 拦下（实测报 too_small）；coerce 的完整陷阱见 [Zod 校验](validation.md)。错误文本用 `z.prettifyError` 生成（[Formatting errors](https://zod.dev/error-formatting?id=zprettifyerror)）。

```ts
// ---- src/config.ts
import { z } from "zod";

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    DATABASE_URL: z.url({ protocol: /^postgres(?:ql)?$/ }),
    API_KEY: z.string().min(1),
    LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
    BODY_LIMIT: z.coerce.number().int().positive().default(1_048_576),
  })
  .refine(
    (env) => env.NODE_ENV === "development" || env.API_KEY !== "supersecret",
    {
      error: "非开发环境必须替换示例密钥",
      path: ["API_KEY"],
    },
  )
  .transform((env) => ({
    nodeEnv: env.NODE_ENV,
    port: env.PORT,
    databaseUrl: env.DATABASE_URL,
    apiKey: env.API_KEY,
    logLevel: env.LOG_LEVEL,
    bodyLimit: env.BODY_LIMIT,
  }));

export type Config = z.infer<typeof envSchema>;

export class ConfigError extends Error {
  constructor(detail: string) {
    super(`配置校验失败：\n${detail}`);
    this.name = "ConfigError";
  }
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) throw new ConfigError(z.prettifyError(parsed.error));
  return parsed.data;
}
```

- Fastify 中的传递：`buildApp(config, logger, prisma)` 显式接收配置（签名与入口分工见[项目结构](structure.md)），MUST NOT 用 `decorate` 把配置对象挂成全局再在插件里散读。

## NODE_ENV

- `NODE_ENV` 只允许 `development` / `test` / `production` 三个值（`z.enum`），行为按它分支，如开发环境才启用 pretty 日志（见[日志](logging.md)）。12-Factor 不建议把变量分组成“环境”，这里只保留这一个区分运行形态的开关，其余变量各自独立。
- `NODE_ENV` 只是应用和工具读取的环境变量，不是生产性能开关。实测 npm 11.12.1 在 `NODE_ENV=production` 时默认省略开发依赖（[omit 配置](https://docs.npmjs.com/cli/v11/using-npm/config#omit)）。镜像的构建阶段显式安装开发依赖，运行阶段只保留运行依赖。

## 密钥

- 密钥 MUST 只经环境变量或编排的 secret 注入，MUST NOT 写进仓库。非开发环境 MUST 在启动时拒绝示例密钥（上面 `.refine` 那条规则；实测 4.6.7 `production` 下 `supersecret` 报 `非开发环境必须替换示例密钥 → at API_KEY`，`development` 放行）。团队约定：提交只含占位符的 `.env.example`，`.env` 加入 `.gitignore`；日志里 MUST NOT 打印配置对象整体（脱敏写法见[日志](logging.md)）。

```text
# ---- .env.example
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://user:password@localhost:5432/shop
API_KEY=supersecret          # 非开发环境必须替换
LOG_LEVEL=debug

# ---- .gitignore（片段）
.env
```

## 检查项

配置改动覆盖三类启动失败（缺必填项、非法枚举值、非开发环境示例密钥）与 `.env` 缺失时 `-if-exists` 的行为；证据选择见[验证指南](verification.md)。
