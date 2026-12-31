import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startServer } from '../src/server.ts';
import type { Snapshot } from '../../shared/types.ts';

test('criar, jogar, guardar, reabrir e apagar', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hotel-'));
  const web = join(dir, 'web');
  for (const a of ['app1', 'app2']) { mkdirSync(join(web, a), { recursive: true }); writeFileSync(join(web, a, 'index.html'), a); }
  const opts = { dataDir: join(dir, 'dados'), webDir: web };
  let s = await startServer(opts);
  const req = (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
    fetch(s.url + path, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
  const state = async () => (await (await req('GET', '/api/state')).json()) as Snapshot;
  try {
    assert.equal(await (await req('GET', '/')).text(), 'app1');
    assert.equal(await (await req('GET', '/gestao/')).text(), 'app2');
    assert.equal((await req('POST', '/api/games', { name: 'X', city: 'marte', difficulty: 'exigente' })).status, 400);
    assert.equal((await req('POST', '/api/games', { name: 'X', city: 'lisboa', difficulty: 'equilibrado' }, { Origin: 'http://mau.example' })).status, 403);
    assert.equal((await req('POST', '/api/games', { name: 'Hotel X', city: 'lisboa', difficulty: 'equilibrado' })).status, 200);
    assert.equal((await req('POST', '/api/action', { type: 'constructor' })).status, 409);
    assert.equal((await req('POST', '/api/action', { type: 'build', facility: 'wifi' })).status, 200);
    assert.equal((await req('PUT', '/api/prefs', { theme: 'claro', fontScale: 1.5 })).status, 200);
    const before = (await state()).game!;
    await s.close();
    s = await startServer(opts); // reabrir a aplicação
    const again = await state();
    assert.equal(again.prefs.theme, 'claro');
    assert.equal(again.saves.length, 1);
    assert.equal((await req('POST', `/api/games/${before.id}/load`)).status, 200);
    assert.deepEqual((await state()).game, before);
    assert.equal((await req('DELETE', `/api/games/${before.id}`)).status, 200);
    assert.equal((await state()).saves.length, 0);
  } finally { await s.close(); rmSync(dir, { recursive: true }); }
});
