import { id, btn as B, h, val, target, kd, icon, fileAttr, kind } from './art.js'
import { find, proc, memory, used, live, flat } from './machine.js'
import { title } from './runtime.js'
import { draw } from './render.js'
import { mountHome } from './home.js'
import { mountBrowser } from './browser.js'
import * as manual from './guide.js'
import { flightGuide } from './flight-guide.js'
import { language, systemName, tr } from './i18n.js'
import { flightGuideEN } from './flight-guide-en.js'
const base = (p) => p.split('/').pop()
const input = (a, v = '', n = 100, type = 'text', extra = '') =>
  '<input aria-label="' +
  a +
  '" ' +
  id(a, extra) +
  ' style="width:' +
  n +
  'px" value="' +
  h(v) +
  '" type="' +
  type +
  '">'
const select = (a, items, v) =>
  '<select ' +
  id(a) +
  ' aria-label="' +
  a +
  '">' +
  items
    .map(
      ([k, t]) =>
        '<option value="' +
        h(k) +
        '" ' +
        (String(k) === String(v) ? 'selected' : '') +
        '>' +
        h(t) +
        '</option>',
    )
    .join('') +
  '</select>'
const bar = (t) => '<div class="tools">' + t + '</div>'
const foot = (t) => '<div class="status">' + t + '</div>'
const primary = (a, t, x) => B(a, t, x, 'primary')
const proj = primary('window-project', '↗　投送')
const routes = ['/Demo', '/Documents', '/Downloads', '/System', '/Snapshots', '/Trash']
const labels = ['示例', '文档', '下载', '系统', '快照', '回收站']
const fmt = (n) => (n / 1048576).toFixed(2)
const color = ['#2678ed', '#15b99d', '#ff894a', '#8562d9', '#e95283']
const rateList = [0.25, 0.5, 1, 1.5, 2, 4].map((n) => [n, n + ' ×'])
export const sysButtons = (t) => {
  const a = target(t.id)
  return (
    (t.paused ? B('system-resume', '▷ 继续', a) : B('system-pause', 'Ⅱ 暂停', a)) +
    B('system-step', '单步', a + ' title="1/30 秒"') +
    select('system-rate', rateList, t.rate).replace('<select', '<select ' + a) +
    B('system-snap', '快照', a) +
    B('system-restart', '重启', a) +
    B('kernel-open', '内核', a)
  )
}
export function tree(s, m) {
  const snaps = Object.keys(s.files).filter((x) => x.endsWith('.snap'))
  return (
    bar(
      '<b translate="no">' +
        h(systemName(s)) +
        '</b>　/　直属实例 ' +
        s.children.length +
        '<i></i>' +
        primary('new-child', '＋ 新建子系统'),
    ) +
    '<div class="scroll cards">' +
    s.children
      .map(
        (t) =>
          '<section><div class="tools">' +
          icon('systems') +
          B('switch', h(t.name), target(t.id) + ' translate="no"') +
          '<i></i><span>' +
          h(t.error || (t.paused ? '暂停' : '运行中')) +
          '</span></div>' +
          bar(
            sysButtons(t) +
              B('system-pair', '运行 A/B', target(t.id)) +
              B('system-stop', '停止', target(t.id)),
          ) +
          foot(
            t.ps
              .filter((p) => ['A', 'B'].includes(p.name))
              .map((p) => p.name + ' · ' + (p.v.count || 0) + '　PC ' + p.pc)
              .join(' 　 ') +
              '　内核 ' +
              t.kwork +
              '　余 ' +
              (t.stats.left || 0),
          ) +
          '</section>',
      )
      .join('') +
    '<h3>本地快照</h3>' +
    snaps
      .map((path) =>
        bar(
          '<b translate="no">' +
            h(base(path)) +
            '</b><i></i>' +
            B('restore', '恢复', fileAttr(path)) +
            B('fork', '分叉', fileAttr(path)) +
            B('export', '导出', fileAttr(path)),
        ),
      )
      .join('') +
    (!snaps.length ? '<p>在子系统标题栏选择「快照」，在此恢复或分叉。</p>' : '') +
    '</div>'
  )
}
function files(s, w) {
  const d = w.data,
    paths = s.parentId
      ? d.names
      : Object.keys(s.files)
          .filter((k) => k.slice(0, k.lastIndexOf('/')) === w.path)
          .sort()
  return (
    bar(
      B('up', '↑') +
        input('files-path', w.path, 180) +
        B('files-new-file', '＋ 文件') +
        B('files-new-folder', '＋ 目录') +
        B('import', '导入') +
        B('export', '导出'),
    ) +
    bar(
      [
        ['open', '打开'],
        ['edit', '编辑'],
        ['copy', '复制'],
        ['cut', '剪切'],
        ['paste', '粘贴'],
        ['rename', '重命名'],
        ['delete', '移到回收站'],
        ['recover', '还原'],
      ]
        .map(([key, t]) => B('files-' + key, t))
        .join(''),
    ) +
    '<div class="explorer"><nav>' +
    routes
      .map((p, i) =>
        B(
          'files-nav',
          icon(i === 3 ? 'systems' : 'files') + labels[i],
          fileAttr(p),
          w.path === p ? 'on' : '',
        ),
      )
      .join('') +
    '</nav><div class="listing scroll" ' +
    id('files-list') +
    ' aria-label="' +
    h(w.path) +
    '" data-file-path="' +
    h(w.path) +
    '">' +
    paths
      .filter((p) => Object.hasOwn(s.files, p))
      .map((p) =>
        B(
          'files-item',
          icon(s.files[p] === null ? 'files' : kind(p)) +
            '<span>' +
            h(base(p)) +
            '</span><small>' +
            (s.files[p] === null ? '文件夹' : ((s.files[p].length * 2) / 1024).toFixed(1) + ' KB') +
            '</small>',
          fileAttr(p) + ' aria-label="' + h(base(p)) + '"',
          d.selected.includes(p) ? 'on' : '',
        ),
      )
      .join('') +
    '</div></div>' +
    foot(
      '<span translate="no">' +
        h(w.path) +
        '</span>　·　' +
        paths.length +
        (language() === 'en' ? (paths.length === 1 ? ' item　　' : ' items　　') : ' 项　　') +
        d.selected.length +
        ' 项已选',
    )
  )
}
function tasks(s, m) {
  const t = s.stats,
    st = { recv: '等待消息', sleep: '计时等待', ready: '就绪', error: '异常', ended: '结束' }
  const row = (p) => {
    const child = find(s, p.child),
      running = live(p)
    const attr = val(p.id)
    return (
      '<tr><td>' +
      p.id +
      '</td><td>' +
      (p.path && p.name === base(p.path) ? '<span translate="no">' + h(p.name) + '</span>' : h(p.name)) +
      '<small>' +
      h(
        p.error ||
          (child
            ? '内核 ' +
              (child.stats.kernel || 0) +
              ' / 内部 ' +
              ((child.stats.used || 0) - (child.stats.kernel || 0))
            : 'PC ' +
              (p.pc ?? '–') +
              ' · 消息 ' +
              (p.queue?.length || 0) +
              (p.v?.count != null ? ' · n=' + p.v.count : '')),
      ) +
      '</small></td><td>' +
      h(
        child?.error
          ? '内核错误'
          : child?.paused || p.suspended
            ? '挂起'
            : p.spent && p.state === 'ready'
              ? '运行'
              : st[p.state],
      ) +
      '</td><td>' +
      (p.spent || 0) +
      ' / ' +
      p.work +
      '</td><td>' +
      (p.pending?.cost ?? p.load ?? 0) +
      '</td><td>' +
      fmt((p.mem || 0) + (p.gpu || 0) + (p.queueBytes || 0)) +
      '</td><td>' +
      (running
        ? input(
            p.child ? 'tasks-grant' : 'limit',
            p.limit,
            76,
            'number',
            attr + (child ? target(child.id) : ''),
          )
        : '') +
      '</td><td>' +
      (running ? B('suspend', p.suspended ? '继续' : '挂起', attr) + B('end', '结束', attr) : '') +
      '</td></tr>'
    )
  }
  return (
    bar(
      '预算 ' +
        input('tasks-budget', s.budget, 84, 'number') +
        ' 内存 MiB ' +
        input('tasks-memory', s.ram / 1048576, 72, 'number') +
        ' 磁盘 MiB ' +
        input('tasks-storage', s.storage / 1048576, 72, 'number'),
    ) +
    '<div class="meters">' +
    [
      ['支出 / 拨付', (t.used || 0) + ' / ' + (t.grant || 0)],
      ['内核 / 剩余', (t.kernel || 0) + ' / ' + (t.left || 0)],
      ['内存 · MiB', fmt(memory(s))],
      ['磁盘 · MiB', fmt(used(s))],
    ]
      .map(([a, b]) => '<section>' + a + '<strong>' + b + '</strong></section>')
      .join('') +
    '</div><div class="scroll"><table class="proc"><thead><tr>' +
    ['PID', '进程', '状态', '本步 / 累计', '未付', 'MiB', '上限', '管理']
      .map((n) => '<th>' + n + '</th>')
      .join('') +
    '</tr></thead><tbody>' +
    s.ps.map(row).join('') +
    s.windows
      .filter((w) => w.appId === 'browser')
      .flatMap((w) => w.data.tabs || [])
      .map((t) => '<tr><td colspan="8">Chromium 网页 · ' + h(t.url) + ' · 不计指令</td></tr>')
      .join('') +
    '</tbody></table></div>' +
    foot(s.id + '　·　步 ' + s.steps + '　·　内核累计 ' + s.kwork + '　·　总支出 ' + s.total)
  )
}
function plot(d) {
  const rows = d.points,
    count = rows.length
  if (!count)
    return (
      '<div class="blank">' +
      icon('charts') +
      '<h3>连接根桌面的工作簿</h3><p>选择区域、标签列和数值列，多个数值列用逗号分隔。</p></div>'
    )
  const vals = rows.flat().filter(Number.isFinite),
    lo = Math.min(0, ...vals),
    hi = Math.max(1, ...vals),
    step = 610 / count
  const y = (n) => 226 - (184 * (n - lo)) / (hi - lo)
  const x = (i) => 68 + (i + 0.5) * step
  const z = d.progress ?? 1
  const anim = (i, j) => (d.from?.[i]?.[j] || 0) * (1 - z) + (rows[i][j] || 0) * z
  let g = ''
  for (let i = 0; i <= 4; i++) {
    const v = lo + (i * (hi - lo)) / 4
    g +=
      '<path stroke="#dbe7f4" stroke-dasharray="4 4" d="M60 ' +
      y(v) +
      'H680"/><text x="51" y="' +
      (y(v) + 4) +
      '" text-anchor="end">' +
      Number(v.toFixed(2)) +
      '</text>'
  }
  for (let j = 0; j < d.legend.length; j++) {
    const c = color[j % color.length],
      width = (step * 0.65) / d.legend.length
    if (d.chartType === 'line')
      g +=
        '<polyline fill="none" stroke="' +
        c +
        '" stroke-width="3" points="' +
        rows.map((r, i) => [x(i), y(anim(i, j))].join(',')).join(' ') +
        '"/>'
    rows.forEach((r, i) => {
      const xx = d.chartType === 'line' ? x(i) : x(i) - step * 0.325 + width * (j + 0.5),
        yy = y(anim(i, j)),
        v = r[j]
      g +=
        '<g ' +
        id('chart-select', val(i + ',' + j)) +
        ' style="cursor:pointer"><title>' +
        h(d.labels[i]) +
        ' · ' +
        h(d.legend[j]) +
        ' ' +
        (v ?? '无效公式') +
        '</title><g fill="' +
        c +
        '" stroke="' +
        (d.selected === i + ',' + j ? '#162942' : c) +
        '" stroke-width="2">' +
        (d.chartType === 'line'
          ? '<circle cx="' + xx + '" cy="' + yy + '" r="5"/>'
          : '<rect x="' +
            (xx - width * 0.43) +
            '" y="' +
            Math.min(y(0), yy) +
            '" width="' +
            width * 0.86 +
            '" height="' +
            Math.abs(y(0) - yy) +
            '" rx="4"/>') +
        '</g><text x="' +
        xx +
        '" y="' +
        (yy - 10) +
        '" text-anchor="middle" fill="' +
        c +
        '">' +
        (v == null ? '错误' : +v.toFixed(3)) +
        '</text></g>'
    })
  }
  return (
    '<svg viewBox="0 0 708 274" class="plot">' +
    g +
    d.labels
      .map((t, i) => '<text text-anchor="middle" x="' + x(i) + '" y="252">' + h(t) + '</text>')
      .join('') +
    '</svg>'
  )
}
function charts(el, s, w, d, r) {
  const list = r.windows.filter((w) => w.appId === 'spreadsheet')
  const sig = list.map((b) => b.id + b.path).join(',')
  if (!el.firstChild) {
    el.innerHTML =
      bar(
        '<select ' +
          id('chart-source') +
          ' aria-label="工作簿"></select>区域 ' +
          input('chart-range', d.range, 75) +
          ' 标签 ' +
          input('chart-label-column', d.label, 36) +
          ' 数值 ' +
          input('chart-series', d.series, 54) +
          primary('chart-connect', '连接') +
          B('chart-disconnect', '断开'),
      ) +
      bar(
        '<b class="legend"></b><i></i>' +
          select(
            'chart-type',
            [
              ['bar', '分组柱状图'],
              ['line', '折线图'],
            ],
            d.chartType,
          ) +
          (w.appId === 'projection' ? '' : proj),
      ) +
      '<div class="graph"></div>' +
      foot('')
  }
  const sel = el.querySelector('select')
  if (sel.dataset.sig !== sig) {
    sel.innerHTML = list.map((b) => kd(b.id, base(b.path))).join('') || kd('', '请打开工作簿')
    if (list.some((b) => b.id === d.source)) sel.value = d.source
    sel.dataset.sig = sig
  }
  const key = [
    d.version,
    d.token,
    d.progress,
    d.chartType,
    d.selected,
    d.connectionState,
    d.sourceTitle,
  ].join('|')
  if (el.key !== key) {
    el.key = key
    el.querySelector('.graph').innerHTML = plot(d)
    el.querySelector('.legend').innerHTML =
      h(base(d.sourceTitle)) +
      '　' +
      (d.legend || [])
        .map((t, i) => '<span style="color:' + color[i % 5] + '">● ' + h(t) + '</span>')
        .join('　')
    el.querySelector('[data-act=chart-type]').value = d.chartType
    el.querySelector('.status').textContent =
      d.connectionState +
      '　·　' +
      s.id +
      '　·　版本 ' +
      Math.max(0, d.version) +
      (d.points.flat().includes(null) ? '　·　含无效值' : '')
  }
}
function player(el, s, w, d, path) {
  if (!el.firstChild)
    el.innerHTML =
      bar(
        select(
          'player-open',
          (d.paths || Object.keys(s.files).filter((p) => p.endsWith('.scene'))).map((p) => [p, base(p)]),
          path,
        ) +
          B('rehearsal', '飞行排演') +
          B('rehearsal-controller', '飞控代码') +
          '<i></i>' +
          select(
            'player-camera',
            [
              ['show', '演出镜头'],
              ['follow', '跟随镜头'],
              ['free', '自由环绕'],
            ],
            d.camera.mode,
          ) +
          (w.appId === 'projection' ? '' : proj),
      ) +
      '<div class="panel">' +
      bar(
        '风速 ' +
          input('rehearsal-wind', d.wind, 58, 'number') +
          ' 航向 ° ' +
          input('rehearsal-heading', d.heading, 58, 'number') +
          ' 故障 s ' +
          input('rehearsal-fault', d.fault, 58, 'number', 'title="-1 关闭故障"') +
          primary('rehearsal-start', '开始排演') +
          B('continue', '从此续演') +
          B('record', '保存记录'),
      ) +
      '</div><div class="stage"><canvas ' +
      id('player-view') +
      ' aria-label="三维视图"></canvas><span class="hud"></span><span class="pick" ' +
      id('player-selection') +
      '></span></div>' +
      input('player-seek', 0, '100%', 'range', 'min="0" max="' + d.duration + '" step=".01"') +
      bar(
        B('player-stop', '■', 'title="停止"') +
          primary('player-play', '▶', 'title="播放"') +
          B('player-pause', 'Ⅱ', 'title="暂停"') +
          B('player-step', '▷│', 'title="下一帧"') +
          input('player-time', 0, 76, 'number', 'step=".01"') +
          '<span class="duration"></span><i></i>' +
          B('player-loop', '循环') +
          select('player-rate', rateList, d.rate),
      )
  const q = (a) => el.querySelector('[data-act="' + a + '"]'),
    c = q('player-view')
  el.querySelector('.panel').hidden = !d.panel
  const state = d.state
  el.querySelector('.hud').textContent =
    (d.live ? '排演' : '24 / ' + s.id) +
    '　' +
    (state.crash
      ? '撞击'
      : state.failed >= 0
        ? '旋翼故障'
        : state.landed
          ? '着陆'
          : d.playing
            ? '飞行中'
            : '暂停') +
    '　' +
    state.y.toFixed(1) +
    ' m　' +
    Math.round(state.rpm * 100) +
    '% RPM' +
    (d.live ? '　Δ ' + Math.round((d.interval || 0) * 1000) + ' ms' : '')
  el.querySelector('.pick').textContent = d.selection
  el.querySelector('.duration').textContent = '/ ' + d.duration.toFixed(2) + ' s'
  for (const [key, v] of Object.entries({
    'player-open': path,
    'player-camera': d.camera.mode,
    'player-seek': d.frameTime,
    'player-time': d.frameTime.toFixed(2),
    'player-rate': d.rate,
    'rehearsal-wind': d.wind,
    'rehearsal-heading': d.heading,
    'rehearsal-fault': d.fault,
  })) {
    const a = q(key)
    if (a !== document.activeElement && !a.matches(':active') && a.value !== String(v)) a.value = v
  }
  q('player-loop').classList.toggle('on', d.loop)
  const key = [
    d.scene.key,
    d.serial,
    d.frameTime,
    d.fxTime,
    JSON.stringify(d.camera),
    c.clientWidth,
    c.clientHeight,
  ].join('/')
  if (key !== el.key && c.clientWidth && c.clientHeight) {
    draw(c, d.scene, state, d.fxTime, d.camera)
    el.key = key
  }
}
export function mount(el, w, s, m, api) {
  const app = w.sourceAppId || w.appId
  if (['widgets', 'notifications', 'spreadsheet'].includes(app)) return mountHome(el, w, s, api)
  if (app === 'browser' && window.desktop) return mountBrowser(el, w, s, api)
  el.classList.add('app', app)
  let last = '',
    tick = 0
  function swap(html) {
    if (last === html) return
    if (
      document.activeElement?.matches('input,textarea,select') &&
      el.contains(document.activeElement) &&
      last
    )
      return
    const old = el.querySelector('.scroll')?.scrollTop || 0
    el.innerHTML = html
    last = html
    if (old && el.querySelector('.scroll')) el.querySelector('.scroll').scrollTop = old
  }
  return {
    update() {
      const src = w.sourceSystemId ? find(m.root, w.sourceSystemId) : s
      const d = w.sourceSystemId ? w.data.frame : w.data
      if (!d || !src) return
      if (s.parentId && !w.layout && !w.sourceAppId) return
      if (w.layout && w.layout !== app) {
        swap('<div class="blank">' + h(w.layout) + '</div>')
        return
      }
      switch (app) {
        case 'player':
          player(el, src, w, d, w.data.path || w.path)
          break
        case 'charts':
          charts(el, src, w, d, m.root)
          break
        case 'files':
          swap(files(s, w))
          break
        case 'systems':
          swap(tree(s, m))
          break
        case 'tasks':
          if (++tick % 8 === 1) swap(tasks(s, m))
          break
        case 'editor': {
          if (!el.firstChild || el.filename !== w.path) {
            el.filename = w.path
            el.editorLanguage = null
            el.innerHTML =
              bar(
                input('editor-filename', d.filename, 250) +
                  B('editor-new', '新建') +
                  primary('editor-save', '保存') +
                  B('editor-run', '▷ 运行') +
                  B('editor-compile', '自举编译器'),
              ) +
              '<textarea spellcheck="false" ' +
              id('editor-text') +
              '></textarea>' +
              '<div class="status" translate="no"></div>'
            el.querySelector('textarea').value = d.text
          }
          if (el.editorLanguage !== language()) {
            el.editorLanguage = language()
            el.querySelector('textarea').setAttribute('aria-label', tr('程序正文'))
          }
          el.querySelector('.status').textContent =
            tr(d.dirty ? '● 未保存　' : '已同步　') + w.path + '　·　Tide VM'
          break
        }
        case 'console': {
          const p = proc(s, d.pid)
          if (!p) return
          if (p.picture?.kind === 'scene') {
            if (!el.querySelector('canvas')) el.innerHTML = '<div class="stage"><canvas></canvas></div>'
            const c = el.querySelector('canvas'),
              key = [c.clientWidth, c.clientHeight, p.picture.state.t, p.picture.scene.key].join('/')
            if (c.clientWidth && el.key !== key) {
              draw(c, p.picture.scene, p.picture.state)
              el.key = key
            }
            break
          }
          swap(
            '<pre>' +
              h(p.out.join('\n')) +
              '</pre>' +
              (p.picture
                ? '<svg width="340" height="100"><circle r="15" fill="#32c8c3" cx="' +
                  (+p.picture.arg || 0) +
                  '" cy="50"/></svg>'
                : '') +
              foot('PID ' + p.id + '　' + h(p.error || p.state) + '　PC ' + p.pc + '　' + h(p.v.count ?? '')),
          )
          break
        }
        case 'settings': {
          const a = s.settings
          swap(
            '<div class="scroll prefs"><h2>个性化</h2><p>' +
              B('language-toggle', language() === 'zh' ? 'English' : '简体中文', 'translate="no"') +
              '</p><p>系统名称　' +
              input('rename-system', systemName(s), 175) +
              '</p><h3>桌面背景</h3>' +
              ['海岬', '暮光', '极夜', '暖阳']
                .map((t, i) =>
                  B(
                    'settings-wallpaper',
                    '<span class="paper wall' + i + '"></span>' + t,
                    val(i),
                    a.wall === i ? 'on' : '',
                  ),
                )
                .join('') +
              '<h3>强调色</h3>' +
              ['#1477df', '#6455d9', '#007f74', '#b34f37', '#cc3672']
                .map((c) =>
                  B(
                    'settings-accent',
                    '<span style="background:' + c + '"></span>',
                    val(c) + ' aria-label="' + c + '"',
                    c === a.accent ? 'on' : '',
                  ),
                )
                .join('') +
              '<h3>界面缩放</h3>' +
              [0.85, 1, 1.1, 1.25]
                .map((v) => B('settings-scale', Math.round(v * 100) + '%', val(v), v === a.scale ? 'on' : ''))
                .join('') +
              '<p>' +
              B('quiet', '免打扰　' + (s.dnd ? '开' : '关')) +
              '</p></div>',
          )
          break
        }
        case 'help':
          swap(
            '<article class="scroll">' +
              (language() === 'en'
                ? (manual.guideEN || manual.guide) + flightGuideEN
                : manual.guide + flightGuide) +
              '</article>',
          )
          break
        case 'browser':
          swap(
            '<div class="blank">' +
              icon('browser') +
              '<h3>联网浏览器仅在 Windows 桌面版提供</h3><p>下载源代码，在项目目录运行 npm ci 和 npm start。</p></div>',
          )
          break
      }
      if (d.tools) {
        const prefix = { charts: 'chart', files: 'files', player: 'player' }[app]
        const controls = {
          charts: 'source range label-column series connect disconnect type',
          files: 'open edit copy cut paste rename delete recover',
          player: 'stop play pause step time loop rate',
        }[app]
        if (controls)
          for (const k of controls.split(' ')) {
            const item = el.querySelector('[data-act="' + prefix + '-' + k + '"]')
            if (item) item.hidden = !d.tools.includes(k)
          }
      }
    },
  }
}
