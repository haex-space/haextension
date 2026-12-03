/** @typedef {import('./rules.js').Finding} Finding */

/** One line per finding, sorted by file and line: `<file>:<line>  <rule>  <match>  <message>`. */
/** @param {Finding[]} findings */
export function formatFindings(findings) {
  return [...findings]
    .sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line))
    .map((f) => `${f.file}:${f.line}  ${f.rule}  ${f.match}  ${f.message}`)
}

/** @param {number} scanned @param {number} exceptionsUsed @param {number} findings */
export function summary(scanned, exceptionsUsed, findings) {
  const plural = (/** @type {number} */ n, /** @type {string} */ word) => `${n} ${word}${n === 1 ? '' : 's'}`
  return `check:design: ${plural(scanned, 'file')} scanned, ${plural(exceptionsUsed, 'exception')} used, ${plural(findings, 'finding')}`
}

/** 0 without findings, 1 with findings. */
/** @param {Finding[]} findings @returns {0 | 1} */
export function exitCode(findings) {
  return findings.length === 0 ? 0 : 1
}
