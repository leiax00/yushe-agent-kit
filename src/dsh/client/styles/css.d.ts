/** 构建期由 esbuild 的 text loader 内联成字符串（见 scripts/build-client.mjs）。 */
declare module '*.css' {
  const text: string
  export default text
}
