import type { Finding } from './rules.ts'

/** One line per finding, sorted by file and line: `<file>:<line>  <rule>  <match>  <message>`. */
export function formatFindings(findings: Finding[]): string[] {
  return [...findings]
    .sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line))
    .map((f) => `${f.file}:${f.line}  ${f.rule}  ${f.match}  ${f.message}`)
}

export function summary(scanned: number, exceptionsUsed: number, findings: number): string {
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
  return `check:design: ${plural(scanned, 'file')} scanned, ${plural(exceptionsUsed, 'exception')} used, ${plural(findings, 'finding')}`
}

/** 0 without findings, 1 with findings. */
export function exitCode(findings: Finding[]): 0 | 1 {
  return findings.length === 0 ? 0 : 1
}
