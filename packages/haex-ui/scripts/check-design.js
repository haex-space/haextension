// check:design (spec 107, contracts/check-design.md): finds what would miss a runtime colour change.
// Paths in the config are relative to the directory of the config file; the files come from git.
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

import { ConfigError, readConfig } from './design-check/config.js'
import { listFiles, matchesGlob } from './design-check/files.js'
import { exitCode, formatFindings, summary } from './design-check/report.js'
import { scanText, SILENCEABLE_RULES, COLOUR_RULES } from './design-check/rules.js'

/** @typedef {import('./design-check/rules.js').Finding} Finding */

/** @returns {number} */
function main() {
  const { values } = parseArgs({ options: { config: { type: 'string' } } })
  const configPath = resolve(values.config ?? 'design-check.config.json')
  const configName = values.config ?? 'design-check.config.json'
  const root = dirname(configPath)

  const config = readConfig(configPath)
  const files = listFiles(root, config.include)
  const theme = config.themeFile.replace(/^\.\//, '')

  /** @type {Finding[]} */
  const findings = []
  const exceptionFinding = (/** @type {string} */ match, /** @type {string} */ message) =>
    findings.push({ rule: 'exception', file: configName, line: 0, match, message })

  // Validate the exceptions first: a mistake in one is a finding, and the broken ones silence nothing.
  const exceptions = config.exceptions.flatMap((e, index) => {
    const label = typeof e.path === 'string' && e.path ? e.path : `exceptions[${index}]`
    if (typeof e.path !== 'string' || !e.path.trim()) return exceptionFinding(label, 'An exception needs a path.'), []
    if (typeof e.reason !== 'string' || !e.reason.trim()) return exceptionFinding(label, 'An exception needs a reason.'), []
    /** @type {readonly string[]} */
    let rules = COLOUR_RULES
    if (e.rules !== undefined) {
      if (!Array.isArray(e.rules) || e.rules.length === 0 || e.rules.some((r) => typeof r !== 'string' || !SILENCEABLE_RULES.includes(r))) {
        return exceptionFinding(label, `Unknown rule: use ${SILENCEABLE_RULES.join(', ')}.`), []
      }
      rules = /** @type {string[]} */ (e.rules)
    }
    if (!files.some((f) => matchesGlob(f, /** @type {string} */ (e.path)))) {
      return exceptionFinding(label, 'The path matches no scanned file: fix or remove the exception.'), []
    }
    return [{ path: e.path, rules, used: false }]
  })

  let scanned = 0
  for (const file of files) {
    if (file === theme) continue
    let text
    try {
      text = readFileSync(join(root, file), 'utf8')
    } catch {
      continue // listed by git but gone from the working tree
    }
    scanned++
    for (const finding of scanText(file, text, { migration: config.migration })) {
      const silencer = exceptions.find((e) => matchesGlob(file, e.path) && e.rules.includes(finding.rule))
      if (silencer) silencer.used = true
      else findings.push(finding)
    }
  }
  for (const e of exceptions) {
    if (!e.used) exceptionFinding(e.path, 'The exception silences nothing: remove it.')
  }

  const lines = formatFindings(findings)
  if (lines.length) console.log(lines.join('\n'))
  console.log(summary(scanned, exceptions.filter((e) => e.used).length, findings.length))
  return exitCode(findings)
}

try {
  process.exitCode = main()
} catch (error) {
  if (!(error instanceof ConfigError)) throw error
  console.error(`check:design: ${error.message}`)
  process.exitCode = 2
}
