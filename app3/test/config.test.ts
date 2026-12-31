import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, tick } from '../src/sim.ts';
import { ACTIONS, Refused } from '../src/actions.ts';
import { migrate, readConfig } from '../src/config.ts';
import { dayOf, openRooms, resOf, soldOn, sum } from '../src/core.ts';
import { adviseStaff, defaultConfig, roomTotal } from '../../shared/labels.ts';
import type { Game, HotelConfig } from '../../shared/types.ts';

const run = (g: Game, days: number) => {
  const end = dayOf(g) + days;
  while (dayOf(g) < end) { if (g.event) ACTIONS.event(g, { choice: g.event.choices.findIndex((c) => !c.disabled) }); g.report = null; tick(g); }
};
const counts = (g: Game) => ({ standard: 0, superior: 0, familiar: 0, suite: 0, ...Object.fromEntries(Object.entries(Object.groupBy(g.rooms, (r) => r.type)).map(([k, v]) => [k, v!.length])) });
const sound = (g: Game) => {
  assert.equal(new Set(g.rooms.map((r) => r.id)).size, g.rooms.length, 'números repetidos');
  for (const r of g.rooms) { assert.equal(r.id, r.floor * 100 + r.pos + 1); assert.ok(r.pos < g.perFloor); if (r.resId !== null) assert.equal(resOf(g, r.resId)?.roomId, r.id); }
  for (const r of g.reservations) if (r.status === 'hospedado') assert.equal(g.rooms.find((x) => x.id === r.roomId)?.resId, r.id);
};
const make = (rooms: HotelConfig['rooms'], perFloor: number) => {
  const c = { ...defaultConfig('equilibrado'), rooms, perFloor };
  return readConfig({ ...c, staff: adviseStaff(c) }, 'equilibrado');
};

test('hotéis de 4 a 96 quartos funcionam e enchem de forma parecida', () => {
  for (const [rooms, per] of [[{ standard: 2, superior: 1, familiar: 0, suite: 1 }, 4], [{ standard: 5, superior: 4, familiar: 2, suite: 2 }, 6], [{ standard: 56, superior: 24, familiar: 8, suite: 8 }, 8], [{ standard: 0, superior: 0, familiar: 0, suite: 12 }, 6]] as const) {
    const g = newGame('t', 'T', 'lisboa', 'equilibrado', 5, make({ ...rooms }, per));
    assert.deepEqual(counts(g), rooms);
    run(g, 40); sound(g);
    const occ = sum(g.history.map((d) => d.occ)) / g.history.length;
    if (roomTotal(rooms) > 12) assert.ok(occ > 0.35 && occ < 0.95, `ocupação ${occ} com ${roomTotal(rooms)} quartos`);
  }
});

test('reconfigurar a meio conserva hóspedes e nunca deixa reservas sem quarto', () => {
  const g = newGame('t', 'T', 'algarve', 'equilibrado', 6);
  run(g, 30);
  const inside = g.reservations.filter((r) => r.status === 'hospedado').map((r) => r.id);
  const sizes: [HotelConfig['rooms'], number][] = [[{ standard: 40, superior: 20, familiar: 10, suite: 10 }, 8], [{ standard: 20, superior: 12, familiar: 6, suite: 5 }, 4], [{ standard: 16, superior: 8, familiar: 3, suite: 3 }, 6]];
  for (const [rooms, perFloor] of sizes) {
    ACTIONS.configure(g, { config: { rooms, perFloor } });
    assert.deepEqual(counts(g), rooms); sound(g);
    assert.ok(inside.every((id) => resOf(g, id)));
    for (let d = dayOf(g); d < dayOf(g) + 45; d++) assert.ok(soldOn(g, d) <= openRooms(g, d));
  }
  run(g, 20); sound(g);
});

test('equipa, dinheiro, estrelas e instalações ficam como pedido', () => {
  const g = newGame('t', 'T', 'douro', 'equilibrado', 7);
  ACTIONS.configure(g, { config: { name: 'Novo', staff: { limpeza: 6, rececao: 1 }, cash: 123456, stars: 4, reputation: 80, facilities: { spa: true } } });
  assert.equal(g.staff.filter((s) => s.role === 'limpeza').length, 6);
  assert.equal(g.staff.filter((s) => s.role === 'rececao').length, 1);
  assert.equal(g.staff.filter((s) => s.role === 'manutencao').length, 1);
  assert.deepEqual([g.name, g.cash, g.stars, g.reputation, g.facilities.spa.built, g.facilities.bar.built], ['Novo', 123456, 4, 80, true, false]);
});

test('configurações impossíveis são recusadas sem estragar o jogo', () => {
  const g = newGame('t', 'T', 'lisboa', 'equilibrado', 8);
  const before = JSON.stringify(g);
  for (const config of [null, { rooms: { standard: 1, superior: 0, familiar: 0, suite: 1 } }, { rooms: { standard: 90, superior: 90, familiar: 0, suite: 0 } }, { rooms: { standard: -1, superior: 9, familiar: 9, suite: 9 } },
    { rooms: { standard: 0, superior: 6, familiar: 2, suite: 2 }, cash: 5 }, { perFloor: 7 }, { staff: { limpeza: 0 } }, { cash: 1e12 }, { stars: 9 }, { name: ' ' }]) assert.throws(() => ACTIONS.configure(g, { config }), Refused, JSON.stringify(config));
  assert.equal(JSON.stringify(g), before);
});

test('jogos guardados na versão 1.0 continuam a abrir', () => {
  const g = newGame('t', 'T', 'lisboa', 'equilibrado', 9) as Partial<Game>;
  delete g.perFloor; delete g.market; delete g.floorsBuilt;
  const m = migrate(g as Game);
  run(m, 5); sound(m);
  assert.ok(Number.isFinite(m.market) && m.floorsBuilt === 0);
});
