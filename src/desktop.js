import { language, notificationText, setLanguage, systemName, watch, tr } from './i18n.js'
import { runtime, book, title, check, scenePath, localizeSampleLog } from './runtime.js'
import { proc, live, find, flat, kernelPath, DT } from './machine.js'
import { assemble, size, copy } from './vm.js'
import { id, btn as B, h, icon, val, target, kind, fileAttr } from './art.js'
import { mount, sysButtons } from './views.js'
import { beforeClose } from './home.js'
import { pick } from './render.js'
let m,
  r,
  db,
  changed = false,
  drag = null,
  clips = null
const host = document.querySelector('#root'),
  desks = new Map(),
  frames = new Map()
let saveTimer
const dirty = () => {
  changed = true
  clearTimeout(saveTimer)
  saveTimer = setTimeout(persist, 90)
}
const openDB = () =>
  new Promise((ok, bad) => {
    const req = indexedDB.open('tideland-desktop-v1', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('disk')
    req.onerror = () => bad(req.error)
    req.onsuccess = () => {
      db = req.result
      const get = db.transaction('disk').objectStore('disk').get('root')
      get.onsuccess = () => ok(get.result)
      get.onerror = () => bad(get.error)
    }
  })
function persist() {
  if (!db || !changed) return
  const { name, settings, files, home, dnd, clipboard, trash, serial } = r
  const tx = db.transaction('disk', 'readwrite')
  tx.objectStore('disk').put({ name, settings, files, home, dnd, clipboard, trash, serial }, 'root')
  tx.onabort = () => m.notify(r, '本机保存失败 · 数据目录或磁盘空间不足')
  changed = false
  return new Promise((ok) => {
    tx.oncomplete = ok
    tx.onerror = ok
  })
}
function toast(s, text) {
  if (!s.dnd) s.toast = { text, until: s.time + 2.8 }
}
function initialize(data) {
  for (const v of frames.values()) v.app?.destroy?.()
  desks.clear()
  frames.clear()
  host.replaceChildren()
  drag = clips = null
  const requested = new URLSearchParams(location.search).get('lang')
  const fallback = data?.settings?.lang ?? (window.desktop ? 'zh' : 'en')
  setLanguage(['zh', 'en'].includes(requested) ? requested : fallback)
  m = runtime({ event, dirty, notify: toast }, data)
  r = m.root
  render()
}
const api = (s, w) => ({
  icon,
  focus: (q) => m.focus(s, q),
  open: (a, p) => m.open(s, a, p),
  close: (q) => m.dismiss(s, q),
  charge: m.charge,
  publish: m.publish,
  unpublish: m.unpublish,
  notify: (text) => m.notify(s, text),
  dirty,
  write: (p, v) => m.write(s, p, v),
})
const wapps = (s) =>
  s.parentId
    ? ['files', 'player', 'charts', 'systems', 'editor', 'tasks', 'settings', 'help']
    : ['files', 'spreadsheet', 'browser', 'systems', 'editor', 'tasks', 'widgets', 'settings', 'help']
const btns = (s, start = false) =>
  wapps(s)
    .map((app) =>
      B(
        start ? 'launch-' + app : 'desktop-icon',
        icon(app) + '<span>' + title[app] + '</span>',
        'data-app-id="' + app + '"',
      ),
    )
    .join('')
const same = (el, html) => {
  if (el.mark !== html) {
    el.innerHTML = html
    el.mark = html
    return true
  }
}
function stamp(el, s, w) {
  for (const a of el.querySelectorAll('[data-testid]:not([data-system-id])')) {
    a.dataset.systemId = s.id
    if (w) a.dataset.windowId = w.id
    if (!a.hasAttribute('aria-label'))
      a.setAttribute('aria-label', a.title || a.textContent.trim().slice(0, 32) || a.dataset.testid)
  }
}
function makeDesk(s, container) {
  const el = document.createElement('div')
  el.className = 'desk'
  el.dataset.systemId = s.id
  el.dataset.testid = 'os-desktop'
  el.innerHTML =
    '<div class="paper"></div><div class="deskclock"></div><div class="shortcuts">' +
    btns(s) +
    '</div><div class="surface"></div><div class="dock">' +
    B('start-toggle', icon('start'), 'title="开始"') +
    ['files', s.parentId ? 'charts' : 'spreadsheet', s.parentId ? 'player' : 'browser', 'systems']
      .map((a) => B('pin-' + a, icon(a), 'title="' + title[a] + '"'))
      .join('') +
    B('system-new', '<strong>＋</strong><span>新建子系统</span>', 'title="新建子系统"', 'addOS') +
    '<div class="running"></div><div class="tray">' +
    (s.parentId
      ? ''
      : B(
          'language-toggle',
          language() === 'zh' ? 'EN' : '中文',
          'translate="no" title="English / 简体中文"',
        ) + B('widgets-toggle', icon('widgets'), 'title="小组件"')) +
    '<span class="identity"></span>' +
    B('notifications-toggle', icon('notifications'), 'title="通知中心"') +
    '</div></div><div class="popup"></div><div class="snack" translate="no"></div><div class="dialog"></div>'
  container.append(el)
  const q = (k) => el.querySelector('.' + k)
  const o = {
    el,
    wall: q('paper'),
    dock: q('dock'),
    clock: q('deskclock'),
    icons: q('shortcuts'),
    surface: q('surface'),
    running: q('running'),
    tray: q('identity'),
    popup: q('popup'),
    toast: q('snack'),
    modal: q('dialog'),
  }
  desks.set(s, o)
  stamp(el, s)
  return o
}
function layout(s, w, box) {
  const W = box.clientWidth,
    H = box.clientHeight,
    a = w.appId
  const [pw, ph] = {
    tasks: [920, 534],
    systems: [730, 520],
    editor: [768, 540],
    files: [704, 470],
    spreadsheet: [840, 555],
    widgets: [660, 560],
    notifications: [390, 452],
    settings: [556, 514],
    charts: [745, 470],
    browser: [1120, 680],
    console: [470, 300],
    help: [745, 575],
    projection: w.sourceAppId === 'player' ? [1024, 640] : [770, 488],
  }[a] || [W, H]
  const big = ['player', 'system'].includes(a)
  const width = Math.min(W - 12, big ? Math.max(W * 0.77, W - 110) : pw),
    height = Math.min(H - 10, big ? H - 22 : ph)
  if (!w.rect)
    w.rect = {
      x: big ? W - width - 12 : Math.max(4, (W - width) / 2 + ((s.wid % 3) - 1) * 18),
      y: big ? 11 : Math.max(5, (H - height) / 2 + ((s.wid % 3) - 1) * 13),
      width,
      height,
    }
  const q = w.max
    ? { x: 0, y: 0, width: W, height: H }
    : w.snap
      ? { x: w.snap === 'right' ? W / 2 : 0, y: 0, width: W / 2, height: H }
      : w.rect
  const ww = Math.min(W, q.width),
    hh = Math.min(H, q.height)
  return {
    x: Math.max(0, Math.min(W - ww, q.x)),
    y: Math.max(0, Math.min(H - hh, q.y)),
    width: ww,
    height: hh,
  }
}
function makeFrame(s, w, box) {
  const el = document.createElement('section')
  Object.assign(el.dataset, { testid: 'app-window', appId: w.appId, systemId: s.id, windowId: w.id })
  if (w.sourceSystemId)
    for (const k of ['sourceSystemId', 'sourceWindowId', 'sourceAppId']) el.dataset[k] = w[k]
  el.className = 'win'
  el.innerHTML =
    '<header ' +
    id('window-titlebar') +
    '>' +
    icon(w.sourceAppId || w.appId) +
    '<b></b><div class="sysBtns"></div>' +
    B('window-minimize', '─', 'title="最小化"') +
    B('window-maximize', '□', 'title="最大化 / 还原"') +
    B('window-close', '×', 'title="关闭"') +
    '</header><div class="content"></div><div class="shade"></div><div class="targets"></div>' +
    ['se', 'e', 's', 'w', 'n', 'nw', 'ne', 'sw']
      .map(
        (a, i) =>
          '<div class="grip ' + a + '" ' + id(i ? 'resize-' + a : 'window-resize', val(a)) + '></div>',
      )
      .join('')
  const q = (x) => el.querySelector(x),
    o = {
      el,
      header: q('header'),
      label: q('b'),
      buttons: q('.sysBtns'),
      body: q('.content'),
      shade: q('.shade'),
      targets: q('.targets'),
    }
  box.append(el)
  frames.set(w, o)
  if (!w.child) o.app = mount(o.body, w, s, m, api(s, w))
  stamp(el, s, w)
  return o
}
function renderDesk(s, parent) {
  const o = desks.get(s) || makeDesk(s, parent)
  if (o.el.parentElement !== parent) parent.append(o.el)
  const scale = s.settings.scale
  const lang = language()
  if (s === r) same(o.dock.querySelector('[data-act=language-toggle]'), lang === 'zh' ? 'EN' : '中文')
  o.el.style.zoom = scale
  o.el.style.setProperty('--accent', s.settings.accent)
  o.wall.className = 'paper wall' + s.settings.wall
  const t = new Date(s.epoch + s.time * 1000),
    time = t.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
  same(
    o.clock,
    '<strong>' +
      time +
      '</strong><span>' +
      t.toLocaleDateString(lang === 'en' ? 'en-AU' : 'zh-CN', {
        month: 'long',
        day: 'numeric',
        weekday: 'long',
      }) +
      '</span><small>' +
      '<bdi translate="no">' +
      h(systemName(s)) +
      '</bdi>' +
      '　/　' +
      s.id +
      (s === r && !window.desktop ? '　网页预览' : '') +
      '</small>',
  )
  o.tray.textContent = s === r ? 'outer　' + time : s.id + '　' + s.time.toFixed(1) + ' s'
  for (const a of o.icons.children) a.classList.toggle('chosen', s.selected === a.dataset.appId)
  same(
    o.running,
    s.windows
      .map((w) =>
        B(
          'taskbar-item',
          icon(w.sourceAppId || w.appId) + '<span>' + h(w.child || w.title) + '</span>',
          'data-window-id="' + h(w.id) + '" title="' + h(w.child || w.title) + '"',
          s.focus === w.id && !w.min ? 'on' : '',
        ),
      )
      .join(''),
  )
  stamp(o.running, s)
  if (s.menu === 'start') {
    if (o.popup.mode !== 'start' || o.popup.lang !== lang) {
      o.popup.lang = lang
      o.popup.innerHTML =
        '<div class="startList" ' +
        id('start-menu') +
        '><h3 translate="no">' +
        h(systemName(s)) +
        '　·　' +
        s.id +
        '</h3><input placeholder="搜索应用" aria-label="搜索应用"><div>' +
        btns(s, true) +
        '</div></div>'
      o.popup.querySelector('input').oninput = (e) => {
        for (const b of o.popup.querySelectorAll('button'))
          b.hidden = !b.textContent.toLowerCase().includes(e.target.value.toLowerCase())
      }
      stamp(o.popup, s)
    }
  } else if (s.menu === 'context') {
    o.popup.innerHTML =
      '<div class="context" style="left:' +
      s.mx +
      'px;top:' +
      s.my +
      'px">' +
      (s.contextWindow
        ? B('ctx-open', '打开') + B('ctx-copy', '复制') + B('ctx-delete', '移到回收站')
        : B('pin-settings', '个性化') + B('pin-tasks', '进程管理器') + B('pin-help', '使用指南')) +
      '</div>'
    stamp(o.popup, s)
  } else if (o.popup.mode) o.popup.replaceChildren()
  o.popup.mode = s.menu
  same(o.toast, s.toast?.until > s.time ? h(notificationText(s.toast.text)) : '')
  if (s.dialog) {
    const a = s.dialog
    if (
      same(
        o.modal,
        '<section><h3>' +
          (a.action?.action === 'overwrite'
            ? '已存在 <span translate="no">' + h(a.title) + '</span>，覆盖文件？'
            : h(a.title)) +
          '</h3>' +
          (a.value != null ? '<input aria-label="名称" value="' + h(a.value) + '">' : '') +
          '<div>' +
          B('cancel', '取消') +
          B('confirm', '确定', '', 'primary') +
          '</div></section>',
      )
    ) {
      stamp(o.modal, s)
      o.modal.querySelector('input')?.select()
    }
  } else same(o.modal, '')
  for (const w of s.windows) {
    const v = frames.get(w) || makeFrame(s, w, o.surface)
    const q = layout(s, w, o.surface)
    Object.assign(v.el.style, {
      left: q.x + 'px',
      top: q.y + 'px',
      width: q.width + 'px',
      height: q.height + 'px',
      zIndex: w.z,
      display: w.min ? 'none' : '',
    })
    v.el.classList.toggle('active', s.focus === w.id)
    v.el.classList.toggle('full', !!w.max)
    const child = w.child && find(s, w.child),
      src = w.sourceSystemId && find(r, w.sourceSystemId)
    same(
      v.label,
      child
        ? '<span translate="no">' +
            h(child.name) +
            '</span>　' +
            (child.error ? '内核错误' : child.paused ? '暂停' : '● 运行中')
        : h(w.title + (w.data.dirty ? ' ●' : '')),
    )
    if (child) {
      if (v.buttons.querySelector(':focus') == null) same(v.buttons, sysButtons(child))
      stamp(v.buttons, s, w)
      renderDesk(child, v.body)
    } else {
      try {
        v.app?.update?.()
      } catch (e) {
        if (v.error !== e.message) {
          console.error(e)
          v.error = e.message
          m.notify(s, e.message)
        }
      }
      stamp(v.body, s, w)
    }
    const stop = child || src ? m.blocked(child || src) : null
    const fail = proc(s, w.pid)
    same(
      v.shade,
      stop
        ? stop.error
          ? '<b data-testid="kernel-error">内核错误 · ' + h(stop.error) + '</b>'
          : h(stop.id) + ' 已暂停'
        : fail?.suspended
          ? '进程已挂起'
          : fail?.error
            ? h(fail.error)
            : '',
    )
    if (w.projecting) {
      const a = []
      for (let t = m.parent(s); t; t = m.parent(t))
        a.push(
          B('project-target', '↗　' + h(systemName(t)) + '　/　' + t.id, target(t.id) + ' translate="no"'),
        )
      same(v.targets, a.join('') + B('cancel-project', '取消'))
      stamp(v.targets, s, w)
    } else same(v.targets, '')
  }
}
function render() {
  const nodes = flat(r),
    wins = new Set(nodes.flatMap((s) => s.windows))
  for (const [w, v] of frames)
    if (!wins.has(w)) {
      v.app?.destroy?.()
      v.el.remove()
      frames.delete(w)
    }
  for (const [s, v] of desks)
    if (!nodes.includes(s)) {
      v.el.remove()
      desks.delete(s)
    }
  renderDesk(r, host)
}
function confirmAction(s, text, action, value) {
  s.dialog = { title: text, action, value }
}
function runProgram(s, w, path, name) {
  const p = m.launch(s, path, name)
  const q = m.open(s, 'console', '', { title: '输出 · ' + p.name, data: { pid: p.id } })
  if (q) {
    p.wid = q.id
    q.data.pid = p.id
  }
}
function showFile(s, w, p, edit = false) {
  if (s.files[p] === null) {
    w.path = p
    w.data.selected = []
    return
  }
  const type = kind(p)
  if (edit || type === 'editor' || (s.parentId && type === 'spreadsheet')) m.open(s, 'editor', p)
  else if (type === 'player' && !s.parentId) m.notify(s, '把场景拖进子系统的文件管理器播放')
  else if (type === 'systems') m.open(s, 'systems')
  else m.open(s, type, p)
}
function download(s, path) {
  if (typeof s.files[path] !== 'string') return
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([s.files[path]], { type: 'text/plain;charset=utf-8' }))
  a.download = path.split('/').pop()
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1500)
}
function paste(s, w, files, overwrite = false) {
  if (!files?.length) return
  for (const { path, text, cut } of files) {
    const dest = w.path + '/' + path.split('/').pop()
    if (!overwrite && Object.hasOwn(s.files, dest)) {
      confirmAction(s, dest, { action: 'overwrite', wid: w.id, files })
      return
    }
    if (text === null) {
      m.notify(s, '请逐个复制目录内文件')
      continue
    }
    if (cut && path === dest) continue
    if (cut && m.write(s, dest, text)) m.write(s, path, null, true)
    else if (!cut) m.save(s, dest, text, w)
  }
}
function fileEvent(s, w, e) {
  const d = w.data,
    a = e.action.slice(6),
    p = e.path || d.selected[0]
  if (a === 'item') {
    d.selected = e.ctrl
      ? d.selected.includes(p)
        ? d.selected.filter((k) => k !== p)
        : [...d.selected, p]
      : [p]
    if (e.double) showFile(s, w, p)
  } else if (a === 'nav' || a === 'path' || a === 'up') {
    const dest = a === 'nav' ? p : a === 'up' ? w.path.slice(0, w.path.lastIndexOf('/')) : e.value
    if (!dest || s.files[dest] === null) {
      w.path = dest
      d.selected = []
    } else m.notify(s, '目录不存在')
  } else if (a === 'new-file' || a === 'new-folder' || a === 'rename') {
    if (a === 'rename' && !p) return
    confirmAction(
      s,
      a === 'rename' ? '重命名' : '输入名称',
      { action: 'create', wid: w.id, type: a, path: p },
      a === 'rename' ? p.split('/').pop() : tr(a === 'new-folder' ? '新目录' : '新文件.td'),
    )
  } else if (a === 'paste')
    paste(
      s,
      w,
      clips?.map((f) => ({ ...f, cut: f.cut && f.systemId === s.id })),
    )
  else if (!p) m.notify(s, '请先选择文件')
  else if (a === 'open' || a === 'edit') showFile(s, w, p, a === 'edit')
  else if (a === 'copy' || a === 'cut') {
    clips = d.selected.map((path) => ({ path, text: s.files[path], cut: a === 'cut', systemId: s.id }))
    m.notify(s, '已复制 ' + clips.length + ' 项')
  } else if (a === 'delete' || a === 'recover') {
    s.trash ??= {}
    for (const x of d.selected) {
      const to = a === 'delete' ? '/Trash/' + x.split('/').pop() : s.trash[x]
      if (!to || Object.hasOwn(s.files, to)) continue
      if (m.write(s, to, s.files[x])) {
        if (a === 'delete') s.trash[to] = x
        m.write(s, x, null, true)
        m.notify(s, a === 'delete' ? '已移入回收站' : '已还原')
      }
    }
    d.selected = []
  }
}
function startApp(s, app) {
  return m.open(
    s,
    app,
    app === 'spreadsheet' && language() === 'en' && s.files['/Demo/sample-en.sheet']
      ? '/Demo/sample-en.sheet'
      : undefined,
  )
}
function event(s, w, e) {
  try {
    const a = e.action,
      t = e.target && find(s, e.target),
      p = w && proc(s, w.pid),
      d = w?.data
    if (a !== 'start-toggle') s.menu = null
    if (a === 'desktop-icon') {
      s.selected = e.app
      if (e.double) startApp(s, e.app)
      return
    }
    if (a.startsWith('launch-') || a.startsWith('pin-')) {
      startApp(s, a.split('-')[1])
      return
    }
    if (a.startsWith('files-') && w) return fileEvent(s, w, e)
    if (a.startsWith('ctx-')) {
      const q = check(s, s.contextWindow)
      if (q) fileEvent(s, q, { action: 'files-' + a.slice(4) })
      return
    }
    if (a === 'language-toggle') {
      r.settings.lang = language() === 'zh' ? 'en' : 'zh'
      setLanguage(r.settings.lang)
      for (const desk of flat(r)) {
        if (!localizeSampleLog(desk) || !desk.parentId) continue
        for (const win of desk.windows)
          if (win.appId === 'files') m.send(desk, win.pid, { action: 'refresh' })
      }
      const url = new URL(location.href)
      if (url.searchParams.has('lang') && !window.desktop) {
        url.searchParams.set('lang', r.settings.lang)
        history.replaceState(null, '', url)
      }
      dirty()
      persist()
    }
    if (a === 'background') {
      s.selected = null
      s.focus = null
    }
    if (a === 'start-toggle') s.menu = s.menu === 'start' ? null : 'start'
    if (a === 'context') {
      s.menu = 'context'
      s.mx = e.x
      s.my = e.y
      s.contextWindow = w?.id
      if (w && e.path) d.selected = [e.path]
    }
    if (a === 'widgets-toggle' || a === 'notifications-toggle') {
      const app = a.split('-')[0],
        q = s.windows.find((w) => w.appId === app)
      if (q && !q.min && s.focus === q.id) m.dismiss(s, q)
      else m.open(s, app)
    }
    if (a === 'system-new' || a === 'new-child') {
      m.create(s)
      dirty()
    }
    if (a === 'system-pair' && t) {
      t.budget = 1550
      for (const n of ['A', 'B']) m.launch(t, '/Demo/spin.td', n)
    }
    if (a === 'system-pause' && t) t.paused = true
    if (a === 'system-resume' && t) t.paused = false
    if (a === 'system-step' && t) {
      if (t.paused) t.single = true
      else m.notify(s, '请先暂停，再单步')
    }
    if (a === 'system-rate' && t) t.rate = +e.value
    if (a === 'system-restart' && t) {
      if (drag && find(t, drag.s.id)) drag = null
      m.boot(t, s)
      m.notify(s, '重新装入内核 · ' + t.id)
    }
    if (a === 'kernel-open' && t) m.open(s, 'editor', kernelPath(t.id))
    if (a === 'system-snap' && t) m.capture(s, t)
    if (a === 'system-stop' && t)
      confirmAction(s, '停止 ' + t.id + ' 和全部后代？', { action: 'stop', target: t.id })
    if (a === 'stop' && t) m.stop(s, t)
    if (a === 'restore' || a === 'fork') {
      const t = m.load(s, e.path, a === 'fork')
      if (drag && find(t, drag.s.id)) drag = null
      dirty()
    }
    if (a === 'switch' && t)
      m.focus(
        s,
        s.windows.find((x) => x.child === t.id),
      )
    if (a === 'confirm') {
      const action = s.dialog?.action
      s.dialog = null
      if (action) event(s, check(s, action.wid), { ...action, value: e.value })
    }
    if (a === 'cancel') s.dialog = null
    if (a === 'export') download(s, e.path || d?.selected[0])
    if (!w) return
    if (a === 'create' && e.value && !e.value.includes('/')) {
      const path = w.path + '/' + e.value
      if (Object.hasOwn(s.files, path)) return m.notify(s, '名称已存在')
      if (m.write(s, path, e.type === 'rename' ? s.files[e.path] : e.type === 'new-folder' ? null : '')) {
        if (e.type === 'rename') m.write(s, e.path, null, true)
        m.notify(s, '已写入 ' + path)
      }
    }
    if (['create', 'overwrite', 'drop'].includes(a) && s.parentId) m.send(s, w.pid, { action: 'refresh' })
    if (a === 'overwrite' || a === 'drop') paste(s, w, e.files, a === 'overwrite')
    if (a === 'import') {
      const file = document.createElement('input')
      file.type = 'file'
      file.onchange = async () => {
        const f = file.files[0]
        if (f && f.size < 64000000) paste(s, w, [{ path: f.name, text: await f.text() }])
      }
      file.click()
    }
    if (a === 'taskbar-item') {
      if (s.focus === w.id && !w.min) w.min = true
      else m.focus(s, w)
    }
    if (a === 'window-minimize') w.min = true
    if (w.min && s.focus === w.id)
      s.focus = s.windows.filter((q) => !q.min).sort((a, b) => b.z - a.z)[0]?.id || null
    if (a === 'window-maximize' || (a === 'window-titlebar' && e.double)) {
      w.max = !w.max
      w.snap = null
    }
    if (a === 'window-close') {
      if (w.child) confirmAction(s, '停止 ' + w.child + ' 和全部后代？', { action: 'stop', target: w.child })
      else if (w.appId === 'editor' && d.dirty)
        confirmAction(s, '放弃未保存的修改？', { action: 'discard', wid: w.id })
      else if (w.appId !== 'spreadsheet' || beforeClose(w)) m.dismiss(s, w)
    }
    if (a === 'discard') m.dismiss(s, w)
    if (a === 'cancel-project') w.projecting = false
    if (a === 'editor-text' || a === 'editor-filename') {
      d[a === 'editor-text' ? 'text' : 'filename'] = e.value
      d.dirty = true
    }
    if (a === 'editor-new') m.open(s, 'editor', '/Documents/' + tr('未命名') + '-' + s.wid + '.td')
    if (a === 'editor-save') m.save(s, e.filename, e.text, w)
    if (a === 'editor-run') {
      if (s.files[e.filename] !== e.text) return m.notify(s, '请先保存程序')
      runProgram(s, w, e.filename)
    }
    if (a === 'editor-compile') {
      const path = '/System/compiler.td'
      if (e.filename !== path) return m.open(s, 'editor', path)
      s.assembler = assemble(e.text, s.assembler)
      s.assembler = assemble(e.text, s.assembler)
      m.write(s, path, e.text)
      d.dirty = false
      m.notify(s, '编译器已自举')
    }
    if (a === 'tasks-budget') s.budget = Math.max(1, Math.min(150000, +e.value || 1))
    if (a === 'tasks-memory' || a === 'tasks-storage')
      s[a === 'tasks-memory' ? 'ram' : 'storage'] = Math.max(1, +e.value || 1) * 1048576
    if (a === 'tasks-grant' || a === 'limit') {
      const q = proc(s, +e.key)
      if (q) q.limit = Math.min(150000, Math.max(1, +e.value || 1))
    }
    if (a === 'suspend') {
      const q = proc(s, +e.key)
      if (q.child) {
        const c = find(s, q.child)
        c.paused = !c.paused
      } else q.suspended = !q.suspended
    }
    if (a === 'end') {
      const q = proc(s, +e.key),
        v = check(s, q.wid)
      if (q.child) event(s, v, { action: 'window-close' })
      else if (v?.pid === q.id) event(s, v, { action: 'window-close' })
      else m.finish(s, q)
    }
    if (a === 'quiet') s.dnd = !s.dnd
    if (a === 'rename-system' && e.value !== systemName(s)) {
      s.name = e.value || s.id
      s.settings.customName = true
    }
    if (a === 'settings-wallpaper') s.settings.wall = +e.key
    if (a === 'settings-accent') s.settings.accent = e.key
    if (a === 'settings-scale') s.settings.scale = +e.key
    if (w.appId === 'settings') dirty()
    if (a === 'move') {
      w.rect = e.rect
      w.max = false
      w.snap = null
      s.capture = { wid: w.id, ...e }
    }
    if (a === 'capture') s.capture = { wid: w.id, ...e }
    if (a === 'uncapture') s.capture = null
    if (a === 'release') {
      w.snap = e.snap
      w.max = e.max
      s.capture = null
    }
  } catch (error) {
    m.notify(s, error.message)
  }
}

function locate(el) {
  const s = find(r, el.closest('.desk')?.dataset.systemId)
  const w = s && check(s, el.closest('[data-window-id]')?.dataset.windowId)
  return { s, w }
}
function send(s, w, role, payload = {}, app = false, evt = null, el = null) {
  if (!s) return
  const b = el?.getBoundingClientRect() || { left: 0, right: innerWidth, bottom: innerHeight, top: 0 }
  const x = evt?.clientX ?? (b.left + b.right) / 2,
    y = evt?.clientY ?? (b.top + b.bottom) / 2
  const hit = {
    role,
    wid: w?.id,
    app,
    payload,
    l: b.left - 1,
    r: b.right + 1,
    t: b.top - 1,
    b: b.bottom + 1,
  }
  m.input(s, { hits: [hit], x, y, captured: !evt || !el || role === 'release', type: role })
}
const native = (el) => el.closest('.hm,.browser-shell,webview')
function pointer(e) {
  const el = e.target.closest('[data-act]')
  const { s, w } = locate(e.target)
  if (!s) return
  if (!el || native(e.target)) {
    if (e.type === 'click' && !w && !native(e.target)) send(s, w, 'background')
    return
  }
  const a = el.dataset.act,
    f = el.closest('.content'),
    app = a === 'project-target' || !!(w && f && f.parentElement === frames.get(w)?.el)
  const text = el.matches('input,textarea,select')
  if (
    (text && e.type === 'click') ||
    (!text && e.type !== 'click') ||
    (e.type === 'change' && el.matches('textarea,[data-act=editor-filename]'))
  )
    return
  if (e.type === 'input' && !['editor-text', 'editor-filename', 'player-seek'].includes(a)) return
  if (e.type === 'change' && a === 'player-seek') return
  const get = (key) => f?.querySelector('[data-act="' + key + '"]')?.value
  const payload = {
    key: el.dataset.value,
    target: el.dataset.targetSystemId,
    path: el.dataset.filePath,
    app: el.dataset.appId,
    double: e.detail === 2,
    ctrl: e.ctrlKey || e.shiftKey,
    value: el.value ?? el.dataset.value,
  }
  if (a === 'confirm') payload.value = desks.get(s).modal.querySelector('input')?.value
  if (['editor-compile', 'editor-save', 'editor-run'].includes(a))
    Object.assign(payload, { filename: get('editor-filename'), text: get('editor-text') })
  if (a === 'chart-connect')
    Object.assign(payload, {
      source: get('chart-source'),
      range: get('chart-range'),
      label: get('chart-label-column'),
      series: get('chart-series'),
    })
  if (a === 'player-view') {
    if (moved) return
    const b = el.getBoundingClientRect(),
      hit = pick(el, (e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height)
    if (hit) send(s, w, 'pick', { value: hit }, true, e, el)
    return
  }
  if (a === 'files-item' && moved) return
  send(s, w, a, payload, app, text ? null : e, el)
}
for (const k of ['click', 'change', 'input']) document.addEventListener(k, pointer)
let moved = false
document.addEventListener(
  'pointerdown',
  (e) => {
    moved = false
    const { s, w } = locate(e.target)
    if (!s || m.blocked(s)) return
    const el = e.target.closest('[data-act]'),
      a = el?.dataset.act
    if (w && a !== 'taskbar-item' && a !== 'window-minimize') {
      for (let c = s; c?.parentId; c = m.parent(c)) {
        const up = m.parent(c),
          frame = up.windows.find((q) => q.child === c.id)
        if (up.focus !== frame?.id) send(up, frame, 'focus')
      }
      if (s.focus !== w.id) send(s, w, 'focus')
    }
    if (
      e.button !== 0 ||
      !w ||
      (!['window-titlebar', 'files-item', 'player-view'].includes(a) && !el?.classList.contains('grip'))
    )
      return
    if (a !== 'files-item' && a !== 'player-view') e.preventDefault()
    const box = desks.get(s).surface,
      b = box.getBoundingClientRect()
    drag = {
      s,
      w,
      a,
      edge: el.dataset.value,
      path: el.dataset.filePath,
      x: e.clientX,
      y: e.clientY,
      rect: layout(s, w, box),
      zoom: b.width / box.clientWidth,
      camera: copy((w.data.frame || w.data).camera),
    }
    if (a !== 'files-item') el.setPointerCapture(e.pointerId)
    if (a === 'window-titlebar' || el.classList.contains('grip'))
      send(s, w, 'capture', { kind: a, edge: drag.edge, rect: drag.rect, x: e.clientX, y: e.clientY })
  },
  true,
)
function dropzone(x, y) {
  return document.elementFromPoint(x, y)?.closest('[data-testid=files-list]')
}
document.addEventListener('pointermove', (e) => {
  if (!drag && e.buttons === 1) {
    const s = locate(e.target).s,
      c = s?.capture,
      w = check(s, c?.wid)
    if (c && w && !m.blocked(s) && c.rect && c.kind) {
      const box = desks.get(s).surface
      drag = { ...c, s, w, a: c.kind, zoom: box.getBoundingClientRect().width / box.clientWidth }
    }
  }
  if (!drag) return
  const { s, w, a, rect: q, zoom, edge, camera } = drag
  const dx = (e.clientX - drag.x) / zoom,
    dy = (e.clientY - drag.y) / zoom
  if (Math.hypot(dx, dy) < 3 && !moved) return
  moved = true
  if (a === 'files-item') {
    const z = dropzone(e.clientX, e.clientY)
    document.querySelector('.drop')?.classList.remove('drop')
    z?.classList.add('drop')
    return
  }
  if (a === 'player-view') {
    send(
      s,
      w,
      'orbit',
      { value: { az: camera.az - dx * 0.009, el: Math.max(-1, Math.min(1.4, camera.el + dy * 0.008)) } },
      true,
    )
    return
  }
  const rect = { ...q }
  if (a === 'window-titlebar') {
    rect.x += dx
    rect.y += dy
  } else {
    if (edge.includes('e')) rect.width = Math.max(320, q.width + dx)
    if (edge.includes('s')) rect.height = Math.max(210, q.height + dy)
    if (edge.includes('w')) {
      rect.width = Math.max(320, q.width - dx)
      rect.x += q.width - rect.width
    }
    if (edge.includes('n')) {
      rect.height = Math.max(210, q.height - dy)
      rect.y += q.height - rect.height
    }
  }
  const b = desks.get(s).surface
  rect.x = Math.max(0, Math.min(b.clientWidth - rect.width, rect.x))
  rect.y = Math.max(0, Math.min(b.clientHeight - rect.height, rect.y))
  send(s, w, 'move', { rect, kind: a, edge, x: e.clientX, y: e.clientY })
})
function release(e) {
  if (!drag) return
  const { s, w, a, path } = drag
  drag = null
  document.querySelector('.drop')?.classList.remove('drop')
  if (!moved || a === 'player-view') {
    if (a !== 'player-view' && a !== 'files-item') send(s, w, 'uncapture')
    return
  }
  if (a === 'files-item') {
    const z = dropzone(e.clientX, e.clientY)
    if (z) {
      const dst = locate(z)
      send(dst.s, dst.w, 'drop', { files: [{ path, text: s.files[path] }] }, true)
    }
    return
  }
  const b = desks.get(s)?.surface.getBoundingClientRect()
  if (b)
    send(s, w, 'release', {
      snap:
        a === 'window-titlebar'
          ? e.clientX <= b.left + 12
            ? 'left'
            : e.clientX >= b.right - 12
              ? 'right'
              : null
          : null,
      max: a === 'window-titlebar' && e.clientY < b.top + 6,
    })
}
document.addEventListener('pointerup', release)
document.addEventListener('pointercancel', release)
window.addEventListener('blur', () => {
  drag = null
})
document.addEventListener('wheel', (e) => {
  if (e.target.dataset.act !== 'player-view') return
  const { s, w } = locate(e.target)
  send(
    s,
    w,
    'orbit',
    {
      value: {
        zoom: Math.max(0.35, Math.min(3, (w.data.frame || w.data).camera.zoom * Math.exp(e.deltaY * 0.001))),
      },
    },
    true,
  )
})
document.addEventListener('contextmenu', (e) => {
  e.preventDefault()
  const { s, w } = locate(e.target)
  if (!s || (w && w.appId !== 'files')) return
  const el = desks.get(s).el,
    b = el.getBoundingClientRect(),
    z = b.width / el.clientWidth
  send(s, w, 'context', {
    x: Math.min(el.clientWidth - 180, (e.clientX - b.left) / z),
    y: Math.min(el.clientHeight - 180, (e.clientY - b.top) / z),
    path: e.target.closest('[data-file-path]')?.dataset.filePath,
  })
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    for (const s of flat(r))
      if (!m.blocked(s)) {
        s.dialog = null
        s.menu = null
        for (const w of s.windows) w.projecting = false
      }
  }
  if (e.key === 'Enter' && e.target.closest('.dialog'))
    e.target.closest('.dialog').querySelector('[data-act=confirm]').click()
  if (e.key === 'Enter' && e.target.dataset.act === 'files-path') e.target.blur()
})
function inspect() {
  const result = { systems: [], windows: [], browsers: [], players: [], charts: [], projections: [] }
  for (const s of flat(r)) {
    const { id, parentId, name, time, steps, stats, kwork } = s
    result.systems.push({
      id,
      parentId,
      name,
      time,
      steps,
      stats,
      kwork,
      total: s.total,
      state: s.error ? 'error' : m.blocked(s) ? 'paused' : 'running',
      processes: s.ps.map(({ id, name, state, work, pc, v, error, queue }) => ({
        id,
        name,
        state,
        work,
        pc,
        count: v?.count,
        error,
        messages: queue?.length,
      })),
    })
    for (const w of s.windows) {
      const d = w.data,
        ref = { windowId: w.id, systemId: id },
        state = w.min ? 'minimized' : w.max ? 'maximized' : 'normal'
      result.windows.push({ id: w.id, systemId: id, appId: w.appId, title: w.title, state })
      if (w.appId === 'browser')
        for (const t of d.tabs || [])
          result.browsers.push({ ...ref, tabId: t.tabId, url: t.url, loadState: t.loadState })
      if (w.appId === 'charts')
        result.charts.push({
          ...ref,
          sourceTitle: d.sourceTitle,
          range: d.range,
          chartType: d.chartType,
          connectionState: d.connectionState,
          version: d.version,
          points: d.points,
        })
      if (w.appId === 'player')
        result.players.push({
          ...ref,
          state: d.playing ? 'playing' : 'paused',
          position: d.frameTime,
          frameTime: d.frameTime,
          duration: d.duration,
          rate: d.rate,
          scene: w.path,
        })
      if (w.appId === 'projection')
        result.projections.push({
          ...ref,
          state,
          sourceSystemId: w.sourceSystemId,
          sourceWindowId: w.sourceWindowId,
          sourceAppId: w.sourceAppId,
        })
    }
  }
  return copy(result)
}
watch()
const ready = openDB()
  .catch(() => null)
  .then((data) => {
    initialize(data)
    let now = performance.now(),
      debt = 0
    setInterval(() => {
      const t = performance.now()
      debt += (t - now) / 1000
      now = t
      let i = 0
      while (debt >= DT && i++ < 8) {
        m.step()
        debt -= DT
      }
      if (i) render()
    }, 14)
    setInterval(persist, 800)
    window.addEventListener('pagehide', persist)
  })
window.bench = {
  version: 1,
  ready: () => ready,
  inspect: async () => {
    await ready
    return inspect()
  },
  reset: async () => {
    await ready
    initialize()
    dirty()
    await persist()
  },
}
