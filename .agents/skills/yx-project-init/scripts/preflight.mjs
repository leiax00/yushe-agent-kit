// 只读现场检查。不判断代码是不是官方骨架，也不代替用户确认。
import { lstatSync, readdirSync, realpathSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'

function stat(path) {
  try { return lstatSync(path) } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

function inspect(target, host) {
  const root = resolve(target)
  let parent = dirname(root)
  while (!stat(parent)) parent = dirname(parent)
  const physical = resolve(realpathSync(parent), relative(parent, root))
  const entries = []
  const conflicts = []
  const info = stat(root)
  if (info && (!info.isDirectory() || info.isSymbolicLink())) conflicts.push(root)
  else if (info) {
    entries.push(...readdirSync(root).sort())
    // yak 会刷新同名源副本；即使不知道待安装的具体 kit 版本，也不拿项目文件冒险。
    for (const prefix of host === 'claude' ? ['.agents', '.claude'] : ['.agents']) {
      const container = stat(join(root, prefix))
      if (!container) continue
      if (!container.isDirectory()) { conflicts.push(prefix); continue }
      for (const name of ['rules', 'skills']) {
        const dir = join(root, prefix, name)
        const item = stat(dir)
        if (!item) continue
        if (!item.isDirectory()) conflicts.push(`${prefix}/${name}`)
        else for (const child of readdirSync(dir).sort()) conflicts.push(`${prefix}/${name}/${child}`)
      }
    }
  }
  return { target: root, physical, status: conflicts.length ? 'stop' : entries.length ? 'review' : 'empty', entries, conflicts }
}

const [target, host, ...extra] = process.argv.slice(2)
if (!target || !['dsh', 'claude'].includes(host) || extra.length) {
  console.error('用法：node preflight.mjs <目标目录> <dsh|claude>'); process.exitCode = 2
} else {
  try {
    const result = inspect(target, host)
    console.log(JSON.stringify(result, null, 2))
    if (result.status === 'stop') process.exitCode = 1
  } catch (error) { console.error(error.message); process.exitCode = 1 }
}
