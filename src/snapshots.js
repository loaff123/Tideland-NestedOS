import { flat, find, kernelPath, proc, memory, used } from './machine.js'
import { size } from './vm.js'
export function snapshot(s, t) {
  return JSON.stringify({ format: 'tide/1', kernel: s.files[kernelPath(t.id)], tree: t })
}
const idKeys = new Set([
  'id',
  'parentId',
  'child',
  'target',
  'targetId',
  'wid',
  'windowId',
  'systemId',
  'sourceSystemId',
  'sourceWindowId',
  'focus',
  'owner',
  'sourceId',
  'dest',
  'desktop',
  'instance',
])
function rebind(x, ids) {
  if (!x || typeof x !== 'object') return
  for (const [k, v] of Object.entries(x)) {
    if (typeof v === 'string' && idKeys.has(k)) {
      const [system, ...suffix] = v.split(':')
      if (ids.has(system)) x[k] = [ids.get(system), ...suffix].join(':')
    } else if (k !== 'files' && k !== 'code' && k !== 'scene' && k !== 'assembler') rebind(v, ids)
  }
}
export function restore(m, s, text, fork = false) {
  const pack = JSON.parse(text),
    t = pack.tree
  if (pack.format !== 'tide/1' || !t?.parentId || !Array.isArray(t.children)) throw Error('无效快照')
  const old = s.children.find((c) => c.id === t.id)
  const all = flat(t),
    ids = new Map()
  const unique = new Set()
  for (const c of all) {
    if (
      unique.has(c.id) ||
      !Array.isArray(c.windows) ||
      !Array.isArray(c.ps) ||
      !c.files ||
      c.children.some((child) => child.parentId !== c.id)
    )
      throw Error('无效快照')
    unique.add(c.id)
    c.disk = size(c.files)
    for (const w of c.windows) {
      if (!w.id.startsWith(c.id + ':w') || (w.child && !c.children.some((q) => q.id === w.child)))
        throw Error('无效快照')
      if (w.sourceSystemId && !find(c, w.sourceSystemId)) throw Error('无效快照')
    }
  }
  if (!fork && !old && all.some((c) => find(m.root, c.id))) throw Error('实例标识已使用，请分叉')
  if (!fork && old && all.some((c) => find(m.root, c.id) && !find(old, c.id)))
    throw Error('后代标识已使用，请分叉')
  const replacing = old && !fork
  if (
    !m.fits(s, used(t) - (replacing ? used(old) : 0), true) ||
    !m.fits(s, memory(t) - (replacing ? memory(old) : 0))
  )
    throw Error('恢复超出配额')
  for (const c of all) {
    if (!/^inner-\d+$/.test(c.id) || ids.has(c.id)) throw Error('无效实例标识')
    if (fork) ids.set(c.id, 'inner-' + ++m.root.serial)
    else m.root.serial = Math.max(m.root.serial, +c.id.slice(6))
  }
  if (fork) {
    for (const c of all) {
      if (c.name === c.id) c.name = ids.get(c.id)
      for (const p of c.ps) {
        if (p.child) p.name = '内核 · ' + ids.get(p.child)
        if (p.viewBytes && !all.some((v) => v.windows.some((w) => w.sourceWindowId === p.wid)))
          p.viewBytes = 0
      }
      for (const w of c.windows) {
        if (w.sourceSystemId) w.title = w.title.replace(w.sourceSystemId, ids.get(w.sourceSystemId))
      }
      for (const child of c.children) {
        const key = kernelPath(child.id)
        const updated = kernelPath(ids.get(child.id))
        c.files[updated] = c.files[key]
        delete c.files[key]
        for (const w of c.windows) {
          if (w.path === key) w.path = updated
          if (w.data.filename === key) w.data.filename = updated
        }
      }
    }
    rebind(t, ids)
  }
  t.parentId = s.id
  for (const c of all) {
    c.disk = size(c.files)
    for (const w of c.windows)
      if (w.appId === 'charts') {
        w.data.connectionState = '已恢复，待重新连接'
        w.data.offline = true
      }
  }
  if (replacing) s.children[s.children.indexOf(old)] = t
  else {
    if (!m.write(s, kernelPath(t.id), pack.kernel)) throw Error('内核写入失败')
    s.children.push(t)
    m.attach(s, t)
  }
  return t
}
