# Fastify 路由与应用生命周期

> 受众：Node.js 服务维护者 ｜ 范围：plugin、hooks、HTTP 错误映射与资源清理 ｜ 最后核实：2026-11-29（Node 26.13.1、Fastify 5.12.8、`@fastify/type-provider-zod` 1.0.3）

新增路由或调整装配时读本文。外部契约归 `yx-api-design`；目录和依赖方向见[项目结构](structure.md)，schema 见 [Zod 校验](validation.md)，信号和停机顺序见 [Node.js 运行时](nodejs.md)。实测版本只作证据，升级后重跑对应案例。

## 装配与作用域

- 按[项目结构](structure.md)分离 `buildApp(config, logger, deps)` 与 `listen()`。应用根统一装配 logger、schema compiler 与错误处理器，然后注册领域插件；依赖通过参数或闭包注入。
- 用 `register(plugin, { prefix: "/v1" })` 划定作用域；领域插件只声明 `/orders/:id`。父作用域的 decorator、hook 对子作用域可见，子作用域的变更不回流到父或兄弟。只有明确要共享基础设施才用 `fastify-plugin` 跳出封装；需要前缀时保留普通注册层（[Plugins](https://fastify.dev/docs/latest/Reference/Plugins/)、[Encapsulation](https://fastify.dev/docs/latest/Reference/Encapsulation/)）。
- 注册完成前不要从外部读取插件提供的 decorator。`ready()` 等待插件就绪；`listen()` 和 `inject()` 会触发启动。团队约定在启动前完成装配，不依赖“晚注册”特例：实测 `ready()` 后 `register()`/加路由报 `AVV_ERR_ROOT_PLG_BOOTED`，`decorate()` 在 `ready()` 后仍可能成功，但 `listen()` 后报 `FST_ERR_DEC_AFTER_START`。
- 应用持有的资源在 `onClose` 释放，如 `app.addHook("onClose", async () => { await deps.prisma.$disconnect(); })`。共享且不归此应用所有的资源由其所有者释放。连接池见 [Prisma](prisma.md)；测试关闭实例见[验证指南](verification.md)。

## 请求生命周期与授权

- 按 [Hooks](https://fastify.dev/docs/latest/Reference/Hooks/) 选择时机：`onRequest` 尚无解析后的 body，适合请求 ID、有意在解析前完成的认证等；`preValidation` 在解析后、校验前；`preHandler` 在校验后、handler 前；`onResponse` 已发出响应，适合耗时观测，不改响应。
- hook MUST 二选一：`async`/返回 Promise，或回调 `done(err?)`；不能混用，也不能遗漏完成通知。提前拒绝时发响应即结束，异步钩子 `return reply.code(401).send(...)`，不要再让流程继续。请求日志接法见[日志](logging.md)。
- 认证与资源授权不是一回事：认证结果来自可信凭据；操作哪个租户、哪些资源 MUST 使用认证后的身份约束查询或写入，不能用 body/query 覆盖。`preHandler` 可持有认证结果或执行入口授权，service 仍须保护其业务不变量。健康检查可放在认证作用域外，不暴露内部状态。
- 写接口需要幂等性时，按契约定义键作用域与重放语义；MUST 用数据库唯一约束及事务防止并发重复落单，不能只在 hook 里先查后写。事务实现见 [Prisma](prisma.md)，验证见[验证指南](verification.md)。本篇 HTTP 夹具不证明真实签名、跨租户隔离或数据库幂等。

## 错误响应

- 团队约定：成功响应默认不额外套壳；错误统一在根 `setErrorHandler` 按公共契约映射，路由不逐个写 `try/catch`。未知错误 MUST 记录内部 `err`（见[日志](logging.md)），只对外返回稳定错误码与请求 ID；不返回 `error.message`、`cause`、堆栈或原始字段值。实测本组合默认处理器和自定义处理器自身抛错的回退响应都能回显异常消息，故映射代码也要测试。
- 已识别的输入校验失败为 400，领域不存在为 404、状态冲突为 409（以项目契约为准）。框架错误只按已识别的代码映射，例如非法 JSON 400、体积超限 413、不支持的媒体类型 415；不要把任意异常的 `statusCode`、`code` 和消息直接透传。实测 `text/plain` 有解析器，传给对象 schema 可得到 400；`application/xml` 未配置解析器才是 415，不是“非 JSON 都是 415”。
- 无匹配路由走 `setNotFoundHandler`，不是领域 404 的错误处理分支；实测给已有路径发送未注册方法也得到 404，不能假定框架自动给 405。若契约要求只接受特定媒体类型或要求 405，显式实现和验证。

```ts
import Fastify from "fastify";
import { hasZodFastifySchemaValidationErrors } from "@fastify/type-provider-zod";

class OrderNotFoundError extends Error {}
const app = Fastify({ logger: true });
// 其余装配省略：注入依赖、安装 schema compiler，注册领域路由。
app.setErrorHandler((error, request, reply) => {
  const requestId = request.id;
  if (hasZodFastifySchemaValidationErrors(error)) {
    const issues = error.validation.map(({ keyword, instancePath }) => ({
      code: keyword,
      path: instancePath,
    }));
    return reply.code(400).send({ code: "INVALID_INPUT", requestId, issues });
  }
  if (error instanceof OrderNotFoundError) {
    return reply.code(404).send({ code: "ORDER_NOT_FOUND", requestId });
  }
  const code = error instanceof Error && "code" in error ? error.code : undefined;
  switch (code) {
    case "FST_ERR_CTP_INVALID_JSON_BODY":
      return reply.code(400).send({ code: "INVALID_JSON", requestId });
    case "FST_ERR_CTP_BODY_TOO_LARGE":
      return reply.code(413).send({ code: "BODY_TOO_LARGE", requestId });
    case "FST_ERR_CTP_INVALID_MEDIA_TYPE":
      return reply.code(415).send({ code: "UNSUPPORTED_MEDIA", requestId });
  }
  request.log.error({ err: error }, "request failed");
  return reply.code(500).send({ code: "INTERNAL_ERROR", requestId });
});
app.setNotFoundHandler((request, reply) =>
  reply.code(404).send({ code: "ROUTE_NOT_FOUND", requestId: request.id }),
);
```

示例的 `keyword`/`instancePath` 是适配器字段，不是原生 `ZodError.issues`。若对外承诺字段错误码稳定，MUST 显式映射成自己的契约码而非固化库字段；使用手动 `safeParse()` 或其他 compiler 时也需接入对应分支，见 [Zod 校验](validation.md)。

## 检查项

- 用 `inject()` 覆盖插件前缀、作用域内外、错误分支和 500 不泄露；明确 `bodyLimit` 及各类超时的配置与责任，在目标运行方式复测，不从本工作台默认值外推。
- `helmet` 与限流可按暴露范围选用；本地注入验证了响应头、限流 429 与自定义 404，不等于验证实际反代、`trustProxy`、多实例共享计数。真实端口和停机测试看 [Node.js 运行时](nodejs.md)。
