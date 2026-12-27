// Loads the built engine the way the page does: one compiled module, one instance per game.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

const OUT = new URL('../../public/engine/', import.meta.url)

export const readTable = () => JSON.parse(gunzipSync(readFileSync(new URL('games.json.gz', OUT))))

let compiled
export async function createEngine() {
  compiled ??= await WebAssembly.compile(gunzipSync(readFileSync(new URL('player.wasm.gz', OUT))))
  const { default: createPlayer } = await import(new URL('player.mjs', OUT))
  const M = await createPlayer({
    print: () => {},
    printErr: () => {},
    instantiateWasm: (imports, done) => {
      WebAssembly.instantiate(compiled, imports).then((instance) => done(instance, compiled))
      return {}
    },
  })
  for (const dir of ['/roms', '/save', '/system']) M.FS.mkdir(dir)

  const call = (name, type = 'number', argTypes = [], args = []) => M.ccall(name, type, argTypes, args)
  const run = (frames) => {
    for (let i = 0; i < frames; i++) call('player_frame', null)
  }
  const bytes = (pointer, length) => Buffer.from(M.HEAPU8.slice(pointer, pointer + length))

  return {
    M,
    call,
    run,
    write(path, data) {
      M.FS.mkdirTree(path.slice(0, path.lastIndexOf('/')))
      M.FS.writeFile(path, data)
    },
    read: (path) => Buffer.from(M.FS.readFile(path)),
    load(name, data) {
      if (data) M.FS.writeFile(`/roms/${name}`, data)
      return call('player_load', 'number', ['string'], [`/roms/${name}`])
    },
    message: () => call('player_message', 'string'),
    press(id) {
      call('player_press', null, ['number', 'number', 'number'], [0, id, 1])
      run(12)
      call('player_press', null, ['number', 'number', 'number'], [0, id, 0])
      run(12)
    },
    picture() {
      const length = call('player_width') * call('player_height') * 4
      return createHash('sha1').update(bytes(call('player_pixels'), length)).digest('hex')
    },
    /** Largest sample of the last frame, to tell sound from silence. */
    peak() {
      const start = call('player_audio') >> 1
      return M.HEAP16.subarray(start, start + call('player_audio_frames') * 2).reduce((max, s) => Math.max(max, Math.abs(s)), 0)
    },
    save() {
      const size = call('player_state_size')
      const pointer = M._malloc(size)
      const ok = call('player_save', 'number', ['number', 'number'], [pointer, size])
      const state = bytes(pointer, size)
      M._free(pointer)
      return ok ? state : null
    },
    restore(state) {
      const pointer = M._malloc(state.length)
      M.HEAPU8.set(state, pointer)
      const ok = call('player_restore', 'number', ['number', 'number'], [pointer, state.length])
      M._free(pointer)
      return ok
    },
  }
}
