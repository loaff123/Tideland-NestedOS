import { language, tr } from './i18n.js'
const paths = {
  back: 'M20 12H4m7-7-7 7 7 7',
  forward: 'M4 12h16m-7-7 7 7-7 7',
  reload: 'M20 4v6h-6 M20 10a8.3 8.3 0 1 0-1 7',
  stop: 'M5 5h14v14H5Z',
  close: 'M6 6l12 12m0-12L6 18',
  add: 'M5 12h14M12 5v14',
  go: 'M5 12h14m-6-6 6 6-6 6',
  globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M2 12h20M12 2q-9 10 0 20 9-10 0-20',
  compass: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M16 8l-3 6-5 2 3-6Z',
}
const symbol = (name) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="' +
  paths[name] +
  '"/></svg>'
function make(parent, tag, cls, label = '') {
  const el = document.createElement(tag)
  el.className = cls
  el.textContent = label
  parent.append(el)
  return el
}
function button(parent, id, label, image, action) {
  const b = make(parent, 'button', 'tb-btn')
  b.type = 'button'
  b.title = label
  b.setAttribute('aria-label', label)
  b.dataset.testid = 'browser-' + id
  b.innerHTML = image ? symbol(image) : ''
  b.onclick = action
  return b
}
function webAddress(input) {
  const s = input.trim()
  if (!s) return
  try {
    const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(s) && !/^[^/:]+:\d+(\/|$)/.test(s)
    const url = new URL(hasScheme ? s : 'https://' + s)
    if (['https:', 'http:'].includes(url.protocol)) return url.href
  } catch {
    /* The address field will explain the error. */
  }
}

export function mountBrowser(el, w, s, api) {
  const app = make(el, 'section', 'tl-browser')
  const tabs = (w.data.tabs = [])
  if (!window.desktop?.onNewTab) {
    const panel = make(app, 'div', 'tb-landing')
    panel.innerHTML =
      symbol('compass') +
      '<h2>网页浏览器仅限 Windows 桌面版</h2><p>网页版可体验各层桌面与本地应用。请在项目目录运行 <code>npm start</code>，使用内嵌 Chromium 访问外部网页。</p>'
    return {
      update() {},
      destroy() {
        app.remove()
      },
    }
  }

  // Store only the tab metadata on the root. No DOM or Chromium handles
  // cross into the simulation or the state returned by bench.inspect().
  const handles = new Map()
  let active,
    serial = 0,
    disposed = false,
    locale = language()
  const bar = make(app, 'div', 'tb-strip')
  const list = make(bar, 'div', 'tb-tabs')
  button(bar, 'new-tab', '新建标签页', 'add', () => add())
  const nav = make(app, 'div', 'tb-nav')
  const back = button(nav, 'back', '后退', 'back', () => page()?.goBack())
  const forward = button(nav, 'forward', '前进', 'forward', () => page()?.goForward())
  const reload = button(nav, 'reload', '刷新', 'reload', () => {
    if (active.loadState === 'error') navigate(active, active.url)
    else page()?.reload()
  })
  const stop = button(nav, 'stop', '停止加载', 'stop', () => {
    page()?.stop()
    active.loadState = 'stopped'
    sync()
  })
  const box = make(nav, 'div', 'tb-address')
  box.innerHTML = symbol('globe')
  const input = make(box, 'input', 'tb-field')
  input.type = 'text'
  input.placeholder = '输入网址，按 Enter 访问'
  input.dataset.testid = 'browser-address'
  input.setAttribute('aria-label', '网址')
  input.spellcheck = false
  input.autocomplete = 'off'
  input.onfocus = () => input.select()
  const go = () => {
    const url = webAddress(input.value)
    if (url) {
      input.blur()
      navigate(active, url)
    } else {
      api.notify('请输入有效的 HTTP 或 HTTPS 网址')
      input.focus()
    }
  }
  input.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) go()
    if (e.key === 'Escape') {
      input.value = active.url
      input.blur()
    }
  }
  button(box, 'go', '前往', 'go', go)
  const status = make(nav, 'small', 'tb-status')
  status.setAttribute('aria-live', 'polite')
  const content = make(app, 'div', 'tb-content')
  const names = {
    idle: '新标签页',
    loading: '加载中…',
    loaded: '已加载',
    stopped: '已停止',
    error: '加载失败',
  }

  function page() {
    const h = handles.get(active)
    return h?.attached ? h.view : null
  }
  function sync() {
    if (disposed || !active) return
    for (const tab of tabs) {
      const { badge, caption, pane, entry, error, detail } = handles.get(tab)
      const selected = tab === active
      tab.active = selected
      entry.classList.toggle('chosen', selected)
      entry.classList.toggle('loading', tab.loadState === 'loading')
      badge.translate = false
      badge.title = caption.textContent = tab.title || tab.url || tr('新标签页')
      badge.setAttribute('aria-label', badge.title)
      badge.setAttribute('aria-pressed', selected)
      pane.hidden = !selected
      error.hidden = tab.loadState !== 'error'
      detail.textContent = tab.error || ''
    }
    if (document.activeElement !== input) input.value = active.url
    const busy = active.loadState === 'loading'
    app.classList.toggle('busy', busy)
    status.textContent = names[active.loadState]
    reload.hidden = busy
    stop.hidden = !busy
    reload.disabled = !active.url
    back.disabled = !page()?.canGoBack()
    forward.disabled = !page()?.canGoForward()
  }
  function choose(tab) {
    active = tab
    input.value = tab.url
    sync()
    const { entry } = handles.get(tab)
    list.scrollLeft = Math.max(0, entry.offsetLeft - list.clientWidth + entry.offsetWidth)
    if (!tab.url) input.focus()
  }
  function remove(tab) {
    const index = tabs.indexOf(tab)
    if (index === -1) return
    const h = handles.get(tab)
    handles.delete(tab)
    h.entry.remove()
    h.pane.remove()
    tabs.splice(index, 1)
    if (!tabs.length) add()
    else if (tab === active) choose(tabs[Math.min(index, tabs.length - 1)])
    else sync()
  }
  function add(url) {
    const tab = { windowId: w.id, tabId: w.id + '-tab-' + ++serial, title: '', url: '', loadState: 'idle' }
    tabs.push(tab)
    const entry = make(list, 'div', 'tb-entry')
    const badge = button(entry, 'tab', '新标签页', 'globe', () => choose(tab))
    badge.dataset.tabId = tab.tabId
    const caption = make(badge, 'span', 'tb-caption')
    const close = button(entry, 'close-tab', '关闭标签页', 'close', () => remove(tab))
    close.dataset.tabId = tab.tabId
    const pane = make(content, 'div', 'tb-pane')
    const start = make(pane, 'div', 'tb-landing')
    start.innerHTML = symbol('compass') + '<h2>从这里出发</h2><p>在上方输入网址，或选择常用网站。</p>'
    const links = make(start, 'div', 'tb-links')
    for (const [name, domain] of [
      ['哔哩哔哩', 'www.bilibili.com'],
      ['维基百科', 'zh.wikipedia.org'],
      ['MDN', 'developer.mozilla.org'],
    ]) {
      const link = make(links, 'button', 'tb-link', name)
      link.onclick = () => navigate(tab, 'https://' + domain + '/')
    }
    const error = make(pane, 'div', 'tb-landing tb-error')
    error.innerHTML = symbol('globe') + '<h2>无法打开网页</h2>'
    const detail = make(error, 'p', 'tb-detail')
    make(error, 'button', 'tb-link', '重新加载').onclick = () => navigate(tab, tab.url)
    handles.set(tab, { entry, pane, start, badge, caption, error, detail })
    choose(tab)
    if (url) navigate(tab, url)
  }
  function navigate(tab, url) {
    const h = handles.get(tab)
    tab.url = url
    tab.error = ''
    tab.title = ''
    tab.loadState = 'loading'
    h.start.hidden = true
    if (h.view && !h.crashed && h.attached) {
      h.view.loadURL(url).catch((err) => {
        if (
          handles.has(tab) &&
          tab.url === url &&
          tab.loadState !== 'stopped' &&
          !String(err).includes('ERR_ABORTED')
        ) {
          tab.loadState = 'error'
          tab.error = String(err).match(/ERR_[A-Z_]+/)?.[0] || '请检查网络后重试'
          sync()
        }
      })
      sync()
      return
    }
    h.view?.remove()
    const view = (h.view = document.createElement('webview'))
    h.attached = false
    h.crashed = false
    view.setAttribute('partition', 'tideland-web')
    // Chromium forwards window.open to our main-process handler, which
    // always denies native windows and redirects valid URLs to a new tab.
    view.setAttribute('allowpopups', '')
    view.setAttribute('aria-label', tr('网页内容'))
    view.dataset.tabId = tab.tabId
    const on = (event, fn) =>
      view.addEventListener(event, (e) => {
        if (disposed || !handles.has(tab) || h.view !== view) return
        fn(e)
        sync()
      })
    on('did-attach', () => {
      h.attached = true
    })
    on('dom-ready', () => {
      h.attached = true
    })
    on('did-start-navigation', (e) => {
      if (!e.isMainFrame || e.isInPlace) return
      tab.url = webAddress(e.url) || tab.url
      tab.loadState = 'loading'
      tab.error = ''
    })
    on('did-navigate', (e) => {
      tab.url = webAddress(e.url) || tab.url
    })
    on('did-navigate-in-page', (e) => {
      if (e.isMainFrame) tab.url = webAddress(e.url) || tab.url
    })
    on('page-title-updated', (e) => {
      tab.title = e.title
    })
    on('did-fail-load', (e) => {
      if (!e.isMainFrame || e.errorCode === -3) return
      tab.loadState = 'error'
      tab.error = e.errorDescription + ' · ' + e.errorCode
    })
    on('did-stop-loading', () => {
      if (tab.loadState === 'loading') tab.loadState = 'loaded'
    })
    on('render-process-gone', (e) => {
      h.crashed = true
      h.attached = false
      tab.loadState = 'error'
      tab.error = '网页进程已停止 · ' + e.details.reason
    })
    on('close', () => remove(tab))
    view.src = url
    h.pane.prepend(view)
    sync()
  }
  const releaseFocus = window.desktop.onGuestFocus((id) => {
    if (!disposed && page()?.getWebContentsId() === id) api.focus?.(w)
  })
  const unsubscribe = window.desktop.onNewTab((id, url) => {
    if (disposed || !webAddress(url)) return
    for (const handle of handles.values()) {
      if (handle.attached && handle.view.getWebContentsId() === id) {
        add(url)
        break
      }
    }
  })
  add()
  return {
    update() {
      if (locale !== language()) {
        locale = language()
        sync()
        for (const handle of handles.values()) handle.view?.setAttribute('aria-label', tr('网页内容'))
      }
    },
    destroy() {
      disposed = true
      releaseFocus()
      unsubscribe()
      app.remove()
      handles.clear()
      tabs.length = 0
    },
  }
}
