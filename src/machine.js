import { cpu, assemble, bootstrap, execute, instruction, size, copy } from './vm.js'
import { demos, kernel } from './programs.js'
export const DT = 1 / 30
export const flat = (s) => [s, ...s.children.flatMap(flat)]
export const find = (s, id) => flat(s).find((t) => t.id === id)
export const proc = (s, pid) => s.ps.find((p) => p.id === pid)
export const live = (p) => p && !['ended', 'error'].includes(p.state)
export const kernelPath = (id) => '/System/' + id + '.kernel'
const MiB = 1048576
export const used = (s) => s.children.reduce((n, t) => n + used(t), s.disk)
export const memory = (s) =>
  s.children.reduce(
    (n, t) => n + memory(t),
    s.ps.reduce(
      (n, p) => n + (p.mem || 0) + (p.gpu || 0) + (p.queueBytes || 0) + (p.viewBytes || 0),
      s.kmem || 0,
    ),
  )
export function machine(id = 'outer', parentId = null, extra = {}) {
  const files = {
    '/Demo': null,
    '/System': null,
    '/Documents': null,
    '/Downloads': null,
    '/Trash': null,
    '/Snapshots': null,
    ...demos,
    ...extra,
  }
  return {
    id,
    parentId,
    name: id,
    files,
    disk: size(files),
    budget: 16000,
    ram: 256 * MiB,
    storage: 128 * MiB,
    epoch: Date.now(),
    time: 0,
    rate: 1,
    steps: 0,
    paused: false,
    children: [],
    ps: [],
    pid: 0,
    wid: 0,
    windows: [],
    notes: [],
    clipboard: [],
    dnd: false,
    home: {},
    z: 0,
    focus: null,
    settings: { scale: 1, wall: 0, accent: '#1477df' },
    jobs: [],
    input: [],
    serial: 0,
    stats: {},
    total: 0,
    kwork: 0,
    cursor: 0,
    assembler: bootstrap,
  }
}
export function engine(root = machine(), io = {}) {
  root.k = cpu(assemble(kernel))
  const parent = (s) => find(root, s.parentId)
  function blocked(s) {
    return s && (s.error || s.paused ? s : s.parentId ? blocked(parent(s)) : null)
  }
  function fits(s, bytes, storage = false) {
    for (let t = s; t; t = parent(t))
      if ((storage ? used(t) : memory(t)) + bytes > (storage ? t.storage : t.ram)) return false
    return true
  }
  const notify = (s, text) => {
    s.notes.unshift({ text, time: s.time })
    s.notes.length = Math.min(s.notes.length, 60)
    io.notify?.(s, text)
  }
  function write(s, path, str, del = false) {
    if (typeof path !== 'string' || !path.startsWith('/') || path.includes('..') || path.length > 240)
      return false
    if (str !== null && typeof str !== 'string') str = JSON.stringify(str ?? '')
    const delta =
      (del ? 0 : size(path) + size(str) + 4) -
      (Object.hasOwn(s.files, path) ? size(path) + size(s.files[path]) + 4 : 0)
    if (delta > 0 && !fits(s, delta, true)) {
      notify(s, '存储配额不足 · ' + path)
      return false
    }
    if (del) delete s.files[path]
    else s.files[path] = str
    s.disk += delta
    io.dirty?.()
    return true
  }
  function launch(s, path, name = path.split('/').pop(), init = {}, wid = null) {
    const code = assemble(s.files[path], s.assembler)
    const p = {
      ...cpu(code, copy(init)),
      id: ++s.pid,
      path,
      name,
      wid,
      limit: 2400,
      queue: [],
      queueBytes: 0,
      mem: size(code) + size(init) + 192,
      load: code.cost,
      spent: 0,
    }
    if (!fits(s, p.mem)) throw Error('内存配额不足')
    s.ps.push(p)
    return p
  }
  function send(s, pid, msg) {
    const p = proc(s, pid)
    if (!live(p)) return '目标不存在'
    const n = size(msg) + 8
    if (!fits(s, n) || p.queue.length >= 2048) return '消息配额不足'
    p.queue.push(copy(msg))
    p.queueBytes += n
    return true
  }
  function finish(s, p, error) {
    if (!p) return
    Object.assign(p, {
      state: error ? 'error' : 'ended',
      error: error?.message || error,
      mem: 0,
      gpu: 0,
      viewBytes: 0,
      queue: [],
      queueBytes: 0,
      pending: null,
      code: null,
      load: 0,
    })
    p.v = Object.fromEntries(
      Object.entries(p.v)
        .filter(([k, v]) => typeof v === 'number')
        .slice(0, 32),
    )
    if (error) notify(s, p.name + ' · ' + p.error)
    io.exit?.(s, p)
  }
  function boot(s, parentSystem) {
    s.error = null
    s.time = 0
    s.steps = 0
    s.cursor = 0
    s.kwork = 0
    s.total = 0
    s.idle = 0
    s.paused = false
    s.ps = []
    s.windows = []
    s.jobs = []
    s.input = []
    s.capture = null
    s.menu = null
    s.focus = null
    s.irq = null
    try {
      s.assembler = assemble(s.files['/System/compiler.td'])
      s.k = cpu(assemble(parentSystem.files[kernelPath(s.id)], parentSystem.assembler))
      if (!Object.hasOwn(s.k.code.labels, 'loop')) throw Error('缺少 loop 调度入口')
      s.kmem = size(s.k.code) + size(s.assembler)
      if (!fits(s, 0)) throw Error('内核内存不足')
      for (const t of s.children) {
        boot(t, s)
        attach(s, t)
      }
      io.boot?.(s)
    } catch (e) {
      s.error = e.message
    }
  }
  function attach(s, t) {
    const p = {
      id: ++s.pid,
      name: '内核 · ' + t.id,
      child: t.id,
      state: 'ready',
      work: 0,
      spent: 0,
      limit: 13000,
      v: {},
      queue: [],
      mem: 160,
    }
    s.ps.push(p)
    io.attach?.(s, t, p)
  }
  function create(s) {
    const id = 'inner-' + ++root.serial
    if (!write(s, kernelPath(id), kernel)) return
    const t = machine(id, s.id, io.fixtures?.(id))
    t.settings.accent = ['#137fb1', '#6455d9', '#007f74', '#b34f37'][root.serial % 4]
    t.settings.wall = 1 + (root.serial % 3)
    if (!fits(s, t.disk, true)) {
      notify(s, '新实例超出磁盘配额')
      return
    }
    s.children.push(t)
    boot(t, s)
    attach(s, t)
    return t
  }
  function interrupt(s, p, k, name, args) {
    const label = 'sys.' + name
    if (!Object.hasOwn(s.k.code.labels, label)) throw Error('未知系统调用 ' + name)
    const [a, b, c, d] = args.map(copy)
    s.irq = {
      ...cpu(s.k.code, { a, b, c, d, caller: p.id }),
      pc: s.k.code.labels[label],
      dst: k,
      pid: p.id,
    }
  }
  function cost(s, h, a) {
    const [op, k, x, y] = a
    if (op === 'disk') return size(s.files[x]) / 96
    if (op === 'directory') return Object.keys(s.files).join('').length / 16
    if (op === 'dequeue') return size(proc(s, h.pid)?.queue[0]) / 96
    if (op === 'load') return size(s.files[x]) / 30
    if (op === 'device' || op === 'submit' || op === 'sense' || op === 'actuate' || op === 'route')
      return io.cost?.(s, proc(s, h.pid), a) || 0
    return 0
  }
  function trap(s, h, op, k, x, y, a) {
    const v = h.v,
      p = proc(s, h.pid),
      target = proc(s, x)
    const result = (z) => {
      if (['constructor', '__proto__', 'prototype'].includes(k)) throw Error('无效变量')
      v[k] = z
    }
    switch (op) {
      case 'next': {
        if (!s.ps.length) {
          s.idle = 1
          break
        }
        const q = s.ps[s.cursor++ % s.ps.length]
        result(q.id)
        v.name = q.name
        s.idle++
        break
      }
      case 'status':
        result(
          !target || target.suspended || target.spent >= target.limit || target.ran ? 'skip' : target.state,
        )
        break
      case 'wake':
        result(target?.until)
        break
      case 'queued':
        result(target?.queue.length)
        break
      case 'resume': {
        const q = proc(s, k)
        if (live(q)) q.state = 'ready'
        break
      }
      case 'clock':
        result(s.time)
        break
      case 'run': {
        const q = proc(s, k)
        if (!live(q) || q.suspended || q.spent >= q.limit || q.ran) break
        if (q.child) {
          const t = s.children.find((t) => t.id === q.child)
          if (!t || !t.active) {
            q.ran = true
            break
          }
          const siblings = s.ps.filter((r) => r.child && !r.ran && !r.suspended).length
          const grant = Math.min(
            q.limit,
            Math.ceil((s.left * 0.82) / Math.max(1, siblings)),
            Math.max(1, x * 24),
          )
          q.ran = true
          const n = run(t, grant)
          q.spent += n
          q.work += n
          s.left -= n
          s.idle = 0
        } else {
          const allowance = Math.min(s.left, q.limit - q.spent, Math.max(1, x | 0))
          if (allowance) {
            s.idle = 0
            user(s, q, allowance)
          }
          if (!s.left && allowance < x && q.spent < q.limit && q.state === 'ready' && !s.irq) {
            h.pc--
            h.pending = { a: ['run', k, x - allowance], cost: 1 }
          }
        }
        break
      }
      case 'load': {
        const q = launch(s, x, k === 'wm' ? '窗口管理' : undefined)
        if (k === 'wm') s.wm = q.id
        result(q.id)
        break
      }
      case 'ret':
        if (live(p)) p.v[h.dst] = copy(k)
        s.irq = null
        break
      case 'sleep':
        p.until = s.time + Math.max(0, +k || 0)
        p.state = 'sleep'
        break
      case 'kill':
        if (live(target) && !target.child) {
          finish(s, target)
          result(true)
        } else result(false)
        break
      case 'enqueue':
        result(send(s, x, y))
        break
      case 'dequeue':
        if (p.queue.length) {
          const m = p.queue.shift()
          p.queueBytes -= size(m) + 8
          result(m)
        } else {
          p.state = 'recv'
          p.pc--
          s.irq = null
        }
        break
      case 'disk':
        result(Object.hasOwn(s.files, x) ? s.files[x] : null)
        break
      case 'store':
        result(write(s, x, y))
        break
      case 'unlink':
        result(write(s, x, null, true))
        break
      case 'directory':
        result(Object.keys(s.files).filter((k) => k.slice(0, k.lastIndexOf('/')) === x))
        break
      case 'route':
        if (p.id === s.wm) result(io.route?.(s, x) ?? true)
        break
      case 'device':
        result(io.device?.(s, p, x, y, a[4]) ?? null)
        break
      case 'submit':
        io.display?.(s, p, k, x, y)
        break
      case 'sense':
        result(io.sense?.(s, p) || null)
        break
      case 'actuate':
        io.control?.(s, p, { lift: k, pitch: x, roll: y, yaw: a[4] })
        break
      default:
        throw Error('无效内核操作 ' + op)
    }
  }
  function user(s, p, left) {
    try {
      while (left > 0 && p.state === 'ready' && !s.irq) {
        const item = (p.pending ??= p.load ? { cost: p.load, load: true } : instruction(p))
        const n = Math.min(left, item.cost)
        left -= n
        item.cost -= n
        s.left -= n
        p.work += n
        p.spent += n
        if (item.cost) break
        p.pending = null
        if (item.load) {
          p.load = 0
          continue
        }
        execute(p, item.a[0] === 'put' ? instruction(p).a : item.a, (op, k, x, y, a) => {
          if (
            op !== 'sys' ||
            typeof k !== 'string' ||
            ['__proto__', 'constructor', 'prototype'].includes(k)
          )
            throw Error('无权限 ' + op)
          interrupt(s, p, k, x, a.slice(3))
        })
        if (p.state === 'ended') {
          finish(s, p)
          break
        }
        if (item.a[0] === 'cat' || item.a[0] === 'put' || p.work % 64 === 0 || s.irq) {
          const n = size(p.v) + size(p.code) + size(p.out) + 192
          if (n > p.mem && !fits(s, n - p.mem)) throw Error('进程内存不足')
          p.mem = n
        }
      }
    } catch (e) {
      if (s.irq?.pid === p.id) s.irq = null
      finish(s, p, e)
    }
  }
  function run(s, grant) {
    if (!s.active) return 0
    const start = (s.left = Math.min(s.budget, grant))
    s.idle = 0
    let kw = 0
    try {
      while (s.left > 0 && (s.irq || s.idle <= s.ps.length)) {
        const h = s.irq || s.k
        if (s.irq && !live(proc(s, h.pid))) {
          s.irq = null
          continue
        }
        if (h.state === 'ended') throw Error('内核意外退出')
        if (!h.pending) {
          h.pending = instruction(h)
          h.pending.cost += Math.ceil(cost(s, h, h.pending.a))
        }
        const n = Math.min(h.pending.cost, s.left)
        h.pending.cost -= n
        s.left -= n
        kw += n
        h.work += n
        if (h.pending.cost) break
        const { a } = h.pending
        h.pending = null
        try {
          execute(h, a, (...args) => trap(s, h, ...args))
          if (['cat', 'put', 'fields'].includes(a[0]) && size(h.v) > Math.min(s.ram, 8 * MiB))
            throw Error('内核内存不足')
        } catch (e) {
          if (s.irq && h === s.irq) {
            s.irq = null
            finish(s, proc(s, h.pid), e)
          } else throw e
        }
      }
    } catch (e) {
      s.error = String(e.message)
      notify(parent(s), '内核错误 · ' + s.id + ' · ' + s.error)
    }
    const used = start - s.left
    s.total += used
    s.kwork += kw
    s.stats = { grant: start, kernel: kw, used, left: s.left }
    return used
  }
  function prepare(s, dt) {
    s.active = !s.error && (!s.paused || s.single)
    s.single = false
    if (!s.active) return
    s.time += dt * s.rate
    s.steps++
    for (const p of s.ps) {
      p.spent = 0
      p.ran = false
    }
    for (const t of s.children) {
      const q = s.ps.find((p) => p.child === t.id)
      if (q?.suspended) t.active = false
      else prepare(t, dt * s.rate)
    }
    io.begin?.(s)
  }
  function nativeUser(p, grant) {
    root.left = grant
    if ((p.state === 'sleep' && p.until <= root.time) || (p.state === 'recv' && p.queue.length))
      p.state = 'ready'
    try {
      while (root.left > 0) {
        if (root.irq) {
          const h = root.irq
          if (!live(proc(root, h.pid))) {
            root.irq = null
            continue
          }
          if (h.pid !== p.id) break
          h.pending ??= instruction(h)
          const n = Math.min(h.pending.cost, root.left)
          h.pending.cost -= n
          root.left -= n
          p.work += n
          p.spent += n
          if (h.pending.cost) break
          const a = h.pending.a
          h.pending = null
          execute(h, a, (...args) => trap(root, h, ...args))
          if (h.state === 'ended') throw Error('系统调用未返回')
        } else if (p.state === 'ready') user(root, p, root.left)
        else break
      }
    } catch (e) {
      root.irq = null
      finish(root, p, e)
    }
    return grant - root.left
  }
  function step() {
    prepare(root, DT)
    const tasks = root.ps.filter((p) => live(p) && !p.suspended)
    let left = root.budget
    const todo = tasks.length
    if (todo) root.cursor = (root.cursor + 1) % todo
    for (let i = 0; i < todo; i++) {
      const p = tasks[(i + root.cursor) % todo]
      const grant = Math.min(p.limit, Math.ceil(left / (todo - i)))
      let n = 0
      if (p.child) n = run(find(root, p.child), grant)
      else if (p.code) {
        n = nativeUser(p, grant)
        left -= n
        continue
      } else n = io.rootWork?.(root, p, grant) || 0
      p.spent = n
      p.work += n
      left -= n
    }
    root.stats = { grant: root.budget, left, used: root.budget - left, kernel: 0 }
    root.total += root.stats.used
    io.after?.()
  }
  return { root, parent, blocked, notify, fits, write, launch, send, finish, boot, create, attach, step }
}
