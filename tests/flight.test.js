import test from 'node:test'
import assert from 'node:assert/strict'
import { runtime } from '../src/runtime.js'
import { proc } from '../src/machine.js'
import { advance, initial } from '../src/flight.js'

// Only the process queues drive the player here. The reference integration
// below is used for comparison, never to build a frame or write a record.
function lab() {
  const m = runtime(),
    root = m.root
  const outerChild = m.create(root),
    middle = m.create(outerChild),
    leaf = m.create(middle)
  const carrier = root.ps.find((p) => p.child === outerChild.id)
  const w = m.open(leaf, 'player'),
    d = w.data
  function step(count = 1) {
    while (count--) m.step()
    for (const node of [root, outerChild, middle, leaf]) {
      assert.ok(!node.error, node.error)
      assert.ok(node.stats.used <= node.budget)
    }
    for (const p of leaf.ps) assert.notEqual(p.state, 'error', p.error)
  }
  function until(ok, limit = 1800) {
    while (!ok() && limit-- > 0) m.step()
    assert.ok(ok(), 'No progress at frame ' + d.frameTime)
    step(0)
  }
  function fire(action, value) {
    assert.equal(m.send(leaf, w.pid, { action, value }), true)
  }
  function complete() {
    until(() => !d.playing && d.frameTime === d.duration && d.fxTime === d.duration)
  }
  function record() {
    const old = new Set(Object.keys(leaf.files))
    fire('record')
    const saved = () => Object.keys(leaf.files).find((path) => path.endsWith('.scene') && !old.has(path))
    until(saved)
    return saved()
  }
  step(5)
  assert.equal(w.layout, 'player')
  return { m, root, outerChild, leaf, carrier, w, d, step, until, fire, complete, record }
}

const round = (n) => Number(n.toFixed(3))
const times = (d) => d.events.filter((e) => Number.isFinite(e.lift)).map((e) => e.t)
function measure(label, d, from) {
  const samples = times(d).filter((t) => t >= from - 1e-7)
  const gaps = samples.slice(1).map((t, i) => t - samples[i])
  assert.ok(gaps.length && gaps.every((n) => n >= 0), 'Invalid control timestamps')
  const state = d.state,
    contact = state.hit || state.touch
  const stats = {
    label,
    from: round(from),
    samples: samples.length,
    mean_ms: round((1000 * (samples.at(-1) - samples[0])) / gaps.length),
    max_ms: round(1000 * Math.max(...gaps)),
    result: state.crash ? 'impact' : state.landed ? 'landed' : 'airborne',
    t: round(contact?.t ?? state.t),
    x: round(contact?.x ?? state.x),
    z: round(contact?.z ?? state.z),
  }
  console.log(JSON.stringify(stats))
  return stats
}

test('Level 4 flight: interventions with the same initial state and loaded scene', () => {
  function fly(label, options = {}) {
    const { m, leaf, outerChild, carrier, d, fire, step, until, complete } = lab()
    if (options.edit) {
      const path = '/System/control.td'
      const src = leaf.files[path].replace('- 59 * $pitch', '- 0 * $pitch')
      assert.notEqual(leaf.files[path], src)
      m.save(leaf, path, src)
      until(() => leaf.files[path] === src)
    }
    for (const key of ['wind', 'heading', 'fault']) {
      if (options[key] !== undefined) fire('rehearsal-' + key, options[key])
    }
    fire('rehearsal-start')
    until(() => d.frameTime >= 6 - 1e-7)
    const from = d.frameTime,
      original = carrier.limit
    if (options.grant) carrier.limit = options.grant
    if (options.rate) outerChild.rate = options.rate
    for (let i = 0; i < (options.rivals || 0); i++) m.launch(leaf, '/Demo/spin.td')
    if (options.recover) {
      step(options.recover)
      carrier.limit = original
    }
    complete()
    const result = measure(label, d, from)
    assert.ok(proc(leaf, d.controller).work > 0)
    assert.deepEqual(d.state, advance(d.scene, initial(d.scene), d.duration, d.events))
    return result
  }
  const baseline = fly('nominal')
  assert.equal(baseline.result, 'landed')
  assert.ok(Math.hypot(baseline.x - 42, baseline.z) < 1)
  assert.ok(fly('wind 7 m/s', { wind: 7 }).z > baseline.z + 2)
  assert.ok(fly('heading 5 deg', { heading: 5 }).z > baseline.z + 2)
  const early = fly('fault 6 s', { fault: 6 }),
    late = fly('fault 9 s', { fault: 9 })
  assert.equal(early.result, 'impact')
  assert.equal(late.result, 'impact')
  assert.ok(late.t > early.t + 1 && late.x > early.x + 8)
  assert.equal(fly('pitch gain 59 -> 0', { edit: true }).result, 'impact')
  for (const changed of [
    fly('root grant 200', { grant: 200 }),
    fly('ancestor rate 4x', { rate: 4 }),
    fly('eight sibling CPU loops', { rivals: 8 }),
  ]) {
    assert.ok(changed.mean_ms > baseline.mean_ms * 1.4)
    assert.equal(changed.result, 'impact')
  }
  assert.equal(fly('restore grant after 6 ticks', { grant: 200, recover: 6 }).result, 'landed')
})

test('Default recording: normal and starved ancestors give identical complete frames', () => {
  function movie(grant) {
    const { m, carrier, d, fire, complete, leaf } = lab()
    carrier.limit = grant
    const start = m.root.steps
    fire('player-play')
    complete()
    assert.equal(d.duration, 15)
    assert.equal(d.frameTime, 15)
    assert.equal(d.state.crash, true)
    assert.ok(d.state.hit.t > d.state.failed)
    assert.ok(d.state.pieces.length && d.state.pieces.every((x) => x.still))
    assert.equal(
      leaf.ps.some((p) => p.name === '飞控'),
      false,
    )
    console.log(
      JSON.stringify({ grant, ticks: m.root.steps - start, frame: d.frameTime, hit: d.state.hit }),
    )
    return d.state
  }
  assert.deepEqual(movie(13000), movie(180))
})

test('Recording is a virtual file: seek, replay, then branch without modifying the original', () => {
  const { m, leaf, d, w, fire, step, until, record, complete } = lab()
  fire('rehearsal-start')
  until(() => d.frameTime >= 4)
  fire('rehearsal-wind', 1)
  until(() => d.frameTime >= 6)
  const frame = structuredClone(d.state)
  complete()
  const end = structuredClone(d.state)
  const first = record(),
    original = leaf.files[first],
    payload = JSON.parse(original)
  assert.ok(payload.nodes.length)
  assert.equal(payload.events.length, d.events.length)
  assert.ok(payload.events.some((e) => e.wind === 1 && e.t >= 4))
  fire('player-open', first)
  until(() => w.path === first && d.frameTime === 0)
  fire('player-seek', frame.t)
  until(() => d.frameTime === frame.t)
  assert.deepEqual(d.state, frame)
  fire('player-play')
  complete()
  assert.deepEqual(d.state, end)
  fire('player-seek', frame.t)
  until(() => d.frameTime === frame.t)
  fire('rehearsal-fault', 7.5)
  fire('continue')
  step()
  assert.deepEqual(d.state, frame)
  complete()
  assert.equal(d.state.crash, true)
  assert.equal(end.crash, false)
  const second = record()
  assert.notEqual(first, second)
  assert.equal(leaf.files[first], original)
  const branch = JSON.parse(leaf.files[second])
  assert.deepEqual(advance(branch, initial(branch), frame.t), frame)
  assert.deepEqual(advance(branch, initial(branch), 15), d.state)
  console.log(
    JSON.stringify({
      first,
      second,
      originalEvents: payload.events.length,
      branchEvents: branch.events.length,
      branchTime: frame.t,
      firstTouch: end.touch,
      secondHit: d.state.hit,
    }),
  )
  m.dismiss(leaf, w)
  assert.ok(!leaf.ps.some((p) => p.wid === w.id && p.state !== 'ended'))
})

test('Independent flight scene, FX, timeline and pilot suspension', () => {
  const { d, leaf, w, fire, step, until } = lab()
  fire('rehearsal-start')
  until(() => d.frameTime > 3.5)
  for (const [id, held, moving] of [
    [d.body, 'frameTime', 'fxTime'],
    [d.fx, 'fxTime', 'frameTime'],
    [w.pid, 'position', null],
  ]) {
    const p = proc(leaf, id)
    p.suspended = true
    const before = [d[held], d[moving], d.events.length]
    step(3)
    assert.equal(d[held], before[0])
    if (moving) assert.ok(d[moving] > before[1])
    assert.ok(d.events.length > before[2])
    p.suspended = false
    step(8)
    assert.ok(d[held] > before[0])
  }
  const pilot = proc(leaf, d.controller)
  pilot.suspended = true
  const n = times(d).length,
    t = d.frameTime
  step(120)
  assert.equal(times(d).length, n)
  assert.ok(d.frameTime > t + 3.9)
  assert.equal(d.state.crash, true)
})
