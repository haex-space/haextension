import { readFileSync } from 'node:fs'
import { isAbsolute } from 'node:path'

/** An exception as written; the fields are checked later so that a mistake is a finding, not a crash. */
export interface RawException {
  path?: unknown
  rules?: unknown
  reason?: unknown
}

export interface CheckConfig {
  themeFile: string
  migration: boolean
  include?: string[]
  exceptions: RawException[]
}

/** A usage or configuration error: exit code 2. */
export class ConfigError extends Error {}

export function parseConfig(text: string): CheckConfig {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch (error) {
    throw new ConfigError(`config is not valid JSON: ${(error as Error).message}`)
  }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) throw new ConfigError('config must be a JSON object')
  const c = data as Record<string, unknown>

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
    include: c.include as string[] | undefined,
    exceptions: (c.exceptions ?? []) as RawException[],
  }
}

export function readConfig(path: string): CheckConfig {
  let text: string
  try {
    text = readFileSync(path, 'utf8')
  } catch {
    throw new ConfigError(`cannot read config ${path}`)
  }
  return parseConfig(text)
}
