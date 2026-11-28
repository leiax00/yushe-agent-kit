/**
 * 编译浏览器半：两步产物，宿主只认最终的一个文件。
 *
 *   1. Tailwind：扫描 src/dsh/client/ 下的源码，把工具类编成一份 CSS；
 *   2. esbuild：把 main.tsx 连同那份 CSS（按文本内联）打成单文件 client.js。
 *
 * 产物格式是 DSH 客户端模块加载器的专用格式（window.__ModuleLoader__.load）：
 * react / react-dom 不打进包，运行时由加载器经 factory 的 require 注入。
 * 产物入库（src/dsh/client/client.js），不要手改。
 *
 *   npm run build:client   一次编译
 *   npm run dev:client     监听源码改动重编
 */
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build, context } from 'esbuild'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const watch = process.argv.includes('--watch')
const cache = resolve(root, 'node_modules/.cache/yak-client')
const entry = resolve(root, 'src/dsh/client/main.tsx')
const outfile = resolve(root, 'src/dsh/client/client.js')
const cssFile = resolve(cache, 'tailwind.css')

// 1. Tailwind。不压缩：lightningcss 压缩时会把 color-mix(var …) 连同它的 @supports 回退一起弄丢
mkdirSync(cache, { recursive: true })
const tailwind = spawn(process.execPath, [
  resolve(root, 'node_modules/@tailwindcss/cli/dist/index.mjs'),
  '--input', resolve(root, 'src/dsh/client/styles/tailwind.css'),
  '--output', cssFile,
  ...(watch ? ['--watch'] : []),
], { cwd: root, stdio: 'inherit' })
// 一次性编译要等它写完；watch 模式下它先写第一份再常驻，同样等第一份落盘
await new Promise((done, reject) => {
  tailwind.on('exit', code => (code === 0 || watch ? done() : reject(new Error(`tailwind exited with ${code}`))))
  if (watch) setTimeout(done, 1500)
})

// 2. esbuild
const options = {
  entryPoints: [entry],
  outfile,
  bundle: true,
  format: 'iife',
  globalName: 'YusheAgentKitClient',
  platform: 'browser',
  target: 'es2022',
  charset: 'utf8',
  // 经典 JSX（React.createElement）：各模块从运行时绑定取 React，而不是在顶层 import
  jsx: 'transform',
  jsxFactory: 'React.createElement',
  jsxFragment: 'React.Fragment',
  loader: { '.css': 'text' },
  plugins: [{
    // 源码里 import 的是样式入口 tailwind.css；打包时换成上一步编译出来的那份
    name: 'yak-compiled-css',
    setup(builder) {
      builder.onResolve({ filter: /styles[/\\]tailwind\.css$/ }, () => ({ path: cssFile }))
    },
  }],
  alias: {
    '@app': resolve(root, 'src/dsh/client/app'),
    '@features': resolve(root, 'src/dsh/client/features'),
    '@shared': resolve(root, 'src/dsh/client/shared'),
    '@styles': resolve(root, 'src/dsh/client/styles'),
  },
  define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'none',
  banner: { js: '// 由 src/dsh/client/ 编译（npm run build:client），勿直接修改' },
  logLevel: 'warning',
}

if (watch) {
  const ctx = await context(options)
  await ctx.watch()
  console.log('watching src/dsh/client/ -> client.js (Ctrl-C to stop)')
} else {
  await build(options)
  console.log('client.js <- src/dsh/client/ + tailwind.css')
}
