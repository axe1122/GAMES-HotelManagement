import Fastify, { type FastifyInstance, type FastifyReply } from 'fastify';
import fastifyStatic from '@fastify/static';
import { randomInt, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Game, Prefs, SaveInfo, Snapshot, UpdateState } from '../../shared/types.ts';
import { CITY, DIFFICULTY } from '../../shared/labels.ts';
import { newGame, tick } from './sim.ts';
import { ACTIONS, Refused } from './actions.ts';
import { view } from './view.ts';
import { timeOf } from './core.ts';
import { migrate, readConfig } from './config.ts';

const DEFAULT_PREFS: Prefs = { theme: 'escuro', fontScale: 1, contrast: false, calm: false, sound: true };

/** Atualizações: só a aplicação de desktop as fornece. */
export interface Updates { get: () => UpdateState; subscribe: (f: () => void) => void; check: () => void; install: () => Promise<void> }
export interface HotelServer { app: FastifyInstance; url: string; close: () => Promise<void> }

export async function startServer(opts: { dataDir: string; webDir: string; port?: number; host?: string; updates?: Updates }): Promise<HotelServer> {
  const saves = join(opts.dataDir, 'jogos');
  mkdirSync(saves, { recursive: true });
  const prefsFile = join(opts.dataDir, 'preferencias.json');
  const write = (file: string, data: unknown) => { writeFileSync(file + '.tmp', JSON.stringify(data)); renameSync(file + '.tmp', file); };
  const read = <T>(file: string): T | null => { try { return JSON.parse(readFileSync(file, 'utf8')) as T; } catch { return null; } };

  let prefs: Prefs = { ...DEFAULT_PREFS, ...read<Prefs>(prefsFile) };
  let game: Game | null = null;
  let savedDay = -1;
  const clients = new Set<FastifyReply>();

  const fileOf = (id: string) => join(saves, `${id}.json`);
  const info = (g: Game, savedAt: number): SaveInfo => ({ id: g.id, name: g.name, city: CITY[g.city].name, day: Math.floor(g.minute / 1440) + 1, stars: g.stars, cash: g.cash, savedAt });
  const index = new Map<string, SaveInfo>();
  for (const f of readdirSync(saves)) if (f.endsWith('.json')) {
    const s = read<{ savedAt: number; game: Game }>(join(saves, f));
    if (s?.game?.version === 1) index.set(s.game.id, info(s.game, s.savedAt));
  }
  const save = () => {
    if (!game) return;
    const savedAt = Date.now();
    write(fileOf(game.id), { savedAt, game });
    index.set(game.id, info(game, savedAt));
    savedDay = Math.floor(game.minute / 1440);
  };
  const snapshot = (): Snapshot => ({ game: game && view(game), prefs, saves: [...index.values()].sort((a, b) => b.savedAt - a.savedAt), update: opts.updates?.get() ?? null });
  const push = () => {
    if (!clients.size) return;
    const data = `data: ${JSON.stringify(snapshot())}\n\n`;
    for (const c of clients) c.raw.write(data);
  };

  opts.updates?.subscribe(push);

  // Relógio do jogo: só anda com alguém a ver.
  let last = Date.now();
  const timer = setInterval(() => {
    const now = Date.now();
    if (!game || !game.speed || !clients.size || game.event || game.report || game.over) { last = now; return; }
    const step = [0, 900, 400, 130][game.speed];
    if (now - last < step) return;
    last = now;
    const night = timeOf(game) < 7 * 60; // a madrugada passa depressa
    for (let i = night ? 3 : 1; i > 0; i--) tick(game);
    if (Math.floor(game.minute / 1440) !== savedDay || game.over) save();
    push();
  }, 40);

  const app = Fastify({ bodyLimit: 64 * 1024 });
  // Só aceita pedidos feitos a partir das próprias páginas do jogo.
  app.addHook('onRequest', async (req, reply) => {
    const { origin, host } = req.headers;
    if (origin && new URL(origin).host !== host) return reply.code(403).send({ error: 'Origem não permitida.' });
  });
  app.setErrorHandler((err: Error & { statusCode?: number }, _req, reply) => {
    if (err instanceof Refused) return reply.code(409).send({ error: err.message });
    const code = err.statusCode ?? 500;
    if (code >= 500) console.error(err);
    return reply.code(code).send({ error: code >= 500 ? 'Ocorreu um erro inesperado.' : 'Pedido inválido.' });
  });

  app.get('/api/state', async () => snapshot());
  app.get('/api/stream', (req, reply) => {
    reply.hijack();
    reply.raw.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    reply.raw.write(`data: ${JSON.stringify(snapshot())}\n\n`);
    clients.add(reply);
    req.raw.on('close', () => { clients.delete(reply); if (!clients.size) save(); });
  });

  const idParam = { type: 'object', required: ['id'], properties: { id: { type: 'string', pattern: '^[0-9a-f-]{36}$' } } };
  app.post<{ Body: { name: string; city: Game['city']; difficulty: Game['difficulty']; config?: unknown } }>('/api/games', {
    schema: { body: { type: 'object', required: ['name', 'city', 'difficulty'], properties: {
      name: { type: 'string', minLength: 1, maxLength: 40 }, city: { enum: Object.keys(CITY) }, difficulty: { enum: Object.keys(DIFFICULTY) }, config: { type: 'object' } } } },
  }, async (req) => {
    const cfg = readConfig(req.body.config, req.body.difficulty);
    save();
    game = newGame(randomUUID(), req.body.name.trim() || 'Grande Hotel', req.body.city, req.body.difficulty, randomInt(2 ** 31), cfg);
    save(); push();
    return { ok: true };
  });
  app.post<{ Params: { id: string } }>('/api/games/:id/load', { schema: { params: idParam } }, async (req) => {
    if (game?.id !== req.params.id) {
      save();
      const s = read<{ game: Game }>(fileOf(req.params.id));
      if (s?.game?.version !== 1) throw new Refused('Não foi possível abrir este jogo.');
      game = migrate(s.game);
    }
    game.speed = 0; savedDay = Math.floor(game.minute / 1440); push();
    return { ok: true };
  });
  app.delete<{ Params: { id: string } }>('/api/games/:id', { schema: { params: idParam } }, async (req) => {
    if (game?.id === req.params.id) game = null;
    if (existsSync(fileOf(req.params.id))) rmSync(fileOf(req.params.id));
    index.delete(req.params.id); push();
    return { ok: true };
  });
  app.post('/api/menu', async () => { save(); game = null; push(); return { ok: true }; });
  app.post<{ Body: { type: string } & Record<string, unknown> }>('/api/action', {
    schema: { body: { type: 'object', required: ['type'], properties: { type: { type: 'string' } } } },
  }, async (req) => {
    if (!game) throw new Refused('Nenhum hotel aberto.');
    if (game.over) throw new Refused('Este jogo terminou.');
    if (!Object.hasOwn(ACTIONS, req.body.type)) throw new Refused('Ação desconhecida.');
    const message = ACTIONS[req.body.type](game, req.body);
    if (req.body.type !== 'speed') save();
    push();
    return { ok: true, message };
  });
  app.post('/api/update/check', async () => { opts.updates?.check(); return { ok: true }; });
  app.post('/api/update/install', async () => {
    if (opts.updates?.get().status !== 'pronta') throw new Refused('Não há nenhuma atualização pronta.');
    save();
    setTimeout(() => void opts.updates?.install(), 300); // deixa a resposta chegar ao ecrã
    return { ok: true };
  });
  app.put<{ Body: Partial<Prefs> }>('/api/prefs', {
    schema: { body: { type: 'object', additionalProperties: false, properties: {
      theme: { enum: ['claro', 'escuro'] }, fontScale: { type: 'number', minimum: 1, maximum: 1.75 },
      contrast: { type: 'boolean' }, calm: { type: 'boolean' }, sound: { type: 'boolean' } } } },
  }, async (req) => { prefs = { ...prefs, ...req.body }; write(prefsFile, prefs); push(); return { ok: true }; });

  await app.register(fastifyStatic, { root: join(opts.webDir, 'app2'), prefix: '/gestao/' });
  await app.register(fastifyStatic, { root: join(opts.webDir, 'app1'), prefix: '/', decorateReply: false });

  const url = await app.listen({ port: opts.port ?? 0, host: opts.host ?? '127.0.0.1' });
  return { app, url, close: async () => { clearInterval(timer); save(); for (const c of clients) c.raw.end(); clients.clear(); app.server.closeAllConnections(); await app.close(); } };
}
