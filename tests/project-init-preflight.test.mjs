import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import test from 'node:test'

const script = fileURLToPath(new URL('../.agents/skills/yx-project-init/scripts/preflight.mjs', import.meta.url))
function preflight(target, host = 'dsh') {
  const result = spawnSync(process.execPath, [script, target, host], { encoding: 'utf8' })
  return [result.status, JSON.parse(result.stdout)]
}

test('预检不写入；已有团队规则即停止，不依赖是否有代码或 Git', () => {
  const root = mkdtempSync(join(tmpdir(), 'yx-init-check-'))
  assert.equal(preflight(join(root, 'new'))[1].status, 'empty')
  assert.equal(preflight(root)[1].status, 'empty')
  assert.deepEqual(readdirSync(root), [])
  writeFileSync(join(root, 'README.md'), '保留\n')
  assert.equal(preflight(root)[1].status, 'review')
  mkdirSync(join(root, '.agents/rules'), { recursive: true })
  const rule = join(root, '.agents/rules/git-workflow.md')
  writeFileSync(rule, '团队规则\n')
  const [exit, report] = preflight(root)
  assert.equal(exit, 1)
  assert.equal(report.status, 'stop')
  assert.deepEqual(report.conflicts, ['.agents/rules/git-workflow.md'])
  assert.equal(readFileSync(rule, 'utf8'), '团队规则\n')
  assert.equal(readFileSync(join(root, 'README.md'), 'utf8'), '保留\n')
  assert.deepEqual(readdirSync(root).sort(), ['.agents', 'README.md'])
})

test('Claude 目标为目录软链时停下，不向链接目标写入', () => {
  const root = mkdtempSync(join(tmpdir(), 'yx-init-link-'))
  mkdirSync(join(root, '.claude')); mkdirSync(join(root, 'team'))
  symlinkSync('../team', join(root, '.claude/skills'), 'dir')
  const [exit, report] = preflight(root, 'claude')
  assert.equal(exit, 1)
  assert.deepEqual(report.conflicts, ['.claude/skills'])
  assert.deepEqual(readdirSync(join(root, 'team')), [])
})
