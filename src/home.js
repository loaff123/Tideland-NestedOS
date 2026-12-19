import { language, tr } from './i18n.js'
import { ROWS, COLS, column, address, coordinate, rect, extract, calculate, errors } from './formula.js'

const FORMAT = 'tideland.sheet/1'
export const sample = JSON.stringify(
  {
    format: FORMAT,
    cells: {
      A1: '项目',
      B1: '数量',
      C1: '单价',
      D1: '小计',
      A2: '项目 A',
      B2: '24',
      C2: '6',
      D2: '=B2*C2',
      A3: '项目 B',
      B3: '12',
      C3: '8',
      D3: '=B3*C3',
      A4: '项目 C',
      B4: '18',
      C4: '4',
      D4: '=B4*C4',
    },
    styles: {
      A1: 'bold tint',
      B1: 'bold tint',
      C1: 'bold tint',
      D1: 'bold tint',
      D2: 'bold',
      D3: 'bold',
      D4: 'bold',
    },
  },
  null,
  2,
)

const english = () => language() === 'en'
const openSheets = new WeakMap()
const pad = (n) => String(n).padStart(2, '0')
const yes = (el, name) => el.querySelector('[data-testid="' + name + '"]')
const clamp = (v, max) => Math.max(0, Math.min(v, max))
const nameOf = (path) => path.split('/').pop()
const display = (v) => (typeof v === 'number' ? String(Number(v.toPrecision(13))) : (v ?? ''))
const fmtTime = (t) =>
  [Math.floor(t / 3600), Math.floor(t / 60) % 60, Math.floor(t) % 60].map(pad).join(':')
const btn = (id, title, label = title) =>
  `<button type="button" data-testid="${id}" aria-label="${title}" title="${title}">${label}</button>`
function remember(s, text) {
  if (!text || text.length > 100000) return
  s.clipboard = [text, ...s.clipboard.filter((t) => t !== text)].slice(0, 20)
}
export function selection(w, range) {
  if (!w?.data?.values) throw new Error('工作簿尚未载入')
  return extract(w.data.values, range)
}
export function beforeClose(w) {
  return openSheets.get(w)?.canClose() ?? true
}
export function mountHome(el, w, s, api) {
  s.clipboard ??= []
  s.notes ??= []
  s.home ??= {}
  const panel = document.createElement('div')
  panel.className = 'hm hm-' + w.appId
  el.replaceChildren(panel)
  panel.addEventListener('copy', (event) => {
    const input = event.target
    if (input.matches('input,textarea') && input.selectionEnd > input.selectionStart)
      remember(s, input.value.slice(input.selectionStart, input.selectionEnd))
  })
  const instance = w.appId === 'spreadsheet' ? sheet(panel, w, s, api) : widgets(panel, w, s, api)
  for (const item of panel.querySelectorAll('[data-testid]')) {
    item.dataset.windowId = w.id
    item.dataset.systemId = s.id || 'outer'
  }
  return instance
}

function sheet(panel, w, s, api) {
  const d = w.data
  const get = (id) => yes(panel, 'sheet-' + id)
  const bind = (id, fn) => {
    get(id).onclick = fn
  }
  let undo = [],
    redo = [],
    selected = [],
    active = 'A1',
    extent = 'A1'
  let oldText = '',
    editing = false,
    drag = null,
    saved = '',
    initial = true,
    disposed = false
  let statusUntil = 0,
    queue = [],
    inFlight = false
  const maxBytes = 1024 * 1024
  const serialize = ({ cells, styles }) => JSON.stringify({ format: FORMAT, cells, styles }, null, 2)
  if (!w.path) w.path = '/Demo/sample.sheet'
  panel.innerHTML = `
    <header class="hm-bar">
      <label class="hm-load">打开 <select data-testid="sheet-open" aria-label="选择工作簿"></select></label>
      ${btn('sheet-new', '新建工作簿', '新建')}
      <input data-testid="sheet-filename" aria-label="工作簿路径" spellcheck="false">
      <span class="hm-dirty"></span>
      ${btn('sheet-save', '保存工作簿 (Ctrl+S)', '保存')}
    </header>
    <div class="hm-bar hm-edit">
      ${btn('sheet-undo', '撤销 (Ctrl+Z)', '↶ 撤销')}
      ${btn('sheet-redo', '重做 (Ctrl+Y)', '↷ 重做')}
      <i></i>
      ${btn('sheet-copy', '复制选区 (Ctrl+C)', '复制')}
      ${btn('sheet-paste', '粘贴剪贴板历史首项 (Ctrl+V)', '粘贴')}
      <i></i>
      ${btn('sheet-bold', '加粗 (Ctrl+B)', '<b>B</b>')}
      ${btn('sheet-tint', '底色', '底色')}
      ${btn('sheet-decimal', '保留两位小数', '0.00')}
      <span class="hm-version"></span>
    </div>
    <div class="hm-formula">
      <output class="hm-coord"></output><span>ƒx</span>
      <input data-testid="sheet-formula" spellcheck="false" aria-label="值或公式" placeholder="输入值或公式，回车提交">
    </div>
    <div class="hm-grid" role="grid" data-testid="sheet-grid" aria-label="工作表" tabindex="0">
      <table><thead><tr><th></th>${Array.from({ length: COLS }, (_, x) => '<th>' + column(x) + '</th>').join('')}</tr></thead>
        <tbody>${Array.from({ length: ROWS }, (_, y) => `<tr><th>${y + 1}</th>${Array.from({ length: COLS }, (_, x) => `<td role="gridcell" aria-label="${address(x, y)}" data-testid="sheet-cell" data-cell-address="${address(x, y)}"></td>`).join('')}</tr>`).join('')}</tbody>
      </table>
    </div>
    <footer class="hm-status"><strong>工作表 1</strong><span class="hm-msg"></span><span class="hm-sum"></span></footer>
    <div class="hm-modal" hidden>
      <div role="dialog" aria-label="工作簿更改"><h3></h3><p></p><div>
        ${btn('sheet-cancel', '取消')}
        ${btn('sheet-discard', '放弃')}
        ${btn('sheet-confirm', '保存')}
      </div></div>
    </div>`
  const grid = get('grid'),
    formula = get('formula'),
    filename = get('filename'),
    modal = panel.querySelector('.hm-modal')
  const nodes = Object.fromEntries(
    Array.from(panel.querySelectorAll('td'), (td) => [td.dataset.cellAddress, td]),
  )
  const msg = panel.querySelector('.hm-msg'),
    sum = panel.querySelector('.hm-sum')
  const fileList = get('open')
  let locale = '',
    paths = '',
    lastFileCheck = -1,
    afterCommit = null
  function refreshFiles() {
    const available = Object.keys(s.files).filter(
      (path) =>
        typeof s.files[path] === 'string' && path.endsWith('.sheet') && !/^\/(Trash|Recycle)\//.test(path),
    )
    const signature = JSON.stringify(available)
    if (signature !== paths) {
      paths = signature
      fileList.replaceChildren(
        ...available.map((path) => Object.assign(new Option(nameOf(path), path), { translate: false })),
      )
    }
    fileList.value = w.path
  }
  fileList.onpointerdown = refreshFiles
  fileList.onfocus = refreshFiles
  fileList.onchange = () => {
    const next = fileList.value
    fileList.value = w.path
    if (next !== w.path) openAnother(next)
  }
  function alert(text, seconds = 3) {
    statusUntil = s.time + seconds
    msg.textContent = text
  }
  function dialog(title, text, confirm, accept, discard) {
    modal.querySelector('h3').textContent = title
    const content = modal.querySelector('p')
    const detail = document.createElement('span')
    detail.translate = false
    detail.textContent = text
    content.replaceChildren(detail)
    if (discard) content.append(' 中有未保存的更改。')
    get('confirm').textContent = confirm
    get('confirm').setAttribute('aria-label', confirm)
    get('discard').hidden = !discard
    modal.hidden = false
    for (const child of panel.children) if (child !== modal) child.inert = true
    function finish(fn) {
      modal.hidden = true
      for (const child of panel.children) child.inert = false
      grid.focus({ preventScroll: true })
      fn?.()
    }
    bind('cancel', () => finish())
    bind('discard', () => finish(discard))
    bind('confirm', () => finish(accept))
    get('confirm').focus({ preventScroll: true })
  }
  function promptChanges(action) {
    commit()
    if (inFlight || initial) {
      afterCommit = () => {
        if (promptChanges(action)) action()
      }
      alert('计算完成后将继续…')
      return false
    }
    if (!d.dirty) return true
    dialog(
      '保存工作簿的更改？',
      nameOf(w.path),
      '保存',
      () => save(action),
      () => {
        d.dirty = false
        action()
      },
    )
    return false
  }
  function openAnother(path) {
    // The workbook process is the subscription identity. A new file gets a fresh process.
    const next = () => {
      api.close(w)
      api.open('spreadsheet', path)
    }
    if (promptChanges(next)) next()
  }
  function save(then) {
    commit()
    if (inFlight || initial) {
      afterCommit = () => save(then)
      alert('计算完成后将保存…')
      return
    }
    let path = filename.value.trim()
    if (!path.startsWith('/')) path = '/Documents/' + path
    if (!path.endsWith('.sheet')) path += '.sheet'
    const parent = path.slice(0, path.lastIndexOf('/'))
    if (
      /[\u0000-\u001F\\:*?"<>|]|\/(?:\.{1,2})?\//.test(path) ||
      (parent && s.files[parent] !== null) ||
      !nameOf(path).slice(0, -6).trim() ||
      s.files[path] === null
    ) {
      alert('请填写已有目录中的有效文件名')
      return
    }
    function write() {
      const data = serialize(d)
      if (!api.write(path, data)) {
        alert('保存失败，请检查存储额度')
        return
      }
      if (w.path !== path) api.unpublish?.(w)
      w.path = path
      saved = data
      filename.value = w.path
      d.dirty = false
      refreshFiles()
      refreshStatus()
      alert('已保存 ' + nameOf(path))
      then?.()
    }
    if (path !== w.path && typeof s.files[path] === 'string') dialog('覆盖已有文件？', path, '覆盖', write)
    else write()
  }
  function refreshStatus() {
    panel.querySelector('.hm-dirty').textContent = d.dirty ? '● 未保存' : ''
    panel.querySelector('.hm-version').textContent = (inFlight ? '重算中 · ' : '') + '版本 ' + d.version
    get('undo').disabled = !undo.length
    get('redo').disabled = !redo.length
    for (const key of ['bold', 'tint', 'decimal']) {
      get(key).setAttribute('aria-pressed', String((d.styles?.[active] || '').split(' ').includes(key)))
    }
    if (statusUntil <= s.time) {
      const error = Object.hasOwn(errors, d.values?.[active]) ? errors[d.values[active]] : null
      msg.textContent = error || (editing ? '回车提交 · Esc 取消' : inFlight ? '正在计算…' : '就绪')
    }
  }
  function redraw(affected) {
    for (const key of affected) {
      const td = nodes[key],
        value = d.values[key],
        style = d.styles[key] || ''
      if (!td) continue
      const isNum = typeof value === 'number',
        isError = Object.hasOwn(errors, value)
      td.className = style + (isNum ? ' num' : isError ? ' error' : '')
      td.textContent = isNum && style.includes('decimal') ? value.toFixed(2) : display(value)
      td.title = isError ? tr(errors[value]) : String(d.cells[key] ?? '')
    }
    select(active, extent)
  }
  function process() {
    if (inFlight || disposed) return
    if (!queue.length) {
      const done = afterCommit
      afterCommit = null
      done?.()
      return
    }
    const op = queue.shift(),
      prev = { cells: d.cells, styles: d.styles }
    let next
    if (op.kind === 'undo') next = undo.pop()
    if (op.kind === 'redo') next = redo.pop()
    if (op.kind === 'edit') {
      next = { cells: { ...d.cells }, styles: { ...d.styles } }
      op.edit(next)
      if (serialize(next).length > maxBytes) {
        alert('工作簿超过 1,048,576 个字符')
        process()
        return
      }
      if (serialize(next) === serialize(prev)) {
        redraw(selected)
        process()
        return
      }
    }
    if (op.kind === 'load') next = op.book
    if (!next) {
      process()
      return
    }
    inFlight = true
    const { values, cost } = calculate(next.cells)
    const serialized = serialize(next)
    refreshStatus()
    api.charge(w, Math.max(1, cost + Math.ceil(serialized.length / 32)), () => {
      if (disposed) return
      const affected = new Set([
        ...Object.keys(d.cells),
        ...Object.keys(d.styles),
        ...Object.keys(next.cells),
        ...Object.keys(next.styles),
      ])
      if (op.kind === 'undo') redo.push(prev)
      if (op.kind === 'redo' || op.kind === 'edit') {
        undo.push(prev)
        if (undo.length > 32) undo.shift()
      }
      if (op.kind === 'edit') redo = []
      if (op.kind === 'load') {
        initial = false
        saved = serialized
      }
      Object.assign(d, next, { values, dirty: serialized !== saved, version: d.version + 1 })
      inFlight = false
      redraw(affected)
      api.publish(w)
      process()
    })
  }
  function transact(kind, edit) {
    queue.push({ kind, edit })
    process()
  }
  function setCells(entries) {
    transact('edit', (book) => {
      for (const [key, raw] of entries) {
        if (raw === '') delete book.cells[key]
        else book.cells[key] = raw
      }
    })
  }
  function toggle(key) {
    commit()
    const group = selected.slice(),
      remove = (d.styles[active] || '').split(' ').includes(key)
    transact('edit', (book) => {
      for (const addr of group) {
        const styles = new Set((book.styles[addr] || '').split(' ').filter(Boolean))
        if (remove) styles.delete(key)
        else styles.add(key)
        if (styles.size) book.styles[addr] = [...styles].join(' ')
        else delete book.styles[addr]
      }
    })
  }
  function select(start, end = start) {
    for (const key of selected) nodes[key].classList.remove('selected', 'active')
    selected = []
    active = start
    extent = end
    const { left, right, top, bottom } = rect(start, end)
    let total = 0,
      count = 0
    for (let y = top; y <= bottom; y++)
      for (let x = left; x <= right; x++) {
        const key = address(x, y),
          value = d.values?.[key]
        selected.push(key)
        nodes[key].classList.add('selected')
        if (typeof value === 'number') {
          count++
          total += value
        }
      }
    nodes[active].classList.add('active')
    const range = active === extent ? active : address(left, top) + ':' + address(right, bottom)
    panel.querySelector('.hm-coord').textContent = range
    if (!editing) formula.value = d.cells?.[active] ?? ''
    sum.textContent =
      selected.length > 1
        ? '选中 ' + selected.length + (count ? '  ·  合计 ' + display(total) : '')
        : 'A1:Z100'
    refreshStatus()
  }
  function begin(text) {
    if (!editing) {
      editing = true
      oldText = d.cells[active] ?? ''
    }
    if (typeof text === 'string') formula.value = text
    formula.focus({ preventScroll: true })
    if (text === undefined) formula.select()
    refreshStatus()
  }
  function commit(cancel = false) {
    if (!editing) return
    editing = false
    if (cancel === true) formula.value = oldText
    else if (formula.value !== oldText) setCells([[active, formula.value]])
    refreshStatus()
  }
  function move(dx, dy, extend = false) {
    commit()
    const [x, y] = coordinate(extend ? extent : active)
    const next = address(clamp(x + dx, COLS - 1), clamp(y + dy, ROWS - 1))
    select(extend ? active : next, next)
    grid.focus({ preventScroll: true })
    const td = nodes[next]
    const col = td.offsetLeft,
      row = td.offsetTop
    if (col < grid.scrollLeft + 48) grid.scrollLeft = Math.max(col - 48, 0)
    if (col + td.offsetWidth > grid.scrollLeft + grid.clientWidth)
      grid.scrollLeft = col + td.offsetWidth - grid.clientWidth
    if (row < grid.scrollTop + 31) grid.scrollTop = Math.max(row - 31, 0)
    if (row + td.offsetHeight > grid.scrollTop + grid.clientHeight)
      grid.scrollTop = row + td.offsetHeight - grid.clientHeight
  }
  function copy(event) {
    const text = extract(d.values, active + ':' + extent)
      .map((row) => row.map(display).join('\t'))
      .join('\n')
    remember(s, text)
    if (event?.clipboardData) {
      event.clipboardData.setData('text/plain', text)
      event.preventDefault()
    } else navigator.clipboard?.writeText(text).catch(() => {})
    alert('已复制 ' + selected.length + ' 个单元格')
  }
  function paste(text) {
    if (!text) {
      alert('剪贴板暂无内容')
      return
    }
    if (text.length > maxBytes) {
      alert('粘贴内容过大')
      return
    }
    const [x, y] = coordinate(active)
    const rows = text
      .replace(/\r\n?/g, '\n')
      .replace(/\n$/, '')
      .split('\n')
      .map((row) => row.split('\t'))
    const width = Math.max(...rows.slice(0, ROWS).map((row) => row.length))
    if (rows.length + y > ROWS || x + width > COLS) {
      alert('粘贴范围超出 A1:Z100')
      return
    }
    const entries = []
    for (const [j, row] of rows.entries())
      for (const [i, value] of row.entries()) entries.push([address(x + i, y + j), value])
    setCells(entries)
    select(active, address(x + width - 1, y + rows.length - 1))
    grid.focus({ preventScroll: true })
  }
  grid.addEventListener('copy', copy)
  grid.addEventListener('cut', (event) => {
    copy(event)
    setCells(selected.map((a) => [a, '']))
  })
  grid.addEventListener('paste', (e) => {
    e.preventDefault()
    paste(e.clipboardData.getData('text/plain') || s.clipboard[0])
  })
  grid.onpointerdown = (e) => {
    const td = e.target.closest('td')
    if (!td || e.button !== 0) return
    e.preventDefault()
    commit()
    drag = e.pointerId
    grid.setPointerCapture(e.pointerId)
    grid.focus({ preventScroll: true })
    const addr = td.dataset.cellAddress
    select(e.shiftKey ? active : addr, addr)
    if (e.detail >= 2) begin()
  }
  grid.onpointermove = (e) => {
    if (drag !== e.pointerId) return
    const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('td')
    if (target && grid.contains(target) && target.dataset.cellAddress !== extent)
      select(active, target.dataset.cellAddress)
  }
  grid.onpointerup =
    grid.onpointercancel =
    grid.onlostpointercapture =
      () => {
        drag = null
      }
  grid.ondblclick = () => begin()
  formula.onfocus = () => {
    if (!editing) {
      oldText = d.cells[active] ?? ''
      editing = true
      refreshStatus()
    }
  }
  formula.oninput = () => {
    editing = true
  }
  formula.onblur = () => commit()
  panel.onkeydown = (e) => {
    if (e.isComposing) return
    const ctrl = e.ctrlKey || e.metaKey,
      key = e.key.toLowerCase()
    if (!modal.hidden) {
      if (e.key === 'Escape') {
        e.preventDefault()
        get('cancel').click()
      }
      e.stopPropagation()
      return
    }
    if (ctrl && key === 's') {
      e.preventDefault()
      save()
      return
    }
    if (e.target === formula) {
      if (e.key === 'Escape') {
        e.preventDefault()
        commit(true)
        grid.focus({ preventScroll: true })
      } else if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault()
        move(e.key === 'Tab' ? 1 : 0, e.key === 'Enter' ? 1 : 0)
      }
      return
    }
    if (e.target !== grid) return
    if (ctrl) {
      if (key === 'z' || key === 'y') {
        e.preventDefault()
        transact(key === 'y' || e.shiftKey ? 'redo' : 'undo')
      }
      if (key === 'b') {
        e.preventDefault()
        toggle('bold')
      }
      if (key === 'a') {
        e.preventDefault()
        select('A1', address(COLS - 1, ROWS - 1))
      }
      return
    }
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (step) {
      e.preventDefault()
      move(...step, e.shiftKey)
    } else if (e.key === 'Tab' || e.key === 'Enter') {
      e.preventDefault()
      const direction = e.shiftKey ? -1 : 1
      move(e.key === 'Tab' ? direction : 0, e.key === 'Enter' ? direction : 0)
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault()
      setCells(selected.map((a) => [a, '']))
    } else if (e.key === 'F2') {
      e.preventDefault()
      begin()
    } else if (e.key.length === 1 && !e.altKey) {
      e.preventDefault()
      begin(e.key)
    } else if (e.key === 'Process') {
      begin('')
    }
  }
  bind('new', () => {
    let i = 1
    const prefix = english() ? '/Documents/Workbook ' : '/Documents/工作簿 '
    while (Object.hasOwn(s.files, prefix + i + '.sheet')) i++
    const path = prefix + i + '.sheet'
    const create = () => {
      if (api.write(path, serialize({ cells: {}, styles: {} }))) {
        api.close(w)
        api.open('spreadsheet', path)
      }
    }
    if (promptChanges(create)) create()
  })
  bind('save', () => save())
  bind('undo', () => {
    transact('undo')
    grid.focus({ preventScroll: true })
  })
  bind('redo', () => {
    transact('redo')
    grid.focus({ preventScroll: true })
  })
  bind('copy', () => {
    copy()
    grid.focus({ preventScroll: true })
  })
  bind('paste', () => paste(s.clipboard[0]))
  for (const key of ['bold', 'tint', 'decimal']) bind(key, () => toggle(key))
  const instance = {
    update() {
      if (locale !== language()) {
        locale = language()
        grid.setAttribute('aria-label', tr('工作表'))
        for (const [key, value] of Object.entries(d.values)) {
          if (Object.hasOwn(errors, value)) nodes[key].title = tr(errors[value])
        }
      }
      if (statusUntil && statusUntil <= s.time) {
        statusUntil = 0
        refreshStatus()
      }
      if (s.time - lastFileCheck > 0.5 && fileList !== document.activeElement) {
        lastFileCheck = s.time
        refreshFiles()
      }
    },
    canClose() {
      return promptChanges(() => api.close(w))
    },
    destroy() {
      disposed = true
      openSheets.delete(w)
    },
  }
  openSheets.set(w, instance)
  filename.value = w.path
  refreshFiles()
  if (d.cells && d.values) {
    saved = typeof s.files[w.path] === 'string' ? s.files[w.path] : ''
    initial = false
    redraw(new Set([...Object.keys(d.cells), ...Object.keys(d.styles)]))
    return instance
  }
  Object.assign(d, { cells: {}, styles: {}, values: {}, version: 0, dirty: false })
  select('A1')
  try {
    const raw = s.files[w.path] || '{"cells":{}}'
    if (raw.length > maxBytes) throw new Error()
    const parsed = JSON.parse(raw)
    if (typeof parsed.cells !== 'object' || !parsed.cells || Array.isArray(parsed.cells)) throw new Error()
    const cells = {},
      styles = {}
    for (const [key, value] of Object.entries(parsed.cells)) {
      coordinate(key)
      if (typeof value !== 'number' && typeof value !== 'string') throw new Error()
      cells[key.toUpperCase()] = String(value)
    }
    for (const [key, value] of Object.entries(parsed.styles || {})) {
      coordinate(key)
      styles[key.toUpperCase()] = String(value)
        .split(' ')
        .filter((k) => ['bold', 'tint', 'decimal'].includes(k))
        .join(' ')
    }
    queue.push({ kind: 'load', book: { cells, styles } })
    process()
  } catch {
    initial = false
    api.notify('工作簿格式无效，原文件已保留')
    alert('无法载入，请另存为新文件', 12)
    filename.value = english() ? '/Documents/New Workbook.sheet' : '/Documents/新工作簿.sheet'
  }
  return instance
}

function timers(s) {
  s.home ??= {}
  s.home.timer ??= { seconds: 60, left: 60, end: null }
  s.home.watch ??= { seconds: 0, start: null }
  return s.home
}
export function tickHome(s, api) {
  const { timer } = timers(s)
  if (timer.end !== null && s.time >= timer.end) {
    timer.end = null
    timer.left = 0
    api.notify('倒计时结束 · ' + timer.seconds + ' 秒')
  }
}

function widgets(panel, w, s, api) {
  const { timer, watch } = timers(s)
  const get = (id) => yes(panel, 'widget-' + id)
  const bind = (id, fn) => {
    get(id).onclick = fn
  }
  const quick = `<div class="hm-quick">
    ${btn('widget-dnd', '切换免打扰', '免打扰')}
    ${btn('widget-settings', '打开系统设置', '系统设置 ›')}
  </div>`
  const asTime = (seconds) => new Date((s.epoch ?? 0) + seconds * 1000)
  let lastDate = '',
    lastSecond = '',
    lastClipboard = '',
    lastNotes = '',
    offset = 0,
    lastWatch = ''
  if (w.appId === 'notifications') {
    panel.innerHTML = `<header><h3>通知中心</h3>${btn('widget-clear', '清空通知', '清空')}</header>
      <div class="hm-notices" data-testid="widget-notifications" aria-label="通知列表"></div>${quick}`
    bind('clear', () => {
      s.notes.length = 0
    })
  } else {
    panel.innerHTML = `<div class="hm-tiles">
      <section class="hm-calendar">
        <div class="hm-clock"><span></span><small></small></div>
        <div class="hm-month">
          ${btn('widget-calendar-prev', '上个月', '‹')}
          ${btn('widget-calendar-today', '返回本月', '本月')}
          ${btn('widget-calendar-next', '下个月', '›')}
        </div>
        <div class="hm-days"></div>
      </section>
      <section class="hm-timing">
        <header><h3>倒计时</h3><label><input data-testid="widget-timer-input" aria-label="倒计时秒数" type="number" min="1" max="86400" step="1"> 秒</label></header>
        <output class="hm-count"></output>
        <div class="hm-actions">
          ${btn('widget-timer-start', '开始倒计时', '开始')}
          ${btn('widget-timer-pause', '暂停倒计时', '暂停')}
          ${btn('widget-timer-reset', '重置倒计时', '重置')}
        </div>
        <hr>
        <h3>秒表</h3><output class="hm-watch"></output>
        <div class="hm-actions">
          ${btn('widget-watch-start', '启动或暂停秒表', '开始')}
          ${btn('widget-watch-reset', '重置秒表', '重置')}
        </div>
      </section>
      <section class="hm-memo">
        <header><h3>便笺</h3>${btn('widget-note-save', '保存便笺', '保存')}</header>
        <textarea aria-label="便笺" data-testid="widget-note-text" placeholder="在这里记点什么…" maxlength="30000"></textarea>
      </section>
      <section class="hm-history">
        <header><h3>剪贴板历史</h3>${btn('widget-copy-clear', '清空剪贴板历史', '清空')}</header>
        <div data-testid="widget-clipboard-list" aria-label="剪贴板历史列表"></div>
      </section>
      </div>
      <footer>
        ${btn('widget-notifications', '打开通知中心', '通知中心')}
        ${quick}
      </footer>`
    const input = get('timer-input')
    input.value = timer.seconds
    get('note-text').value = s.home.note || ''
    get('note-text').oninput = () => {
      get('note-save').textContent = '保存 *'
    }
    bind('note-save', () => {
      s.home.note = get('note-text').value
      api.dirty?.()
      get('note-save').textContent = '已保存'
      api.notify('便笺已保存')
    })
    bind('timer-start', () => {
      if (timer.end !== null) return
      if (!input.checkValidity() || !input.value) {
        api.notify('请输入 1 到 86400 间的整数秒')
        return
      }
      if (timer.seconds !== Number(input.value) || !timer.left)
        timer.left = timer.seconds = Number(input.value)
      timer.end = s.time + timer.left
      update()
    })
    bind('timer-pause', () => {
      if (timer.end === null) return
      timer.left = Math.max(0, timer.end - s.time)
      timer.end = null
      update()
    })
    bind('timer-reset', () => {
      timer.end = null
      if (input.value && input.checkValidity()) timer.seconds = Number(input.value)
      input.value = timer.seconds
      timer.left = timer.seconds
      update()
    })
    bind('watch-start', () => {
      if (watch.start === null) watch.start = s.time
      else {
        watch.seconds += s.time - watch.start
        watch.start = null
      }
      update()
    })
    bind('watch-reset', () => {
      watch.seconds = 0
      watch.start = null
      update()
    })
    bind('copy-clear', () => {
      s.clipboard.length = 0
      update()
    })
    bind('calendar-prev', () => {
      offset--
      update()
    })
    bind('calendar-next', () => {
      offset++
      update()
    })
    bind('calendar-today', () => {
      offset = 0
      update()
    })
    bind('notifications', () => api.open('notifications'))
  }
  bind('dnd', () => {
    s.dnd = !s.dnd
    api.dirty?.()
    update()
  })
  bind('settings', () => api.open('settings'))
  function calendar(now) {
    const focus = new Date(now.getFullYear(), now.getMonth() + offset, 1)
    const y = focus.getFullYear(),
      m = focus.getMonth()
    get('calendar-today').textContent = english()
      ? focus.toLocaleDateString('en-AU', { month: 'long', year: 'numeric' })
      : y + ' 年 ' + (m + 1) + ' 月'
    const start = (focus.getDay() + 6) % 7
    const days = panel.querySelector('.hm-days')
    const cells = []
    for (const day of english() ? ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] : '一二三四五六日')
      cells.push('<b>' + day + '</b>')
    for (let i = 0; i < 42; i++) {
      const d = new Date(y, m, 1 - start + i)
      const cls = d.toDateString() === now.toDateString() ? 'today' : d.getMonth() !== m ? 'off' : ''
      cells.push(`<span class="${cls}">${d.getDate()}</span>`)
    }
    days.innerHTML = cells.join('')
    get('note-text').placeholder = tr('在这里记点什么…')
    get('note-text').setAttribute('aria-label', tr('便笺'))
    panel.querySelector('.hm-clock small').textContent = english()
      ? now.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'short' })
      : now.getMonth() + 1 + ' 月 ' + now.getDate() + ' 日 · 周' + '日一二三四五六'[now.getDay()]
  }
  function update() {
    const dnd = get('dnd')
    if (dnd.getAttribute('aria-pressed') !== String(!!s.dnd)) {
      dnd.setAttribute('aria-pressed', String(!!s.dnd))
      dnd.textContent = s.dnd ? '✓ 免打扰' : '免打扰'
    }
    if (w.appId === 'notifications') {
      const key = language() + '|' + s.notes.length + '|' + s.notes[0]?.time + '|' + s.notes.at(-1)?.time
      if (key !== lastNotes) {
        lastNotes = key
        const list = get('notifications')
        list.replaceChildren()
        if (!s.notes.length) list.textContent = '暂时没有通知'
        else
          for (const note of [...s.notes].sort((a, b) => b.time - a.time)) {
            const row = document.createElement('article')
            const label = document.createElement('strong'),
              time = document.createElement('small')
            const pathAt = note.text.indexOf(' /')
            label.textContent =
              pathAt < 0 ? tr(note.text) : tr(note.text.slice(0, pathAt)) + note.text.slice(pathAt)
            time.textContent = asTime(note.time).toLocaleTimeString('zh-CN', { hour12: false })
            row.append(label, time)
            list.append(row)
          }
      }
      return
    }
    const now = asTime(s.time)
    const day = now.toDateString() + offset + language()
    if (day !== lastDate) {
      lastDate = day
      calendar(now)
    }
    const remaining = Math.ceil(Math.max(0, timer.end === null ? timer.left : timer.end - s.time))
    const stamp = [Math.floor(s.time), remaining, timer.end, watch.start].join('|')
    if (stamp !== lastSecond) {
      lastSecond = stamp
      panel.querySelector('.hm-clock span').textContent = now.toLocaleTimeString('zh-CN', { hour12: false })
      panel.querySelector('.hm-count').textContent = fmtTime(remaining)
      get('timer-input').disabled = get('timer-start').disabled = timer.end !== null
      get('timer-pause').disabled = timer.end === null
      get('timer-start').textContent = timer.left > 0 && timer.left < timer.seconds ? '继续' : '开始'
      get('watch-start').textContent = watch.start === null ? (watch.seconds ? '继续' : '开始') : '暂停'
    }
    const elapsed = watch.seconds + (watch.start !== null ? s.time - watch.start : 0)
    const shown = fmtTime(elapsed) + '.' + (Math.floor(elapsed * 10) % 10)
    if (shown !== lastWatch) {
      lastWatch = shown
      panel.querySelector('.hm-watch').textContent = shown
    }
    const key = s.clipboard.length + '|' + s.clipboard[0]?.slice(0, 60)
    if (key !== lastClipboard) {
      lastClipboard = key
      const list = get('clipboard-list')
      list.replaceChildren()
      if (!s.clipboard.length) list.textContent = '复制的文字和选区会出现在这里。'
      else
        for (const text of s.clipboard) {
          const row = document.createElement('button')
          const entry = document.createElement('span')
          entry.translate = false
          row.append(entry)
          entry.textContent = text.slice(0, 200).replaceAll('\n', ' ↵ ')
          row.title = '再次复制'
          row.onclick = () => {
            remember(s, text)
            navigator.clipboard?.writeText(text).catch(() => {})
            api.notify('已添加至剪贴板')
          }
          list.append(row)
        }
    }
  }
  update()
  return { update }
}
