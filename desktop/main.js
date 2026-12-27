// Windows shell: serves the bundled game over app:// (ES modules and fetch do not work from file://).
const { app, BrowserWindow, protocol, net, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const root = path.join(__dirname, 'game');
const smoke = process.argv.includes('--smoke');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
if (smoke) {
  // build machines have no GPU
  app.commandLine.appendSwitch('use-gl', 'angle');
  app.commandLine.appendSwitch('use-angle', 'swiftshader');
  app.commandLine.appendSwitch('enable-unsafe-swiftshader');
} else {
  app.commandLine.appendSwitch('force_high_performance_gpu');
}

app.whenReady().then(async () => {
  protocol.handle('app', (request) => {
    const file = path.join(root, decodeURIComponent(new URL(request.url).pathname));
    if (!file.startsWith(root + path.sep)) return new Response('not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  const window = new BrowserWindow({
    width: 1280, height: 800, show: !smoke, backgroundColor: '#101923', autoHideMenuBar: true,
    webPreferences: { backgroundThrottling: false, sandbox: true, contextIsolation: true }
  });
  window.removeMenu();
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  window.webContents.on('will-navigate', (event, url) => { if (!url.startsWith('app://')) event.preventDefault(); });
  window.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') window.setFullScreen(!window.isFullScreen());
  });
  await window.loadURL('app://game/index.html');
  if (!smoke) return window.maximize();
  const started = Date.now();
  const poll = setInterval(async () => {
    const ready = await window.webContents.executeJavaScript('Boolean(window.TIA_CITY_TEST)').catch(() => false);
    if (ready || Date.now() - started > 240000) {
      clearInterval(poll);
      console.log(ready ? 'SMOKE OK' : 'SMOKE FAILED');
      app.exit(ready ? 0 : 1);
    }
  }, 1000);
});
app.on('window-all-closed', () => app.quit());
