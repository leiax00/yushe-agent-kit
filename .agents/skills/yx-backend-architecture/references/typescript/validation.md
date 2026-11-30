# Zod 输入、输出与 OpenAPI

> 受众：TypeScript API 维护者 ｜ 范围：输入输出 schema、校验语义、契约生成 ｜ 最后核实：2026-11-29（Node 26.13.1、Fastify 5.12.8、Zod 4.6.7、`@fastify/type-provider-zod` 1.0.3、`@fastify/swagger` 9.9.5）

改变外部数据形状、转换规则或文档时读本文。HTTP 错误映射归 [Fastify](fastify.md)，环境变量归[配置管理](config.md)，金额代码规则见[编码基线](coding-style.md)，列类型归 [Prisma](prisma.md)。版本只作证据，不作依赖要求。

## 信任边界与输入语义

- MUST 在 HTTP 边界校验 `body`、`params`、`querystring` 等实际使用的外部输入。TypeScript 注解不是校验；handler 使用解析结果而非原始值。不要把 ORM 模型直接当输入或输出 schema，领域不变量仍由 service 保证。
- 未知键是一项契约决定。实测本版 `z.object()` 剥离、`z.strictObject()` 拒绝（`unrecognized_keys`）、`z.looseObject()` 保留。闭合写入契约 SHOULD 使用 `strictObject` 尽早暴露拼写错误；存量接口若允许多余键，不静默收紧。即使剥离也 MUST 显式挑选可写字段，不能批量赋值或由 schema 代替授权。
- PATCH 未传不修改，显式 `null` 只在契约允许时清空，空字符串另行定义。JSON 没有 `undefined`；实测下面的 schema 中 `Object.hasOwn(PatchOrderBody.parse({}), "note")` 为 `false`，传 `note: null` 保留 null。不要在 PATCH 字段上沿用创建请求的默认值，`.partial()` 也不替你决定可写字段或全空对象的语义。
- JSON body 不默默把 `"100"` 转成数字。路径和查询中的标量通常是文本，先定义允许的文本形式再转换；重复键可能是数组，按契约拒绝或显式支持。实测 `z.coerce.number()` 把 `""`、空白、`null` 当 0，也接受科学记数法与十六进制；`z.coerce.boolean()` 把 `"false"`、`"0"` 当 true。布尔文本可用 `z.enum(["true", "false"]).transform(v => v === "true")`；日期用 `z.iso.date()` 或 `z.iso.datetime()` 明确格式与时区策略，不把 `z.coerce.date()` 当 ISO 校验。
- 实测 `.default()` 在输入为 `undefined` 时直接返回输出型默认值；`.prefault()` 提供输入型默认值再解析。区分 `z.input` 和 `z.output`（`z.infer` 同输出型）；尤其不要把有转换的内部类型写成线上请求格式。

## 路由接法与响应投影

在应用根安装 `validatorCompiler` 和 `serializerCompiler`，在领域路由作用域调用 `withTypeProvider<ZodTypeProvider>()` 获得推导。下面独立示例将装配与路由写在一起以便复现；项目放置见[项目结构](structure.md)。

```ts
import Fastify from "fastify";
import { serializerCompiler, validatorCompiler, type ZodTypeProvider } from "@fastify/type-provider-zod";
import { z } from "zod";

export const PatchOrderBody = z.strictObject({
  note: z.string().max(500).nullable().optional(),
});
export const ListOrdersQuery = z.object({
  page: z.string().regex(/^\d+$/).transform(Number).pipe(z.int().min(1)).default(1),
});
const OrderResponse = z.object({
  id: z.string(),
  amountMinor: z.int().nonnegative(),
  createdAt: z.iso.datetime(),
});

const app = Fastify();
app.setValidatorCompiler(validatorCompiler);
app.setSerializerCompiler(serializerCompiler);
app.withTypeProvider<ZodTypeProvider>().get("/v1/orders/:id", {
  schema: { params: z.object({ id: z.string().min(1) }), response: { 200: OrderResponse } },
}, async ({ params }) => ({
  id: params.id,
  amountMinor: 100,
  createdAt: new Date(0).toISOString(),
}));
```

- MUST 显式投影公开响应，按实际状态码声明 schema。实测对象响应剥离未声明字段，类型不符报 `FST_ERR_RESPONSE_SERIALIZATION`，归服务端 500；不能把这一结果外推到无 schema 或绕过序列化的响应。不要让输出再做隐式强制转换来掩盖业务错误。
- 对外日期用契约指定的 ISO 字符串（纯日期不冒充时间点）。实测 JS `Date` 可被 JSON 序列化成字符串，`bigint` 即使用 `z.bigint()` 校验通过也不能直接写 JSON。超出安全整数的值按契约转十进制字符串；若对外采用 decimal 字符串且要求固定小数位，应在投影时按契约格式化，不依赖 `Decimal` 隐式序列化。

## 错误与 OpenAPI

- 手动校验用 `safeParse()`；原生失败时从 `error.issues` 读取 `code`、`path` 等必要字段并映射，`treeifyError` 可保留嵌套路径，`flattenError` 只按顶层字段聚合。框架 compiler 的 `error.validation` 则是适配器错误格式，不等价于 `issues`。不要把整份错误、输入值或第三方消息作为公共契约；HTTP 映射见 [Fastify](fastify.md)。数据库 I/O 不放进初步 schema 校验，放在校验后的 service。
- 用 [Swagger 插件](https://github.com/fastify/fastify-swagger)动态生成文档时，在路由前注册 `@fastify/swagger`，配置 `transform: jsonSchemaTransform`、`transformObject: jsonSchemaTransformObject`（来自适配器），`ready()` 后检查 `app.swagger()`。实测可生成 `$ref` 与输入/输出组件；名称后缀与实际 OpenAPI 版本以所用组合产物为准。
- [Zod JSON Schema 转换](https://zod.dev/json-schema) 不是运行时规则的完整副本：实测 query 转换的文档描述原始数字文本，但不包含转换后 `min(1)`；裸 `z.toJSONSchema(z.date())` 报错，适配器转换同一类型的输出可生成 `date-time`。优先用能描述线路格式的 schema，再检查生成的必填、nullable、重复键、默认值与错误响应；不要承诺 OpenAPI 自动覆盖所有 transform/refine。

## 检查项

- 覆盖额外键、字符串数字、空值、重复 query、PATCH 缺失/null、错误输出与不泄露内部字段；同时对照生成的 OpenAPI 与实际响应。测试边界见[验证指南](verification.md)。
