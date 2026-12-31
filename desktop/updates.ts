import { app } from 'electron';
import { autoUpdater } from 'electron-updater';
import type { UpdateState } from '../shared/types.ts';
import type { Updates } from '../app3/src/server.ts';

const EVERY = 4 * 60 * 60 * 1000;

/** Procura versões novas nas Releases do GitHub, descarrega-as e instala-as quando a pessoa quiser ou ao sair. */
export function createUpdates(beforeInstall: () => Promise<void>): Updates & { start: () => void; onReady: (f: () => void) => void } {
  let state: UpdateState = { current: app.getVersion(), status: 'parado' };
  let changed = () => {}, ready = () => {};
  const set = (s: Partial<UpdateState>) => { state = { ...state, ...s }; changed(); };

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('checking-for-update', () => set({ status: 'procurar' }));
  autoUpdater.on('update-not-available', () => set({ status: 'atual' }));
  autoUpdater.on('update-available', (i) => set({ status: 'descarregar', version: i.version, percent: 0 }));
  autoUpdater.on('download-progress', (p) => { const percent = Math.floor(p.percent); if (percent !== state.percent) set({ percent }); });
  autoUpdater.on('update-downloaded', (i) => { set({ status: 'pronta', version: i.version }); ready(); });
  autoUpdater.on('error', (e) => { console.error(e); set({ status: 'erro' }); }); // sem internet, por exemplo: o jogo continua

  const check = () => {
    if (!app.isPackaged || ['procurar', 'descarregar', 'pronta'].includes(state.status)) return;
    void autoUpdater.checkForUpdates().catch(() => {}); // o erro já chegou pelo evento
  };
  return {
    get: () => state,
    subscribe: (f) => { changed = f; },
    onReady: (f) => { ready = f; },
    check,
    install: async () => {
      if (state.status !== 'pronta') return;
      await beforeInstall();
      autoUpdater.quitAndInstall(true, true); // em silêncio, e volta a abrir
    },
    start: () => { check(); setInterval(check, EVERY); },
  };
}
