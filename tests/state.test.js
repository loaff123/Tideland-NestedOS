import test from 'node:test'
import assert from 'node:assert/strict'
import { runtime } from '../src/runtime.js'
import { snapshot } from '../src/snapshots.js'
import { proc, memory, used, find, flat, DT } from '../src/machine.js'
import { copy } from '../src/vm.js'
function lab(hooks = {}) {
  const m = runtime(hooks),
    r = m.root,
    a = m.create(r),
    b = m.create(a),
    c = m.create(b)
  const tick = (n) => {
    while (n-- > 0) m.step()
  }
  tick(4)
  return { m, r, a, b, c, tick }
}
test('ancestor pause, selective step, rate independent of work', () => {
  const { m, r, a, b, c, tick } = lab()
  const burner = m.launch(c, '/Demo/spin.td')
  tick(4)
  const work = burner.work,
    t = b.time
  a.paused = true
  c.paused = true
  tick(5)
  assert.equal(b.time, t)
  a.single = true
  tick(1)
  assert.equal(b.time, t + DT)
  assert.equal(burner.work, work)
  c.paused = false
  a.single = true
  tick(1)
  assert.ok(burner.work > work)
  a.paused = false
  b.rate = 4
  const at = c.time
  tick(4)
  assert.ok(Math.abs(c.time - at - DT * 16) < 1e-7)
  const fast = burner.spent
  b.rate = 1
  tick(4)
  assert.equal(burner.spent, fast)
  console.log({ work, fast, time: c.time, grant: c.stats.grant })
})
test('waiting timers, queued IPC, drag capture and partially paid copies resume deterministically', () => {
  const { m, r, a, b, c, tick } = lab()
  const recv = m.launch(c, '/Demo/receive.td')
  recv.suspended = true
  const messages = [{ n: 1 }, { n: 2 }]
  for (const x of messages) m.send(c, recv.id, x)
  messages[0].n = 55
  m.write(c, '/timer.td', 'sys ok wait 0.8\nprint awake\nhalt')
  const sleeper = m.launch(c, '/timer.td')
  tick(2)
  assert.equal(sleeper.state, 'sleep')
  const text = 'tidal'.repeat(9500)
  m.save(c, '/Documents/data.txt', text, null)
  const saver = c.ps.at(-1)
  saver.limit = 140
  tick(3)
  assert.ok(saver.pending.cost > 0)
  c.capture = { wid: c.id + ':w1', x: 55, y: 23 }
  c.input.push({ hits: [{ role: 'move', wid: c.capture.wid }], x: 0, y: 0, captured: true })
  a.paused = true
  const pack = (r.files['/s.snap'] = snapshot(r, a))
  function replay(t) {
    const leaf = t.children[0].children[0],
      p = proc(leaf, recv.id)
    assert.equal(p.queue[0].n, 1)
    assert.equal(leaf.input.length, 1)
    assert.equal(leaf.capture.x, 55)
    assert.equal(leaf.files['/Documents/data.txt'], undefined)
    assert.ok(proc(leaf, saver.id).pending.cost > 0)
    p.suspended = false
    t.paused = false
    tick(45)
    assert.deepEqual(p.out.slice(-2), ['[object Object]', '[object Object]'])
    assert.deepEqual(proc(leaf, sleeper.id).out, ['awake'])
    assert.equal(leaf.files['/Documents/data.txt'], text)
    return copy({
      time: leaf.time,
      spend: leaf.total,
      kernel: leaf.kwork,
      work: leaf.ps.map((p) => [p.work, p.pc, p.state]),
    })
  }
  const first = replay(a),
    second = replay(m.load(r, '/s.snap', false))
  assert.deepEqual(first, second)
  console.log('snapshot bytes / restored', pack.length * 2, second)
})
test('four layers, saved player, internal and external projections, reference isolation and offline import', () => {
  const { m, r, a, b, c, tick } = lab()
  const w = m.open(c, 'player'),
    v = m.open(b, 'charts')
  tick(5)
  m.project(c, w, a.id)
  m.project(b, v, r.id)
  m.send(c, w.pid, { action: 'player-play' })
  tick(120)
  assert.ok(w.data.frameTime > 3)
  assert.ok(!a.ps.some((p) => p.error), a.ps.find((p) => p.error)?.error)
  const ext = r.windows.find((w) => w.appId === 'projection'),
    internal = a.windows.find((w) => w.appId === 'projection')
  ext.rect = { x: 27 }
  a.paused = true
  m.capture(r, a)
  tick(50)
  const path = Object.keys(r.files).find((k) => k.endsWith('.snap'))
  assert.ok(path)
  const fork = m.load(r, path, true),
    leaf = fork.children[0].children[0],
    child = fork.children[0]
  assert.notEqual(fork.id, a.id)
  assert.notEqual(leaf.id, c.id)
  assert.equal(fork.windows.find((w) => w.appId === 'projection').sourceSystemId, leaf.id)
  assert.equal(fork.windows.find((w) => w.appId === 'projection').sourceWindowId, leaf.windows[0].id)
  assert.equal(child.windows.find((w) => w.appId === 'charts').data.connectionState, '已恢复，待重新连接')
  assert.equal(ext.sourceWindowId, v.id)
  assert.notEqual(internal.data.frame.scene, w.data.scene)
  assert.equal(leaf.windows[0].data.frameTime, w.data.frameTime)
  const frame = w.data.frameTime
  fork.paused = false
  tick(10)
  assert.equal(w.data.frameTime, frame)
  assert.ok(leaf.windows[0].data.frameTime > frame)
  const old = m.load(r, path, false)
  assert.equal(ext.rect.x, 27)
  assert.equal(ext.data.frame.connectionState, '已恢复，待重新连接')
  assert.equal(old.children[0].children[0].windows[0].data.frameTime, frame)
  const next = runtime()
  next.write(next.root, path, r.files[path])
  const imported = next.load(next.root, path)
  assert.equal(imported.children[0].children[0].windows[0].data.frameTime, frame)
  console.log(
    'Forked',
    flat(fork).map((s) => s.id),
    'time',
    frame,
    'continued',
    leaf.windows[0].data.frameTime,
  )
})
test('subtree allocation failure, sibling progress and release', () => {
  const { m, r, a, b, c, tick } = lab()
  const sibling = m.create(r),
    burner = m.launch(sibling, '/Demo/spin.td')
  const base = memory(a),
    cap = a.ram
  a.ram = base + 8192
  assert.equal(m.open(c, 'player'), null)
  assert.equal(m.send(c, c.wm, 'X'.repeat(10000)), '消息配额不足')
  a.storage = used(a) + 100
  assert.equal(m.write(c, '/x', 'X'.repeat(3000)), false)
  tick(4)
  assert.ok(burner.v.count > 0)
  a.ram = cap
  const w = m.open(c, 'player')
  assert.ok(memory(a) > base + 20000000)
  m.dismiss(c, w)
  assert.ok(memory(a) < base + 4096)
  assert.ok(!c.error)
  console.log('memory before and after', base, memory(a), 'sibling', burner.v.count)
})
test('root custom tasks use kernel vectors too', () => {
  const m = runtime(),
    s = m.root
  m.write(s, '/app.td', 'sys n time\nsys ok write /proof run\nsys x read /proof\nprint $x\nhalt')
  const p = m.launch(s, '/app.td')
  m.step()
  assert.equal(s.files['/proof'], 'run')
  assert.deepEqual(p.out, ['run'])
})
