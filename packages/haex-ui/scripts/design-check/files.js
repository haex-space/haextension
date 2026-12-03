import { execFileSync } from 'node:child_process'

import { ConfigError } from './config.js'

const EXTENSIONS = /\.(?:vue|ts|css|html)$/

/** `*` stays inside a path segment, `**` crosses segments, `?` is one character. */
/** @param {string} glob */
export function globToRegExp(glob) {
  let out = ''
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i]
    if (c === '*') {
      if (glob[i + 1] === '*') {
        i++
        if (glob[i + 1] === '/') {
          i++
          out += '(?:.*/)?'
        } else out += '.*'
      } else out += '[^/]*'
    } else if (c === '?') out += '[^/]'
    else out += c.replace(/[.+^${}()|[\]\\]/g, '\\$&')
  }
  return new RegExp(`^${out}$`)
}

/** @param {string} path @param {string} glob */
export function matchesGlob(path, glob) {
  return globToRegExp(glob).test(path)
}

/** The tracked source files below `dir` (paths relative to it), narrowed by `include` when given. */
/** @param {string} dir @param {string[]} [include] @returns {string[]} */
export function listFiles(dir, include) {
  let output
  try {
    output = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
      cwd: dir,
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
  } catch {
    throw new ConfigError('not a git checkout: the check reads the files git lists')
  }
  const files = [...new Set(output.split('\0').filter(Boolean))].filter((f) => EXTENSIONS.test(f) && !/(^|\/)node_modules\//.test(f))
  const narrowed = include?.length ? files.filter((f) => include.some((g) => matchesGlob(f, g))) : files
  return narrowed.sort()
}
