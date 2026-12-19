import { machine, engine, flat, find, proc, live, kernelPath, memory, used, DT } from './machine.js'
import { assemble, copy, size } from './vm.js'
import { guests } from './guests.js'
import { snapshot, restore } from './snapshots.js'
import { scene } from './scene.js'
import { initial, advance, sensors } from './flight.js'
import { sample, selection, tickHome } from './home.js'
import { language, tr } from './i18n.js'
export const scenePath = '/Demo/24.scene'
export const book = '/Demo/sample.sheet'
const englishSample = JSON.parse(sample)
Object.assign(englishSample.cells, {
  A1: 'Item',
  B1: 'Quantity',
  C1: 'Unit price',
  D1: 'Subtotal',
  A2: 'Item A',
  A3: 'Item B',
  A4: 'Item C',
})
const assets = {
  ...guests,
  [scenePath]: JSON.stringify(scene, null, 1),
}
const logZh = '/Documents/航站日志.txt'
const logEn = '/Documents/Flight log.txt'
const logs = {
  [logZh]: '潮汐桌面 · 24 号机\n从任务栏的「新建子系统」开始。',
  [logEn]: 'Tideland · Aircraft 24\nChoose New system on the taskbar to get started.',
}
function fixtures() {
  const path = language() === 'en' ? logEn : logZh
  return { ...assets, [path]: logs[path] }
}
// An edited or open log is a user document, even when it still has the original name.
export function localizeSampleLog(s) {
  const [from, to] = language() === 'en' ? [logZh, logEn] : [logEn, logZh]
  if (s.files[from] !== logs[from] || Object.hasOwn(s.files, to)) return false
  if (
    s.windows.some(
      (w) => w.path === from || w.path === to || (w.appId === 'files' && w.data.selected?.includes(from)),
    )
  )
    return false
  s.files[to] = logs[to]
  delete s.files[from]
  s.disk += size(to) + size(logs[to]) - size(from) - size(logs[from])
  return true
}
export const check = (s, id) => s?.windows.find((w) => w.id === id)
const sheets = (r) => r.windows.filter((w) => w.appId === 'spreadsheet')
export const title = {
  files: '文件管理器',
  spreadsheet: '电子表格',
  browser: '浏览器',
  widgets: '小组件',
  tasks: '进程管理器',
  editor: '程序编辑器',
  settings: '设置',
  systems: '系统树',
  system: '子系统',
  help: '使用指南',
  charts: '图表工作台',
  player: '飞行剧场',
  notifications: '通知中心',
  console: '程序输出',
  projection: '投送',
}
const native = (s, name, wid) => {
  const p = {
    name,
    id: ++s.pid,
    wid,
    limit: 3600,
    work: 0,
    spent: 0,
    mem: 256,
    v: {},
    queue: [],
    state: 'ready',
  }
  s.ps.push(p)
  return p
}
const clamp = (n, min, max) => Math.max(min, Math.min(max, Number(n) || 0))
const hash = (str) => {
  let h = 1
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619)
  return h >>> 0
}
export function runtime(ui = {}, saved = null) {
  const r = machine('outer', null, {
    ...fixtures(),
    [book]: sample,
    '/Demo/sample-en.sheet': JSON.stringify(englishSample),
  })
  r.name = '潮汐桌面'
  if (saved) {
    Object.assign(r, saved, { files: { ...saved.files }, disk: size(saved.files) })
    localizeSampleLog(r)
  }
  const sync = native(r, '桌面服务', null)
  const pending = [],
    subs = new Map()
  const m = engine(r, {
    fixtures,
    dirty: ui.dirty,
    notify: ui.notify,
    attach,
    begin,
    after,
    route,
    device,
    display,
    sense,
    control,
    cost,
    rootWork,
  })
  function charge(w, cost, fn) {
    pending.push({ wid: w?.id, cost: Math.max(1, Math.ceil(cost)), fn })
  }
  function rootWork(s, p, grant) {
    let n = 0
    for (const job of pending.slice()) {
      if ((job.wid ? job.wid === p.wid : p === sync) && grant > 0) {
        const k = Math.min(job.cost, grant)
        job.cost -= k
        n += k
        grant -= k
        if (!job.cost) {
          pending.splice(pending.indexOf(job), 1)
          try {
            job.fn()
          } catch (e) {
            m.notify(r, e.message)
          }
        }
      }
    }
    return n
  }
  function focus(s, w) {
    if (!w) return
    s.focus = w.id
    w.min = false
    w.z = ++s.z
  }
  function frame(s, appId, path, extra = {}) {
    const w = {
      id: s.id + ':w' + ++s.wid,
      appId,
      path,
      title: title[appId],
      data: {},
      min: false,
      max: false,
      ...extra,
    }
    s.windows.push(w)
    focus(s, w)
    return w
  }
  function attach(s, t, p) {
    const w = frame(s, 'system', '', { child: t.id, pid: p.id })
    p.wid = w.id
  }
  function stop(s, t) {
    const w = s.windows.find((w) => w.child === t.id)
    dismiss(s, w)
    s.children = s.children.filter((c) => c !== t)
    m.notify(s, '已停止 ' + t.id + ' 及后代')
  }
  function dismiss(s, w) {
    if (!w) return
    for (let i = pending.length - 1; i >= 0; i--) if (pending[i].wid === w.id) pending.splice(i, 1)
    if (w.appId === 'player') {
      const owner = proc(s, w.pid),
        other = s.windows.find(
          (q) => q !== w && q.appId === 'player' && q.data.scene?.key === w.data.scene?.key,
        )
      if (owner?.gpu > 24 * 1048576 && other)
        proc(s, other.pid).gpu += 24 * 1048576 + (w.data.scene.nodes?.length || 0) * 256
    }
    if (w.appId === 'projection') {
      const t = find(r, w.sourceSystemId),
        src = check(t, w.sourceWindowId)
      if (src) {
        const p = proc(t, src.pid)
        if (p) p.viewBytes = 0
      }
    }
    if (w.appId === 'spreadsheet') unpublish(w)
    subs.delete(w.id)
    s.windows = s.windows.filter((q) => q !== w)
    for (const p of s.ps.filter((p) => p.wid === w.id && live(p))) m.finish(s, p)
    if (s.focus === w.id) s.focus = s.windows.filter((w) => !w.min).sort((a, b) => b.z - a.z)[0]?.id || null
  }
  function open(s, appId, path, extra = {}) {
    path =
      path ?? ({ spreadsheet: book, files: '/Demo', editor: '/Demo/spin.td', player: scenePath }[appId] || '')
    const existing = s.windows.find((w) => w.appId === appId && w.path === path)
    if (existing && !['player', 'charts', 'console', 'projection', 'editor'].includes(appId)) {
      focus(s, existing)
      return existing
    }
    if (!Object.hasOwn(title, appId) || (!s.parentId && ['player', 'charts'].includes(appId)))
      throw Error('应用不在当前系统')
    const w = frame(s, appId, path, extra),
      d = w.data
    try {
      if (appId === 'editor') Object.assign(d, { text: s.files[path] ?? '', filename: path })
      if (appId === 'files') Object.assign(d, { selected: [], names: [] })
      if (appId === 'charts')
        Object.assign(d, {
          range: 'A1:D4',
          label: 'A',
          series: 'D',
          chartType: 'bar',
          connectionState: '未连接',
          version: -1,
          sourceTitle: '',
          points: [],
        })
      if (appId === 'player') loadScene(s, w, path)
      const name = appId === 'player' ? '时序' : title[appId]
      if (!s.parentId) w.pid = native(s, name, w.id).id
      else {
        const launch = (app, n, v) => m.launch(s, '/System/' + app + '.td', n, v, w.id)
        const p = launch(appId, name, {})
        w.pid = p.id
        if (appId === 'charts') d.receiver = launch('receive', '选区接收', { chart: w.pid }).id
        if (appId === 'player') {
          p.v.body = d.body = launch('body', '飞行场景', {}).id
          p.v.fx = d.fx = launch('effects', '环境特效', {}).id
          p.gpu = gpu(s, w)
        }
      }
      return w
    } catch (e) {
      dismiss(s, w)
      m.notify(s, e.message)
      return null
    }
  }
  function gpu(s, w) {
    const d = w.data,
      shared = s.windows.some((q) => q !== w && q.appId === 'player' && q.data.scene?.key === d.scene.key)
    const n = 2 * 1048576 + size(d.scene) + (shared ? 0 : 24 * 1048576 + (d.scene.nodes?.length || 0) * 256)
    if (!m.fits(s, n)) throw Error('三维资源超出内存配额')
    return n
  }
  function loadScene(s, w, path) {
    const text = s.files[path],
      o = JSON.parse(text)
    if (!Array.isArray(o.nodes) || o.nodes.length > 6000) throw Error('场景节点无效')
    o.key = hash(text)
    const d = w.data
    Object.assign(d, {
      scene: o,
      state: initial(o),
      position: 0,
      frameTime: 0,
      fxTime: 0,
      duration: clamp(o.duration || 15, 0.1, 600),
      rate: 1,
      playing: false,
      loop: false,
      camera: { mode: 'show', az: 0, el: 0.3, zoom: 1 },
      wind: 0,
      heading: 0,
      fault: -1,
      selection: '',
      events: o.events || [],
      serial: 0,
      live: false,
      last: s.time,
      request: true,
      epoch: (d.epoch || 0) + 1,
    })
    w.path = path
  }
  function begin(s) {
    if (s === r) {
      tickHome(s, { notify: (t) => m.notify(s, t) })
      return
    }
    while (s.input.length && s.wm && live(proc(s, s.wm))) {
      if (m.send(s, s.wm, s.input[0]) !== true) break
      s.input.shift()
    }
    for (const w of s.windows) {
      const p = proc(s, w.pid),
        d = w.data
      if (!live(p)) continue
      if (w.appId === 'player' && (d.playing || d.request) && !p.suspended && !d.ticking) {
        if (m.send(s, w.pid, { action: 'tick' }) === true) d.ticking = true
      }
      if (w.appId === 'charts') {
        const sub = subs.get(w.id)
        if (sub && sub.q.length && m.send(s, d.receiver, sub.q[0]) === true) sub.q.shift()
        if (d.progress < 1 && !p.suspended && !p.queue.length) m.send(s, w.pid, { action: 'animate' })
      }
    }
  }
  function after() {
    for (const s of flat(r)) {
      if (m.blocked(s)) continue
      for (const w of [...s.windows]) {
        if (w.appId === 'projection') {
          const t = find(r, w.sourceSystemId),
            source = check(t, w.sourceWindowId)
          if (!source || source.appId !== w.sourceAppId || !live(proc(t, source.pid))) {
            dismiss(s, w)
            m.notify(s, '投送来源已关闭')
            continue
          }
          if (!w.data.frame) transfer(t, source, w)
        }
      }
    }
    for (const [id, sub] of subs) if (!check(find(r, sub.id), id)) subs.delete(id)
  }
  function project(s, w, target) {
    if (!['charts', 'player'].includes(w.appId)) return
    for (let t = m.parent(s); t; t = m.parent(t)) {
      const existing = t.windows.find((v) => v.sourceWindowId === w.id)
      if (existing) {
        focus(t, existing)
        return
      }
    }
    const t = find(r, target)
    if (!t || !find(t, s.id) || s === t) return
    const p = proc(s, w.pid),
      bytes = size(w.data)
    if (!m.fits(s, bytes)) return m.notify(s, '内存配额不足')
    p.viewBytes = bytes
    const v = open(t, 'projection', '', {
      sourceSystemId: s.id,
      sourceWindowId: w.id,
      sourceAppId: w.appId,
      title: '投送 · ' + title[w.appId] + '   /   ' + s.id,
    })
    if (v) transfer(s, w, v)
  }
  function transfer(s, w, v) {
    const d = w.data
    if (w.appId === 'player') {
      const { scene, events, ...meta } = d
      const resource = v.data.frame?.scene
      v.data.frame = { ...copy(meta), scene: resource?.key === scene.key ? resource : copy(scene) }
    } else v.data.frame = copy(d)
    v.data.path = w.path
    v.data.frame.paths = Object.keys(s.files).filter((path) => path.endsWith('.scene'))
  }
  function broadcast(s, w) {
    if (!['player', 'charts'].includes(w.appId)) return
    for (let t = m.parent(s); t; t = m.parent(t))
      for (const v of t.windows) if (v.sourceWindowId === w.id) transfer(s, w, v)
  }
  function route(s, e) {
    const h = e.hit
    if (!h) return false
    const w = check(s, h.wid)
    if (h.wid && !w) return false
    if (e.raise && w && e.type !== 'move' && h.role !== 'taskbar-item') focus(s, w)
    if (h.app && w) {
      if (w.appId === 'projection') {
        const t = find(r, w.sourceSystemId),
          q = check(t, w.sourceWindowId)
        if (q && !m.blocked(t)) return m.send(t, q.pid, { ...h.payload, action: h.role })
      } else if (s.parentId) return m.send(s, w.pid, { ...h.payload, action: h.role })
    }
    ui.event?.(s, w, { ...h.payload, action: h.role })
    return true
  }
  function input(s, e) {
    if (!s || m.blocked(s)) return
    if (s === r) route(s, { ...e, hit: e.hits[0], raise: true })
    else if (s.input.length < 512) s.input.push(copy(e))
  }
  function save(s, path, text, w) {
    if (s === r) {
      charge(w, size(text) / 96, () => {
        if (m.write(s, path, text)) savedFile(s, w, path)
      })
      return
    }
    m.launch(s, '/System/save.td', '文件写入', { path, text }, w?.id)
  }
  function savedFile(s, w, path) {
    if (w?.appId === 'editor') {
      w.path = path
      w.data.dirty = false
      if (path === '/System/compiler.td') {
        const next = assemble(s.files[path], s.assembler)
        s.assembler = assemble(s.files[path], next)
      }
    }
    m.notify(s, '已保存 · ' + path)
    for (const q of s.windows) if (q.appId === 'files' && s.parentId) m.send(s, q.pid, { action: 'refresh' })
  }
  function cost(s, p, a) {
    const d = check(s, p?.wid)?.data
    if (!d) return 0
    const [op, , kind, arg] = a
    if (op === 'submit' && a[1] === 'scene')
      return size(s.files[a[2]]) / 48 + Math.max(0, Number(a[3]) || 0) * 120
    if (kind === 'integrate')
      return (
        4 +
        Math.ceil(Math.abs(arg.t - d.frameTime) * 120) *
          (2 + Math.ceil((d.scene.colliders?.length || 0) / 10))
      )
    if (op === 'submit' && a[1] === 'pose')
      return Math.ceil(size(d.state) / 48) + (d.scene.nodes?.length || 0) / 8
    if (op === 'submit' && a[1] === 'particles') return 14
    if (op === 'submit' && a[1] === 'chart') return 4 + size(d.build) / 48
    if (op === 'sense') return 12
    if (op === 'device' && kind === 'event' && arg?.action === 'project-target') return size(d) / 96
    return 2
  }
  function device(s, p, kind, arg, b) {
    const w = check(s, p?.wid),
      d = w?.data
    if (kind === 'saved') {
      if (arg === true) savedFile(s, w, b)
      return
    }
    if (!w || w.appId === 'console') return
    switch (kind) {
      case 'event': {
        if (arg.action === 'refresh') break
        if (arg.action === 'window-project') {
          w.projecting = true
          return
        }
        if (arg.action === 'project-target') {
          w.projecting = false
          project(s, w, arg.target)
          return
        }
        if (w.appId === 'charts') chartEvent(s, w, arg)
        else if (w.appId === 'player') playEvent(s, w, arg)
        else ui.event?.(s, w, arg)
        broadcast(s, w)
        break
      }
      case 'path':
        return w.path
      case 'axes':
        d.build = []
        break
      case 'point':
        if (!d.build[arg - 1]) d.build[arg - 1] = []
        d.build[arg - 1].push(Number.isFinite(b) ? b : null)
        break
      case 'transport':
        return { playing: d.playing, rate: d.rate, last: d.last, position: d.position }
      case 'time': {
        d.ticking = false
        if (!d.playing && !d.request) return null
        d.request = false
        if (d.playing) d.position = Math.max(d.position, Number(b) || 0)
        d.last = arg
        if (d.position >= d.duration - 1e-8) {
          if (d.loop && !d.live) d.position %= d.duration
          else {
            d.position = d.duration
            d.playing = false
            d.live = false
          }
        }
        return { t: d.position, epoch: d.epoch }
      }
      case 'integrate':
        if (arg.epoch === d.epoch) d.next = advance(d.scene, copy(d.state), arg.t, d.events)
        break
    }
  }
  function display(s, p, kind, arg, at) {
    const w = check(s, p.wid)
    if (!w || w.appId === 'console') {
      if (kind === 'scene' && w) {
        const resource = JSON.parse(s.files[arg])
        resource.key = hash(s.files[arg])
        if (!Array.isArray(resource.nodes)) throw Error('场景节点无效')
        if (!p.gpu) {
          if (!m.fits(s, 26 * 1048576)) throw Error('三维资源超出内存配额')
          p.gpu = 26 * 1048576
        }
        p.picture = {
          kind,
          scene: resource,
          state: advance(resource, initial(resource), clamp(at, 0, resource.duration || 15)),
        }
      } else p.picture = { kind, arg: copy(arg) }
      return
    }
    const d = w.data
    if (kind === 'layout') {
      w.layout = arg
      return
    }
    if (kind === 'toolbar') {
      d.tools = String(arg).split(/ +/)
      return
    }
    if (kind === 'files') {
      d.names = arg.sort()
      if (p.v.order === 'descending') d.names.reverse()
      return
    }
    if (kind === 'chart') {
      if (d.token !== arg.token || arg.version < d.version) return
      d.from = d.points
      d.points = d.build
      d.labels = arg.labels
      d.legend = arg.legend
      d.version = arg.version
      d.start = s.time
      d.progress = 0
      d.build = []
    } else if (kind === 'pose' && arg.epoch === d.epoch && d.next) {
      d.state = d.next
      delete d.next
      d.frameTime = arg.t
      d.serial++
    } else if (kind === 'particles' && arg.epoch === d.epoch) d.fxTime = arg.t
    else return
    broadcast(s, w)
  }
  function packet(sub, w) {
    const rows = selection(w, sub.range)
    const start = sub.range.trim().toUpperCase().charCodeAt(0)
    const col = (c) => c.trim().toUpperCase().charCodeAt(0) - start
    const label = col(sub.label),
      columns = sub.series
        .split(/[,， ]+/)
        .filter(Boolean)
        .map(col)
    if (
      !columns.length ||
      [label, ...columns].some((i) => !Number.isInteger(i) || i < 0 || i >= rows[0].length) ||
      rows.length < 2
    )
      throw Error('列超出选区或缺少数据行')
    return {
      action: 'packet',
      rows,
      columns,
      labels: rows.slice(1).map((row) => row[label]),
      legend: columns.map((i) => rows[0][i]),
      token: sub.token,
      version: w.data.version,
    }
  }
  function publish(w) {
    for (const sub of subs.values()) if (sub.book === w.id) sub.q.push(packet(sub, w))
  }
  function unpublish(w) {
    for (const [id, sub] of subs)
      if (sub.book === w.id) {
        const s = find(r, sub.id),
          q = check(s, id)
        if (q) {
          q.data.connectionState = '数据源已关闭'
          q.data.token = null
          broadcast(s, q)
        }
        subs.delete(id)
      }
  }
  function chartEvent(s, w, e) {
    const d = w.data
    if (e.action === 'chart-connect') {
      try {
        const b = sheets(r).find((b) => b.id === e.source) || sheets(r)[0]
        if (!b) throw Error('请先打开根桌面的电子表格')
        const sub = {
          id: s.id,
          book: b.id,
          range: e.range,
          label: e.label,
          series: e.series,
          token: w.id + '@' + s.steps,
          q: [],
        }
        sub.q.push(packet(sub, b))
        subs.set(w.id, sub)
        Object.assign(d, {
          ...e,
          source: b.id,
          sourceTitle: b.path,
          connectionState: '实时连接',
          token: sub.token,
          offline: false,
          version: -1,
        })
      } catch (err) {
        m.notify(s, err.message)
      }
    } else if (e.action === 'chart-disconnect') {
      subs.delete(w.id)
      d.connectionState = '已断开'
      d.token = null
    } else if (e.action === 'chart-type') d.chartType = e.value
    else if (e.action === 'chart-select') d.selected = e.value
    else if (e.action === 'animate') d.progress = clamp((s.time - d.start) / 0.32, 0, 1)
  }
  function clock(s, d) {
    return clamp(d.position + (d.playing ? (s.time - d.last) * d.rate : 0), 0, d.duration)
  }
  function sense(s, p) {
    const d = check(s, p.wid)?.data
    if (!d?.live || !d.playing || p.id !== d.controller) return null
    return sensors(d.scene, d.state)
  }
  function control(s, p, u) {
    const d = check(s, p.wid)?.data
    if (!d?.live || !d.playing || p.id !== d.controller) return
    const t = clock(s, d)
    if (t >= d.duration - 1e-8) return
    d.interval = t - (d.lastControl || 0)
    d.lastControl = t
    d.events.push({ t, ...u })
  }
  function playEvent(s, w, e) {
    const d = w.data,
      setTime = (t) => {
        d.position = clamp(t, 0, d.duration)
        d.last = s.time
        d.epoch++
        d.request = true
      }
    switch (e.action) {
      case 'player-open':
        if (live(proc(s, d.controller))) m.finish(s, proc(s, d.controller))
        loadScene(s, w, e.value)
        break
      case 'player-play':
        if (d.frameTime >= d.duration - 1e-8) setTime(0)
        if (!d.playing) d.last = s.time
        d.playing = true
        break
      case 'player-pause':
        d.playing = false
        setTime(d.frameTime)
        break
      case 'player-stop':
        d.playing = false
        d.live = false
        setTime(0)
        break
      case 'player-seek':
      case 'player-time':
        d.live = false
        setTime(e.value)
        break
      case 'player-step':
        d.playing = false
        setTime(d.frameTime + 1 / (d.scene.fps || 30))
        break
      case 'player-loop':
        d.loop = !d.loop
        break
      case 'player-rate':
        d.position = clock(s, d)
        d.last = s.time
        d.rate = clamp(e.value, 0.1, 8)
        break
      case 'player-camera':
        d.camera.mode = e.value
        break
      case 'orbit':
        Object.assign(d.camera, e.value, { mode: 'free' })
        break
      case 'pick':
        d.selection = e.value.name + ' · ' + e.value.damage
        if (d.live && Number.isFinite(e.value.heading)) {
          d.heading = e.value.heading
          d.events.push({ t: clock(s, d), heading: d.heading })
        }
        break
      case 'rehearsal-controller':
        open(s, 'editor', '/System/control.td')
        break
      case 'rehearsal-start':
      case 'continue': {
        const t = e.action === 'continue' ? d.frameTime : 0
        if (live(proc(s, d.controller))) m.finish(s, proc(s, d.controller))
        d.controller = m.launch(s, '/System/control.td', '飞控', {}, w.id).id
        d.events = d.events.filter((x) => x.t < t)
        d.events.push({ t, wind: d.wind, heading: d.heading, fault: d.fault })
        d.live = true
        d.playing = true
        d.lastControl = t
        d.state = advance(d.scene, initial(d.scene), t, d.events)
        setTime(t)
        break
      }
      case 'rehearsal-wind':
      case 'rehearsal-heading':
      case 'rehearsal-fault': {
        const key = e.action.split('-')[1]
        d[key] = Number(e.value)
        if (d.live) d.events.push({ t: clock(s, d), [key]: d[key] })
        break
      }
      case 'record':
        save(
          s,
          '/Documents/' + tr('飞行') + '-' + s.steps + '.scene',
          JSON.stringify({ ...d.scene, events: d.events }),
          w,
        )
        break
      case 'rehearsal':
        d.panel = !d.panel
        break
    }
  }
  function capture(s, t) {
    const data = snapshot(s, t)
    save(s, '/Snapshots/' + t.id + '-' + s.steps + '.snap', data, null)
  }
  function load(s, path, fork) {
    const t = restore(m, s, s.files[path], fork)
    for (const c of flat(t))
      for (const w of c.windows) {
        subs.delete(w.id)
        broadcast(c, w)
      }
    m.notify(s, (fork ? '已分叉 · ' : '已恢复 · ') + t.id)
    return t
  }
  return {
    ...m,
    charge,
    focus,
    open,
    dismiss,
    stop,
    input,
    save,
    project,
    publish,
    unpublish,
    capture,
    load,
    subs,
    playEvent,
    chartEvent,
    route,
  }
}
