import { useCallback, useEffect, useState } from 'react';
import type { Prefs, Snapshot } from './types.ts';

export async function api(method: string, path: string, body?: unknown): Promise<{ ok: boolean; message: string }> {
  try {
    const r = await fetch('/api' + path, {
      method, headers: body === undefined ? {} : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body),
    });
    const j = (await r.json()) as { message?: string; error?: string };
    return r.ok ? { ok: true, message: j.message ?? '' } : { ok: false, message: j.error ?? 'Algo correu mal.' };
  } catch {
    return { ok: false, message: 'O jogo não respondeu. Feche e volte a abrir a aplicação.' };
  }
}
export const act = (type: string, payload: object = {}) => api('POST', '/action', { type, ...payload });
export const setPrefs = (p: Partial<Prefs>) => api('PUT', '/prefs', p);

export function applyPrefs(p: Prefs) {
  const el = document.documentElement;
  el.dataset.theme = p.theme;
  el.dataset.contrast = p.contrast ? 'sim' : 'nao';
  el.dataset.calm = p.calm ? 'sim' : 'nao';
  el.style.setProperty('--scale', String(p.fontScale));
}

/** Estado do jogo em direto, enviado pela API. */
export function useSnapshot(): Snapshot | null {
  const [snap, set] = useState<Snapshot | null>(null);
  useEffect(() => {
    const es = new EventSource('/api/stream');
    es.onmessage = (e) => { const s = JSON.parse(e.data as string) as Snapshot; applyPrefs(s.prefs); set(s); };
    return () => es.close();
  }, []);
  return snap;
}

/** Espaço pausa; 1, 2 e 3 escolhem a velocidade. */
export function useClockKeys(speed: number | undefined, enabled: boolean) {
  const handler = useCallback((e: KeyboardEvent) => {
    if (!enabled || speed === undefined || e.ctrlKey || e.altKey || e.metaKey) return;
    if ((e.target as HTMLElement).closest('input, textarea, select, button, a, [role=button], [role=slider], [role=switch], dialog')) {
      if (e.key === ' ' || (e.target as HTMLElement).closest('input, textarea, select, dialog')) return;
    }
    if (e.key === ' ') { e.preventDefault(); void act('speed', { value: speed ? 0 : 1 }); }
    if (['1', '2', '3'].includes(e.key)) void act('speed', { value: Number(e.key) });
  }, [speed, enabled]);
  useEffect(() => { addEventListener('keydown', handler); return () => removeEventListener('keydown', handler); }, [handler]);
}

export function speak(text: string) {
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'pt-PT';
  const v = speechSynthesis.getVoices();
  u.voice = v.find((x) => x.lang === 'pt-PT') ?? v.find((x) => x.lang.startsWith('pt')) ?? null;
  speechSynthesis.speak(u);
}
export const hush = () => speechSynthesis.cancel();
