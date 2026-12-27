// The engine as built by engine/build.sh. The part with a game runs only when
// HAEX_ARCADE_GRIDLEE names a gridlee.zip; no ROM is part of this repository.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { createEngine, readTable } from './harness.mjs'

const rom = process.env.HAEX_ARCADE_GRIDLEE
const withRom = { skip: rom ? false : 'HAEX_ARCADE_GRIDLEE is not set' }

test('the table of games comes from the core', () => {
  const games = readTable()
  const byName = new Map(games.map((game) => [game.name, game]))
  assert.ok(games.length > 6000, `${games.length} entries`)
  assert.equal(byName.size, games.length, 'names are unique')
  assert.deepEqual(byName.get('gridlee'), {
    name: 'gridlee',
    title: 'Gridlee',
    year: '1983',
    maker: 'Videa',
    working: true,
    needs: [],
    disks: [],
    samples: ['gridlee'],
  })
  // A system file is no game of its own; every game that needs it marks it.
  assert.equal(byName.has('neogeo'), false)
  assert.deepEqual(byName.get('mslug').needs, [{ name: 'neogeo', system: true }])
  assert.deepEqual(byName.get('piranha').needs, [{ name: 'puckman' }])
  assert.deepEqual(byName.get('dkong').samples, ['dkong'])
  assert.ok(byName.get('galaxian').samples.includes('galaxian'))
  assert.ok(games.some((game) => game.disks.length > 0))
  assert.ok(games.some((game) => !game.working))
})

test('the engine stays below the limit for one file of an extension', () => {
  const packed = readFileSync(new URL('../../public/engine/player.wasm.gz', import.meta.url))
  const size = gunzipSync(packed).length
  assert.ok(size <= 25 * 1024 * 1024, `${size} bytes`)
})

test('an unknown name does not load and says so', async () => {
  const engine = await createEngine()
  assert.equal(engine.load('nosuchgame.zip', Buffer.from('PK')), 0)
  assert.match(engine.message(), /driver not found/i)
})

test('a damaged file of a known game does not load and says so', async () => {
  const engine = await createEngine()
  assert.equal(engine.load('gridlee.zip', Buffer.alloc(200, 7)), 0)
  assert.match(engine.message(), /corrupt|NOT FOUND/i)
})

test('a game runs with picture, sound and named controls', withRom, async () => {
  const engine = await createEngine()
  assert.equal(engine.load('gridlee.zip', readFileSync(rom)), 1, engine.message())
  const fps = engine.call('player_fps')
  assert.ok(fps > 50 && fps < 70, `${fps} fps`)
  assert.ok(engine.call('player_rate') >= 22050)
  assert.ok(engine.call('player_aspect') > 0)

  // Input counts only once the core's start-up notice (8 s of game time) is gone.
  engine.run(Math.ceil(8 * fps) + 1)
  engine.press(2) // coin
  engine.press(3) // start
  let peak = 0
  const pictures = new Set()
  for (let frame = 0; frame < 1200; frame++) {
    engine.run(1)
    peak = Math.max(peak, engine.peak())
    pictures.add(engine.picture())
  }
  assert.ok(peak > 1000, `loudest sample ${peak}`)
  assert.ok(pictures.size > 10, `${pictures.size} different pictures`)
  assert.match(engine.call('player_controls', 'string'), /^0\t\d+\t.*Button 1.*$/im)
})

/** Pictures at a few points after the current one. */
const sample = (engine) =>
  [1, 1, 5, 50, 300].map((frames) => {
    engine.run(frames)
    return engine.picture()
  })

test('a saved state is taken over, also by a new instance', withRom, async () => {
  const data = readFileSync(rom)
  const first = await createEngine()
  assert.equal(first.load('gridlee.zip', data), 1)
  first.run(Math.ceil(8 * first.call('player_fps')) + 1)
  first.press(2)
  first.press(3)
  first.run(1500)
  const state = first.save()
  assert.ok(state.length > 0)
  const expected = sample(first)
  assert.ok(new Set(expected).size > 1, 'the game moves')

  assert.equal(first.restore(state.subarray(0, state.length - 1)), 0, 'refused when cut off')
  assert.equal(first.restore(state), 1)
  assert.ok(first.save().equals(state), 'saving again gives the same bytes')
  assert.equal(first.restore(state), 1)
  assert.deepEqual(sample(first), expected)

  const second = await createEngine()
  assert.equal(second.load('gridlee.zip', data), 1)
  assert.equal(second.restore(state), 0, 'refused before the first frame')
  // The core's start-up notice covers the picture for 8 seconds of game time.
  second.run(Math.ceil(8 * second.call('player_fps')) + 1)
  assert.equal(second.restore(state), 1)
  assert.deepEqual(sample(second), expected)
  second.call('player_reset', null)
  second.run(10)
  second.call('player_unload', null)
})

test('high scores are readable while the game runs', withRom, async () => {
  const engine = await createEngine()
  const hi = '/save/mame2003-plus/hi/gridlee.hi'
  // A memory map of the test's own: four bytes of the game's RAM.
  engine.write('/system/mame2003-plus/hiscore.dat', 'gridlee:\n0:0000:4:00:00\n')
  engine.write(hi, Buffer.from('00112200', 'hex'))
  assert.equal(engine.load('gridlee.zip', readFileSync(rom)), 1)
  engine.run(1100)
  const written = engine.read(hi)
  assert.equal(written.length, 4)
  assert.notEqual(written.toString('hex'), '00112200')
  engine.call('player_unload', null)
})
