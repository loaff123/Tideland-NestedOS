const { contextBridge, ipcRenderer } = require('electron')

if (process.isMainFrame) {
  contextBridge.exposeInMainWorld('desktop', {
    onGuestFocus(listener) {
      const forward = (_event, guestId) => listener(guestId)
      ipcRenderer.on('tideland:guest-focus', forward)
      return () => ipcRenderer.removeListener('tideland:guest-focus', forward)
    },
    onNewTab(listener) {
      const forward = (_event, guestId, url) => listener(guestId, url)
      ipcRenderer.on('tideland:new-tab', forward)
      return () => ipcRenderer.removeListener('tideland:new-tab', forward)
    },
  })
}
