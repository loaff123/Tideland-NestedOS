import test from 'node:test'
import assert from 'node:assert/strict'
import { engine, kernelPath, proc } from '../src/machine.js'
import { kernel, compiler } from '../src/programs.js'
import { assemble } from '../src/vm.js'
const tick = (m, n) => {
  while (n--) m.step()
}
const weighted = kernel.replace(/# (eq hot|unless \$hot|set slice 48)/g, '$1')
test('same parent, 60 ticks, one kernel changed', () => {
  const m = engine(),
    a = m.create(m.root),
    b = m.create(m.root)
  function run() {
    for (const s of [a, b]) {
      m.boot(s, m.root)
      s.budget = 1550
      for (const name of ['A', 'B']) m.launch(s, '/Demo/spin.td', name)
    }
    tick(m, 60)
    return [a, b].map((s) => ({
      id: s.id,
      kernel: s.kwork,
      spent: s.total,
      ...s.stats,
      programs: s.ps.slice(0, 2).map((p) => ({ name: p.name, count: p.v.count, pc: p.pc, work: p.work })),
    }))
  }
  const before = run()
  m.write(m.root, kernelPath(a.id), weighted)
  const after = run()
  console.log(JSON.stringify({ before, after }))
  assert.deepEqual(before[0].programs, before[1].programs)
  assert.deepEqual(before[1], after[1])
  assert.ok(after[0].programs[0].count < after[0].programs[1].count / 5)
  for (const r of [...before, ...after]) assert.ok(r.spent <= 60 * 1550)
})
test('vectors, compiler, messages, file policy & crash containment', () => {
  const m = engine(),
    a = m.create(m.root),
    b = m.create(m.root),
    key = kernelPath(a.id)
  m.write(m.root, key, '???')
  m.boot(a, m.root)
  tick(m, 5)
  assert.ok(a.error && !b.error && b.time > 0)
  m.write(
    m.root,
    key,
    kernel.replace('# e.g. cat b prefix-', 'cat b prefix-').replace('# e.g. cat b saved-', 'cat b saved-') +
      '\nsys.double:\nmul n $a 2\nret $n',
  )
  m.boot(a, m.root)
  tick(m, 3)
  a.assembler = assemble(compiler.replace('# Add aliases here, e.g. ', ''), a.assembler)
  a.assembler = assemble(compiler.replace('# Add aliases here, e.g. ', ''), a.assembler)
  const receiver = m.launch(a, '/Demo/receive.td')
  receiver.suspended = true
  m.write(
    a,
    '/x.td',
    `plus x 32 7
sys n double $x
sys ok write /foo $n
sys msg send ${receiver.id} hello
sys msg send ${receiver.id} two
sys bad send 919 no
print $bad
halt`,
  )
  const p = m.launch(a, '/x.td')
  tick(m, 10)
  assert.equal(a.files['/foo'], 'saved-78')
  assert.deepEqual(receiver.queue, ['prefix-hello', 'prefix-two'])
  receiver.suspended = false
  tick(m, 5)
  assert.deepEqual(receiver.out.slice(-2), ['prefix-hello', 'prefix-two'])
  assert.equal(p.out[0], '目标不存在')
})
