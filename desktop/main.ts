import { BrowserWindow, Menu, app, dialog, shell } from 'electron';
import { join } from 'node:path';
import { createUpdates } from './updates.ts';
import { startServer, type HotelServer } from '../app3/src/server.ts';

let server: HotelServer | null = null;
let win: BrowserWindow | null = null;

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win?.isMinimized()) win.restore(); win?.focus(); });
  void app.whenReady().then(open).catch((e: unknown) => {
    dialog.showErrorBox('Grande Hotel', `Não foi possível abrir o jogo.\n\n${e instanceof Error ? e.message : String(e)}`);
    app.quit();
  });
}

async function open() {
  // A API corre dentro da aplicação e só responde neste computador.
  const updates = createUpdates(async () => { const s = server; server = null; await s?.close(); });
  server = await startServer({ dataDir: app.getPath('userData'), webDir: join(__dirname, '..'), updates });
  const { origin } = new URL(server.url);
  Menu.setApplicationMenu(Menu.buildFromTemplate([{ label: 'Ver', submenu: [
    { role: 'zoomIn', label: 'Aproximar', accelerator: 'CmdOrCtrl+Plus' }, { role: 'zoomIn', visible: false, accelerator: 'CmdOrCtrl+=' },
    { role: 'zoomOut', label: 'Afastar' }, { role: 'resetZoom', label: 'Tamanho normal' }, { role: 'togglefullscreen', label: 'Ecrã inteiro' }, { role: 'quit', label: 'Sair' },
  ] }]));
  win = new BrowserWindow({ width: 1440, height: 900, minWidth: 900, minHeight: 620, show: false, title: 'Grande Hotel', backgroundColor: '#0d1216', autoHideMenuBar: true, webPreferences: { sandbox: true, contextIsolation: true } });
  win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) void shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (new URL(url).origin !== origin) e.preventDefault(); });
  win.once('ready-to-show', () => { win?.maximize(); win?.show(); });
  await win.loadURL(server.url);
  // Usado nos testes: instala a atualização assim que chega, sem esperar por um clique.
  if (process.argv.includes('--teste-atualizacao')) updates.onReady(() => void updates.install());
  if (!process.argv.includes('--teste')) updates.start();
  // Verificação automática do pacote: abre, confirma que a página desenhou e sai.
  if (process.argv.includes('--teste')) {
    const text = (await win.webContents.executeJavaScript('new Promise(r => setTimeout(() => r(document.body.innerText), 3000))')) as string;
    await server.close();
    app.exit(text.includes('Grande Hotel') ? 0 : 1);
  }
}

app.on('window-all-closed', () => app.quit());
app.on('before-quit', (e) => {
  if (!server) return;
  e.preventDefault();
  const s = server;
  server = null;
  void s.close().finally(() => app.quit());
});
