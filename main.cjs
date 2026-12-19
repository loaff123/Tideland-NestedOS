const { app, BrowserWindow, Menu, net, protocol, session } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const title = 'Tideland · 潮汐桌面'
const landing = 'tideland://desktop/index.html'
const webPartition = 'tideland-web'
const flag = (key) => {
  const name = '--' + key
  const i = process.argv.indexOf(name)
  return i >= 0
    ? process.argv[i + 1]
    : process.argv.find((v) => v.startsWith(name + '='))?.slice(name.length + 1)
}
const dimension = (key, fallback) => {
  const n = Number(flag(key))
  return Number.isInteger(n) && n > 0 && n <= 8192 ? n : fallback
}
const dataDir = flag('data-dir')
if (dataDir) {
  const dir = path.resolve(dataDir)
  fs.mkdirSync(dir, { recursive: true })
  app.setPath('userData', dir)
  app.setPath('sessionData', dir)
}
if (flag('remote-debugging-port')) {
  app.commandLine.appendSwitch('remote-debugging-address', '127.0.0.1')
  app.commandLine.appendSwitch('remote-debugging-port', flag('remote-debugging-port'))
}
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')
app.commandLine.appendSwitch('disable-renderer-backgrounding')
app.commandLine.appendSwitch('disable-background-timer-throttling')
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion')
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'tideland',
    privileges: { standard: true, secure: true, supportFetchAPI: true },
  },
])

function serveApp(request) {
  const { hostname, pathname } = new URL(request.url)
  let name
  try {
    name = decodeURIComponent(pathname.slice(1))
  } catch {
    return new Response(null, { status: 400 })
  }
  // Only app assets belong to this origin. It is registered on the desktop
  // session alone. In particular no access to profiles or shell entrypoints.
  if (
    hostname !== 'desktop' ||
    !/^(?:index\.html|(?:操作说明|使用指南)\.md|(?:(?:src|vendor|assets)\/(?:[\w-]+\/)*)?[\w.\-\u4e00-\u9fff]+\.(?:js|css|ico|svg|png|jpe?g|webp|woff2|json))$/.test(
      name,
    ) ||
    name.startsWith('.')
  ) {
    return new Response(null, { status: 403 })
  }
  return net.fetch(pathToFileURL(path.join(__dirname, name)).href)
}
function httpUrl(url) {
  try {
    return ['https:', 'http:'].includes(new URL(url).protocol)
  } catch {
    return false
  }
}

function isolateGuests(host) {
  const web = session.fromPartition(webPartition)
  web.setPermissionRequestHandler((_contents, _permission, done) => done(false))
  web.setPermissionCheckHandler(() => false)
  web.on('will-download', (event) => event.preventDefault())
  web.webRequest.onBeforeRequest(({ url, resourceType }, done) => {
    const unsafe = resourceType === 'mainFrame' ? !httpUrl(url) : /^(file|tideland|devtools):/i.test(url)
    done({ cancel: unsafe })
  })
  // Never navigate the desktop origin into another page.
  host.on('will-navigate', (event) => event.preventDefault())
  host.setWindowOpenHandler(() => ({ action: 'deny' }))
  host.on('will-attach-webview', (event, prefs, params) => {
    if (!httpUrl(params.src) || params.partition !== webPartition) {
      event.preventDefault()
      return
    }
    delete prefs.preload
    delete prefs.preloadURL
    Object.assign(prefs, {
      nodeIntegration: false,
      nodeIntegrationInWorker: false,
      nodeIntegrationInSubFrames: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      webviewTag: false,
      allowRunningInsecureContent: false,
      backgroundThrottling: false,
      disableHtmlFullscreenWindowResize: true,
    })
  })
  host.on('did-attach-webview', (_event, guest) => {
    const guard = (e) => {
      if (!httpUrl(e.url)) e.preventDefault()
    }
    guest.on('will-navigate', guard)
    guest.on('will-redirect', guard)
    guest.on('before-mouse-event', (_e, mouse) => {
      if (mouse.type === 'mouseDown' && !host.isDestroyed()) host.send('tideland:guest-focus', guest.id)
    })
    guest.setWindowOpenHandler(({ url }) => {
      if (httpUrl(url) && !host.isDestroyed()) host.send('tideland:new-tab', guest.id, url)
      return { action: 'deny' }
    })
  })
}

let desktop
app
  .whenReady()
  .then(() => {
    protocol.handle('tideland', serveApp)
    Menu.setApplicationMenu(null)
    const width = dimension('width', 1440),
      height = dimension('height', 900)
    desktop = new BrowserWindow({
      title,
      useContentSize: true,
      width,
      height,
      backgroundColor: '#144155',
      show: false,
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        sandbox: true,
        nodeIntegration: false,
        contextIsolation: true,
        webviewTag: true,
        backgroundThrottling: false,
        disableHtmlFullscreenWindowResize: true,
      },
    })
    isolateGuests(desktop.webContents)
    desktop.on('page-title-updated', (event) => event.preventDefault())
    desktop.once('ready-to-show', () => {
      // Reapply the requested client size once the Windows frame metrics exist.
      desktop.setContentSize(width, height)
      desktop.show()
    })
    return desktop.loadURL(landing)
  })
  .catch((error) => {
    console.error(error)
    app.exit(1)
  })
app.on('window-all-closed', () => app.quit())
