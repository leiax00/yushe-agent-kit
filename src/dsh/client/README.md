# 浏览器半（`src/dsh/client/`）

语枢套件插件在 DSH Web 页面里的配置界面：插件页的配置卡片、技能 / 预设组件行的配置页、设置面板的「语枢套件」节。
一个和 we-portal 同构的前端工程，最终编成宿主要的那**一个** `client.js`。

```
main.tsx              加载器入口：向 window.__ModuleLoader__ 注册懒工厂，在工厂里注入 React
plugin.tsx            装配：各座位（slots）注册、宿主数据源接入
app/                  入口与外壳：constants、三个面板
features/             按业务分：config（自动保存、页面外壳）、presets（模型路由）、skills（技能开关）
shared/components/    通用组件：Tip、Select、Switch、SegmentedTabs、FilterBar、Text
shared/hooks/         useRemoteStore、useForm、useTouchUI
shared/i18n/          词典：zh 是事实来源，en 逐键对齐（类型强制）
shared/lib/           运行时绑定、定位计算、工具函数
styles/               Tailwind 入口、设计令牌、组件级样式
```

## 三条硬约束（和普通前端工程不一样的地方）

1. **React 不能 import。** 宿主只给一份 React，经工厂的 `require` 注入；ESM 的顶层 import 会赶在工厂调用前执行。
   各模块写 `import { React } from '@shared/lib/runtime'`，JSX 用经典转换（`React.createElement`）。
2. **不能有全局样式。** 不引 preflight，工具类不进 `@layer`（宿主样式都是未分层的）；带状态的规则只作用于 `.yak-ui`。
   样式表随配置页挂载为一个 `<style>`，卸载即移除。
   但 Tailwind 的工具类默认建立在 preflight 的盒模型 reset 之上，所以样式入口里有一份**限定在 `.yak-ui` 内**的 reset（盒模型 / 边框 / 内外边距）；不补它，`border-dashed` 这类只改样式的类会让其余边回落到浏览器默认的 3px。
3. **portal 到 body 的浮层层级必须高于 1101。** 宿主的面板 / 弹窗自己就在 1000 ~ 1101 层；层级只用 `@shared/lib/layers` 里的常量。
4. **颜色只用宿主 token。** `styles/tokens.css` 把 we-portal 的语义名（ink / line / surface / blue / tip…）映射到
   `--dsw-alias-*`，所以明暗主题跟着宿主走，we-portal 的组件代码可以近乎原样搬过来。

## 命令

```bash
npm run build:client   # 编译 → src/dsh/client/client.js（产物入库）
npm run dev:client     # 监听重编
npm run check:client   # 类型检查（strict）
```

改了任何 `.tsx` / 样式都要重新 `build:client` 并提交产物；不要手改 `client.js`。
浏览器半刷新页面即生效，不用重启宿主。
