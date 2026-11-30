# 日志

本文件是日志的权威定义：pino 基线、Fastify 请求日志、请求 ID、脱敏、错误日志与请求上下文。不覆盖：日志代码的归属目录见[项目结构](structure.md)，日志级别的来源见[配置管理](config.md)，钩子语义与错误处理器的状态码映射见 [Fastify](fastify.md)，测试里的日志噪音见[验证指南](verification.md)，进程级未处理异常见 [Node.js 运行时](nodejs.md)。跨语言的“日志不输出敏感对象”原则见[通用原则](../common/common.md)，本文只引用不重复。实测环境：Node 26.13.1、pino 10.4.0、pino-pretty 13.2.0、Fastify 5.12.8、ESLint 10.16.0；pino、Fastify 大版本或 Node 升级后复测下文标注的行为。

## 基线

- 日志是事件流：应用 MUST 只写 stdout，MUST NOT 自己写文件或轮转，由平台收集与路由（[12-Factor 日志](https://12factor.net/logs)）。团队约定：应用用 pino（Fastify 内置的日志器）输出 JSON；领域模块不配置日志，只接收 `logger` 实例或模块子 logger（`logger.child({ module: "orders" })`），MUST NOT 在模块顶层调用 `pino()`；配置只发生在 `createLogger()` 一处，级别由配置给（`level: config.logLevel`）。
- 应用默认使用 pino 的 stdout 目标（[destination](https://github.com/pinojs/pino/blob/main/docs/api.md#destination)）。使用异步 destination 或 transport 时，MUST NOT 假定 `process.exit()`、强制终止或运行时冻结前已刷完；按实际目标验证停机日志，必要时为冻结型运行时选同步 destination（[异步日志](https://github.com/pinojs/pino/blob/main/docs/asynchronous.md)）。
- 开发环境才用 `pino-pretty`（装为 devDependency，Fastify [Logging](https://fastify.dev/docs/latest/Reference/Logging/) 的建议），生产 MUST NOT 用 pretty。团队约定按 `nodeEnv === "development"` 切换而不按 `isatty`，理由是容器的 stdout 不是 tty 但仍要 JSON，本地直接跑编译产物时是 tty 却想要可读输出。实测 Node 26.13.1：`transport: { target: "pino-pretty" }` 在 `tsx watch` 与 `tsc` 编译出的 ESM `dist/` 下都能跑，从其他目录启动也行；transport 在 worker 线程里执行、选项必须可结构化克隆（[Transports](https://github.com/pinojs/pino/blob/main/docs/transports.md)），且 `logger.flush()` 不保证 pretty 已写出（[Flush limitations](https://github.com/pinojs/pino/blob/main/docs/asynchronous.md#flush-limitations-with-pino-pretty)），只用于开发。

```ts
// ---- src/logger.ts
import { AsyncLocalStorage } from "node:async_hooks";
import pino, { type Logger, type LoggerOptions } from "pino";
import type { Config } from "./config.ts";

export type RequestScope = { reqId: string };
export const requestScope = new AsyncLocalStorage<RequestScope>();

export function createLogger(config: Config, pretty = false): Logger {
  const options: LoggerOptions = {
    level: config.logLevel,
    mixin(_obj, _level, logger) {
      // 自动带上当前请求的 reqId；Fastify 的 request.log 已绑定 reqId，不重复加。
      // 必须返回新对象：pino 会把日志对象合并进 mixin 的返回值
      const scope = requestScope.getStore();
      return scope && !("reqId" in logger.bindings())
        ? { reqId: scope.reqId }
        : {};
    },
    redact: {
      paths: ["req.headers.authorization", "apiKey", "*.password", "*.token"],
    },
  };
  if (pretty) options.transport = { target: "pino-pretty" };
  return pino(options);
}
```

## Fastify 请求日志

- 团队约定：把根 logger 交给 `Fastify({ loggerInstance: logger })`，请求日志与业务日志走同一实例、同一套脱敏。实测 Fastify 5.12.8 传 `logger: <实例>` 直接抛 `FST_ERR_LOG_INVALID_LOGGER_CONFIG: logger options only accepts a configuration object`（`logger` 只收配置对象，[loggerInstance](https://fastify.dev/docs/latest/Reference/Server/#loggerinstance)）；TS 侧参数要标成 `FastifyBaseLogger`，标成 pino 的 `Logger` 时返回类型与默认 `FastifyInstance` 不兼容（实测）。
- 默认请求日志（实测）：`incoming request` 带 `reqId` 与 `req: { method, url, host, remoteAddress, remotePort }`，`request completed` 带 `reqId`、`res: { statusCode }`、`responseTime`（毫秒）；默认 `req` 序列化器不输出 headers，授权头不会进默认日志（[Logging](https://fastify.dev/docs/latest/Reference/Logging/)）。关掉健康检查等路径的访问日志用 `logController: new LogController({ disableRequestLogging: (req) => req.url === "/healthz" })`；顶层 `disableRequestLogging` 已弃用、Fastify 6 移除（实测启动即打 `FSTDEP023` 警告），且它是全局开关不分路径（[disableRequestLogging](https://fastify.dev/docs/latest/Reference/Server/#disablerequestlogging)、[logController](https://fastify.dev/docs/latest/Reference/Server/#factory-log-controller)）。
- 请求 ID：`genReqId` 透传 `x-request-id`（没有则生成 UUID），并在 `onRequest` 回写响应头。Fastify 自带的 `requestIdHeader: "x-request-id"` 等价但不对值做校验（文档警告调用方可设任意 `reqId`），团队约定用 `genReqId` 先校验格式与长度再用（[genReqId](https://fastify.dev/docs/latest/Reference/Server/#genreqid)、[requestIdHeader](https://fastify.dev/docs/latest/Reference/Server/#requestidheader)）。调用受控下游服务时按约定显式透传 `request.id`；不向任意第三方转发内部关联标识。跨进程（worker、队列）也显式传递。钩子写成回调式：实测 Fastify 5.12.8 两参数的同步 `onRequest` 不返回 Promise 时请求一直挂起，钩子语义见 [Fastify](fastify.md)。

```ts
// ---- src/app.ts（片段）
const app = Fastify({
  loggerInstance: logger,
  genReqId: (req) => {
    const header = req.headers["x-request-id"]; // 客户端可传任意值，先校验再用
    return typeof header === "string" && /^[\w-]{1,64}$/.test(header)
      ? header
      : randomUUID();
  },
  logController: new LogController({
    disableRequestLogging: (req) => req.url === "/healthz",
  }),
});
app.addHook("onRequest", (request, reply, done) => {
  reply.header("x-request-id", request.id);
  requestScope.run({ reqId: request.id }, done);
});
```

## 脱敏与错误

- 脱敏 MUST 用 `redact.paths`，路径是从日志对象根起的精确路径（`a.b.c`、`a["b-c"].d`、`*` 单层通配、`a[*].b` 数组，大小写敏感，[Path Syntax](https://github.com/pinojs/pino/blob/main/docs/redaction.md#path-syntax)）。实测 pino 10.4.0：`*.password` 只匹配一层（`body.password` 脱敏，`body.nested.password` 原样输出），数组要写 `body.users[*].password`，`**` 不支持（不报错也不生效），不存在的路径静默（拼错等于没配，MUST 有测试覆盖）；`paths` 只收字符串、`censor` 是全局的（对象形式报 `Paths must be (non-empty) strings`），`remove: true` 整键删除。`req.headers.authorization` 这条路径只在日志对象里真有 `req.headers` 时生效。MUST NOT 把请求体、请求头整体打进日志，只记挑选过的字段（[OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html#data-to-exclude)）；路径 MUST NOT 来自用户输入。
- 错误 MUST 放在 `err` 键或作为第一个参数：实测 pino 10.4.0 默认 `serializers` 只有 `err`（`errorKey` 默认 `"err"`，[serializers](https://github.com/pinojs/pino/blob/main/docs/api.md#opt-serializers)），放在 `error` 键里的 Error 只剩自有可枚举属性，`message` 与 `stack` 全丢；`err` 输出 `type`、`message`、`stack`，`cause` 被折进 `message`（`outer: root cause`）与 `stack`（`caused by: …`），其余可枚举属性（如 `code`）原样带出。默认错误处理器会记 `err`；自定义 `setErrorHandler` 后由它负责记录未知错误（实测 5.12.8 自定义后不再有 Fastify 的错误行），状态码映射见 [Fastify](fastify.md)。

## 请求上下文

- 团队约定：请求 ID 存 `AsyncLocalStorage`，根 logger 的 `mixin()` 把它并进每条日志，service 层即使只拿到模块子 logger 也自动带 `reqId`；MUST NOT 用全局可变变量传请求上下文。`mixin()` MUST 返回新对象：pino 的默认合并策略是 `Object.assign(mixinObject, logObject)`，会改写返回值（[mixin](https://github.com/pinojs/pino/blob/main/docs/api.md#opt-mixin) 明说；实测把 ALS store 直接返回时，上一条日志的字段会漏进下一条）；已绑定 `reqId` 的 `request.log` 不再重复加（`logger.bindings()`），否则同一行出现两个 `reqId` 键（实测）。
- 优先用 `AsyncLocalStorage.run()` 包住钩子的 continuation `done`（[Node 文档](https://nodejs.org/api/async_context.html#asynclocalstoragerunstore-callback-args)）。实测 Node 26.13.1 / Fastify 5.12.8：20 个并行 `inject()` 请求跨异步等待后仍各自读到自己的 ID，请求链外无 store。后台作业的关联信息显式传入，不依赖请求作用域。
- `console.log` MUST NOT 进生产路径：团队约定 ESLint `no-console` 只放行 `warn` / `error`（实测 10.16.0 `console.log` 报错、另两个通过，[no-console](https://eslint.org/docs/latest/rules/no-console)），启动期还没有 logger 时的报错用它。关键路径 MUST 记录耗时：请求耗时已在 `responseTime` 里，慢请求在 `onResponse` 里按 `reply.elapsedTime` 超阈值记 warn（实测 5.12.8 两值一致），业务步骤的耗时由 service 自己记。

## 检查项

日志改动在生产形态（无 transport）下运行，确认每行是合法 JSON、配置为静默的健康检查无访问日志、`reqId` 贯穿请求日志与业务日志、敏感字段被脱敏、错误行带 `err.stack`；证据选择见[验证指南](verification.md)。
