import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, it } from 'node:test'

const CLI = new URL('../scripts/check-design.js', import.meta.url).pathname

/** A scratch git checkout with the given files (and an optional config object or raw text). */
function repo(files: Record<string, string>, config?: unknown, git = true): string {
  const dir = mkdtempSync(join(tmpdir(), 'design-check-'))
  if (git) spawnSync('git', ['init', '-q'], { cwd: dir })
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true })
    writeFileSync(join(dir, name), text)
  }
  if (config !== undefined) {
    writeFileSync(join(dir, 'design-check.config.json'), typeof config === 'string' ? config : JSON.stringify(config))
  }
  if (git) spawnSync('git', ['add', '-A'], { cwd: dir })
  return dir
}

function run(dir: string, args: string[] = []) {
  const r = spawnSync('node', [CLI, ...args], { cwd: dir, encoding: 'utf8' })
  return { code: r.status, out: r.stdout, err: r.stderr }
}

const THEME = { 'theme.css': ':root { --primary: oklch(0.6 0.1 237); }\n' }
const BAD = { 'a.vue': '<div class="bg-blue-500">x</div>\n' }
const base = { themeFile: 'theme.css' }

describe('design check CLI: usage and configuration errors (exit 2)', () => {
  it('no config file', () => assert.equal(run(repo({ ...THEME })).code, 2))
  it('invalid JSON', () => assert.equal(run(repo({ ...THEME }, '{ nope')).code, 2))
  it('themeFile of the wrong type or missing', () => {
    assert.equal(run(repo({ ...THEME }, { themeFile: 3 })).code, 2)
    assert.equal(run(repo({ ...THEME }, {})).code, 2)
  })
  it('absolute themeFile', () => assert.equal(run(repo({ ...THEME }, { themeFile: '/etc/theme.css' })).code, 2))
  it('wrong types of migration, include, exceptions', () => {
    assert.equal(run(repo({ ...THEME }, { ...base, migration: 'yes' })).code, 2)
    assert.equal(run(repo({ ...THEME }, { ...base, include: 'a' })).code, 2)
    assert.equal(run(repo({ ...THEME }, { ...base, exceptions: {} })).code, 2)
    assert.equal(run(repo({ ...THEME }, { ...base, exceptions: ['a'] })).code, 2)
  })
  it('not a git checkout', () => assert.equal(run(repo({ ...THEME }, base, false)).code, 2))
})

describe('design check CLI: findings and exceptions', () => {
  it('exit 0 and a summary line without findings', () => {
    const r = run(repo({ ...THEME, 'ok.vue': '<div class="bg-primary"/>\n' }, base))
    assert.equal(r.code, 0)
    assert.match(r.out, /0 findings/)
  })

  it('exit 1 and one line per finding: file:line  rule  match  message', () => {
    const r = run(repo({ ...THEME, ...BAD }, base))
    assert.equal(r.code, 1)
    assert.match(r.out, /^a\.vue:1 {2}palette-class {2}bg-blue-500 {2}\S/m)
  })

  it('skips the theme file', () => {
    assert.equal(run(repo({ ...THEME }, base)).code, 0)
  })

  it('a valid exception silences its findings', () => {
    const r = run(repo({ ...THEME, ...BAD }, { ...base, exceptions: [{ path: 'a.vue', reason: 'a game palette' }] }))
    assert.equal(r.code, 0)
    assert.match(r.out, /1 exception/)
  })

  it('an exception can be limited to some rules', () => {
    const files = { ...THEME, 'a.vue': '<div class="bg-blue-500" style="color:#fff"/>\n' }
    const r = run(repo(files, { ...base, exceptions: [{ path: 'a.vue', rules: ['palette-class'], reason: 'x' }] }))
    assert.equal(r.code, 1)
    assert.match(r.out, /colour-literal/)
    assert.doesNotMatch(r.out, /palette-class/)
  })

  it('an exception glob covers a directory', () => {
    const files = { ...THEME, 'games/t/a.vue': '<div class="bg-blue-500"/>\n' }
    assert.equal(run(repo(files, { ...base, exceptions: [{ path: 'games/**', reason: 'games' }] })).code, 0)
  })

  for (const [name, exception] of [
    ['no reason', { path: 'a.vue' }],
    ['an empty reason', { path: 'a.vue', reason: '  ' }],
    ['an empty path', { path: '', reason: 'x' }],
    ['an unknown rule', { path: 'a.vue', rules: ['nope'], reason: 'x' }],
    ['a path that matches no file', { path: 'missing/**', reason: 'x' }],
  ] as const) {
    it(`an exception with ${name} is a finding (exit 1)`, () => {
      const r = run(repo({ ...THEME, ...BAD }, { ...base, exceptions: [exception] }))
      assert.equal(r.code, 1)
      assert.match(r.out, / {2}exception {2}/)
    })
  }

  it('an exception that silences nothing is a finding', () => {
    const files = { ...THEME, 'a.vue': '<div class="bg-primary"/>\n' }
    const r = run(repo(files, { ...base, exceptions: [{ path: 'a.vue', reason: 'x' }] }))
    assert.equal(r.code, 1)
    assert.match(r.out, /silences nothing/)
  })

  it('migration mode reports the old names; include narrows the scan', () => {
    const files = { ...THEME, 'src/a.vue': '<div class="bg-accent"/>\n', 'other/b.vue': '<div class="bg-accent"/>\n' }
    const r = run(repo(files, { ...base, migration: true, include: ['src/**'] }))
    assert.equal(r.code, 1)
    assert.match(r.out, /src\/a\.vue:1/)
    assert.doesNotMatch(r.out, /other\/b\.vue/)
  })

  it('only reads .vue, .ts, .css and .html files', () => {
    const files = { ...THEME, 'notes.md': 'bg-blue-500 #fff\n', 'x.json': '{"c":"#fff"}\n' }
    assert.equal(run(repo(files, base)).code, 0)
  })

  it('an app declares its own values and tokens in its theme file', () => {
    const files = {
      'app.css': ':root { --primary: oklch(0.5 0.2 30); --brand-map: oklch(0.7 0.1 80); }\n.dark { --primary: oklch(0.7 0.2 30); }\n@theme inline { --color-brand-map: var(--brand-map); }\n',
      'a.vue': '<div class="bg-primary text-brand-map"/>\n',
    }
    assert.equal(run(repo(files, { themeFile: 'app.css' })).code, 0)
  })

  it('never reads node_modules, even when it is tracked', () => {
    const files = { ...THEME, 'node_modules/pkg/a.vue': '<div class="bg-blue-500"/>\n' }
    assert.equal(run(repo(files, base)).code, 0)
  })
})
