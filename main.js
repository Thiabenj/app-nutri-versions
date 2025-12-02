const { app, BrowserWindow, ipcMain, Menu, MenuItem } = require('electron')
const path = require('path')
const { autoUpdater } = require("electron-updater")
const log = require("electron-log")

// Configurar logs detallados
log.transports.file.level = "info"
autoUpdater.logger = log
autoUpdater.autoDownload = true
autoUpdater.autoInstallOnAppQuit = true

let win

function createWindow () {
  win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    frame: false,
    show: false,
    icon: path.join(__dirname, 'icon.ico'),
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      devTools: true
    }
  })

  win.loadFile('index.html')

  // --- MENÚ CONTEXTUAL (Clic Derecho) ---
  win.webContents.on('context-menu', (event, params) => {
    const menu = new Menu()

    // 1. Si el usuario hace clic en un campo editable (Input/Textarea)
    if (params.isEditable) {
      menu.append(new MenuItem({ label: 'Deshacer', role: 'undo' }))
      menu.append(new MenuItem({ label: 'Rehacer', role: 'redo' }))
      menu.append(new MenuItem({ type: 'separator' }))
      menu.append(new MenuItem({ label: 'Cortar', role: 'cut' }))
      menu.append(new MenuItem({ label: 'Copiar', role: 'copy' }))
      menu.append(new MenuItem({ label: 'Pegar', role: 'paste' }))
      menu.append(new MenuItem({ type: 'separator' }))
      menu.append(new MenuItem({ label: 'Seleccionar todo', role: 'selectAll' }))
    } 
    // 2. Si el usuario seleccionó texto (pero no está editando)
    else if (params.selectionText && params.selectionText.trim().length > 0) {
      menu.append(new MenuItem({ label: 'Copiar', role: 'copy' }))
    }

    // Mostrar el menú solo si agregamos alguna opción
    if (menu.items.length > 0) {
      menu.popup({ window: win, x: params.x, y: params.y })
    }
  })

  win.maximize()
  win.show()
}

app.on('ready', () => {
  createWindow()
  
  // Buscar actualizaciones solo en producción (app empaquetada)
  if (app.isPackaged) {
    log.info('Iniciando verificación de actualizaciones...')
    // Esperar 3 segundos para que la ventana cargue completamente
    setTimeout(() => {
      autoUpdater.checkForUpdatesAndNotify()
    }, 3000)
  } else {
    log.info("Modo Desarrollo: Auto-updater deshabilitado")
  }
})

// --- EVENTOS DE AUTO-UPDATER ---
autoUpdater.on('checking-for-update', () => {
  log.info('🔍 Buscando actualizaciones...')
  win.webContents.send('checking_for_update')
})

autoUpdater.on('update-available', (info) => {
  log.info('✅ Actualización disponible:', info.version)
  win.webContents.send('update_available', info)
})

autoUpdater.on('update-not-available', (info) => {
  log.info('✅ Aplicación actualizada (versión actual:', info.version + ')')
  win.webContents.send('update_not_available', info)
})

autoUpdater.on('error', (err) => {
  log.error('❌ Error en auto-updater:', err)
  win.webContents.send('update_error', err.message)
})

autoUpdater.on('download-progress', (progressObj) => {
  const msg = `Descargando: ${progressObj.percent.toFixed(1)}% (${(progressObj.transferred / 1024 / 1024).toFixed(1)}MB / ${(progressObj.total / 1024 / 1024).toFixed(1)}MB)`
  log.info(msg)
  win.webContents.send('download_progress', progressObj)
})

autoUpdater.on('update-downloaded', (info) => {
  log.info('✅ Actualización descargada, lista para instalar')
  win.webContents.send('update_downloaded', info)
})

// --- IPC HANDLERS ---
ipcMain.on('check-for-update', () => {
  if (app.isPackaged) {
    log.info('🔄 Usuario solicitó buscar actualizaciones manualmente')
    autoUpdater.checkForUpdates()
  } else {
    // Simular respuesta en desarrollo
    log.info('Modo desarrollo: Simulando respuesta de actualización')
    win.webContents.send('update_not_available', { version: '1.0.1 (dev)' })
  }
})

ipcMain.on('restart_app', () => {
  log.info('🔄 Reiniciando aplicación para instalar actualización...')
  autoUpdater.quitAndInstall(false, true)
})

// --- CONTROL DE VENTANA ---
ipcMain.on('minimize-window', () => {
  const window = BrowserWindow.getFocusedWindow()
  if (window) window.minimize()
})

ipcMain.on('maximize-window', () => {
  const window = BrowserWindow.getFocusedWindow()
  if (window) {
    if (window.isMaximized()) window.unmaximize()
    else window.maximize()
  }
})

ipcMain.on('close-window', () => {
  const window = BrowserWindow.getFocusedWindow()
  if (window) window.close()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})