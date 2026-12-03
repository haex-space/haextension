import { readFileSync } from 'node:fs'
import { isAbsolute } from 'node:path'

/**
 * An exception as written; the fields are checked later so that a mistake is a finding, not a crash.
 * @typedef {{ path?: unknown, rules?: unknown, reason?: unknown }} RawException
 * @typedef {{ themeFile: string, migration: boolean, include?: string[], exceptions: RawException[] }} CheckConfig
 */

/** A usage or configuration error: exit code 2. */
export class ConfigError extends Error {}

/**
 * @param {string} text
 * @returns {CheckConfig}
 */
export function parseConfig(text) {
  /** @type {unknown} */
  let data
  try {
    data = JSON.parse(text)
  } catch (error) {
    throw new ConfigError(`config is not valid JSON: ${/** @type {Error} */ (error).message}`)
  }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) throw new ConfigError('config must be a JSON object')
  const c = /** @type {Record<string, unknown>} */ (data)

  if (typeof c.themeFile !== 'string' || !c.themeFile) throw new ConfigError('"themeFile" must be a non-empty string')
  if (isAbsolute(c.themeFile) || c.themeFile.split(/[\\/]/).includes('..')) {
    throw new ConfigError('"themeFile" must be a relative path inside the checkout')
  }
  if (c.migration !== undefined && typeof c.migration !== 'boolean') throw new ConfigError('"migration" must be a boolean')
  if (c.include !== undefined && !(Array.isArray(c.include) && c.include.every((g) => typeof g === 'string'))) {
    throw new ConfigError('"include" must be a list of glob strings')
  }
  if (c.exceptions !== undefined) {
    if (!Array.isArray(c.exceptions) || c.exceptions.some((e) => e === null || typeof e !== 'object' || Array.isArray(e))) {
      throw new ConfigError('"exceptions" must be a list of objects')
    }
  }
  return {
    themeFile: c.themeFile,
    migration: c.migration === true,
    include: /** @type {string[] | undefined} */ (c.include),
    exceptions: /** @type {RawException[]} */ (c.exceptions ?? []),
  }
}

/** @param {string} path */
export function readConfig(path) {
  let text
  try {
    text = readFileSync(path, 'utf8')
  } catch {
    throw new ConfigError(`cannot read config ${path}`)
  }
  return parseConfig(text)
}
