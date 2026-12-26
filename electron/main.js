'use strict';

const { app, BrowserWindow, protocol, net, session, shell, dialog, Menu } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

// 应用内协议：把本地 renderer 目录当作一个稳定的源（origin），
// 这样 localStorage（座位历史/反重复缓存）能跨次启动保留，也不会被当成 file:// 走离线导入分支。
const SCHEME = 'placement';
const RENDERER_DIR = path.join(__dirname, 'renderer');
const APP_URL = `${SCHEME}://app/index.html`;

protocol.registerSchemesAsPrivileged([
  {
    scheme: SCHEME,
    privileges: {
      standard: true,
      secure: false,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true
    }
  }
]);

let mainWindow = null;
let splashWindow = null;

// 启动动画至少展示的时长（毫秒），在此期间主窗口在后台加载。
const SPLASH_MIN_MS = 4200;
// 极端情况下的兜底：即使主窗口还没 ready，也避免一直停在动画上。
const SPLASH_MAX_MS = 12000;
let splashStartedAt = 0;
let mainReady = false;
let mainRevealed = false;
let revealTimer = null;
let forceRevealTimer = null;

function revealMainWindow() {
  if (mainRevealed) return;
  mainRevealed = true;
  clearTimeout(revealTimer);
  clearTimeout(forceRevealTimer);

  // 先关闭置顶的启动动画，稍等片刻再显示主窗口：
  // 否则 Windows 关闭置顶窗口后会把焦点交还给之前的窗口（如聊天软件），
  // 主窗口虽然已显示，却容易被压在其他窗口后面。
  if (splashWindow && !splashWindow.isDestroyed()) {
    splashWindow.close();
  }
  splashWindow = null;

  setTimeout(() => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
  }, 180);
}

function maybeRevealMainWindow() {
  if (mainRevealed || !mainReady || !mainWindow) return;
  const elapsed = Date.now() - splashStartedAt;
  if (elapsed >= SPLASH_MIN_MS) {
    revealMainWindow();
    return;
  }
  clearTimeout(revealTimer);
  revealTimer = setTimeout(() => {
    if (mainReady) revealMainWindow();
  }, SPLASH_MIN_MS - elapsed);
}

function createSplashWindow() {
  splashStartedAt = Date.now();
  splashWindow = new BrowserWindow({
    width: 820,
    height: 600,
    center: true,
    frame: false,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    title: '元旦快乐 · 2027',
    backgroundColor: '#12030a',
    icon: path.join(__dirname, 'build', 'icon.ico'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  });

  splashWindow.once('ready-to-show', () => {
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.show();
      splashWindow.focus();
    }
  });

  // 关闭动画窗口（如用户 Alt+F4）时直接进入主界面
  splashWindow.on('closed', () => {
    splashWindow = null;
    if (!mainRevealed) revealMainWindow();
  });

  // Esc / Enter / 空格 可跳过动画
  splashWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'Escape' || input.key === 'Enter' || input.key === ' ') {
      event.preventDefault();
      revealMainWindow();
    }
  });

  splashWindow.loadFile(path.join(__dirname, 'splash', 'index.html'));
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 900,
    minWidth: 1000,
    minHeight: 680,
    title: 'iAxiom Placement System',
    backgroundColor: '#0b1220',
    center: true,
    show: false,
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'build', 'icon.ico'),
    webPreferences: {
      // 页面是本地 app 协议，向 http://47.108.28.79 拉取名单/规则属于跨源请求，
      // 该服务器未返回 CORS 头，这里放开同源限制与混合内容限制。
      webSecurity: false,
      allowRunningInsecureContent: true,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainReady = true;
    maybeRevealMainWindow();
  });

  mainWindow.loadURL(APP_URL);

  // 页面里的外链（访客页面等）一律用系统浏览器打开
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(`${SCHEME}://`)) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    }
  });

  // F5 / Ctrl+R 重新加载，F12 开发者工具
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const key = String(input.key || '').toLowerCase();
    if (input.key === 'F5' || (input.control && key === 'r')) {
      event.preventDefault();
      mainWindow.webContents.reload();
    } else if (input.key === 'F12') {
      event.preventDefault();
      mainWindow.webContents.toggleDevTools();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerAppProtocol() {
  protocol.handle(SCHEME, async (request) => {
    try {
      const url = new URL(request.url);
      let rel = decodeURIComponent(url.pathname || '/');
      if (rel === '/' || rel === '') rel = '/index.html';
      const filePath = path.normalize(path.join(RENDERER_DIR, rel));
      if (filePath !== RENDERER_DIR && !filePath.startsWith(RENDERER_DIR + path.sep)) {
        return new Response('Forbidden', { status: 403 });
      }
      if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        return new Response('Not Found', { status: 404 });
      }
      return net.fetch(pathToFileURL(filePath).toString());
    } catch (err) {
      return new Response('Bad Request', { status: 400 });
    }
  });
}

function registerDownloadHandler() {
  session.defaultSession.on('will-download', (event, item, webContents) => {
    const win = BrowserWindow.fromWebContents(webContents) || mainWindow;
    const suggested = item.getFilename() || '座位表.txt';
    const result = dialog.showSaveDialogSync(win, {
      title: '保存座位表',
      defaultPath: path.join(app.getPath('downloads'), suggested),
      filters: [
        { name: '文本文件', extensions: ['txt'] },
        { name: '所有文件', extensions: ['*'] }
      ]
    });
    if (result) {
      item.setSavePath(result);
    } else {
      item.cancel();
    }
  });
}

// 只允许运行一个实例，再打开时聚焦已有窗口
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    // 启动动画期间再次打开应用，聚焦动画窗口，避免主界面提前出现
    if (splashWindow && !splashWindow.isDestroyed()) {
      if (splashWindow.isMinimized()) splashWindow.restore();
      splashWindow.show();
      splashWindow.focus();
      return;
    }
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    registerAppProtocol();
    registerDownloadHandler();
    createSplashWindow();
    createWindow();
    forceRevealTimer = setTimeout(() => {
      if (!mainRevealed) {
        mainReady = true;
        revealMainWindow();
      }
    }, SPLASH_MAX_MS);
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
