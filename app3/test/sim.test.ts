import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, tick } from '../src/sim.ts';
import { ACTIONS, Refused } from '../src/actions.ts';
import { EVENTS, raise, resolveEvent } from '../src/events.ts';
import { TYPES, dayOf, marketBase, openRooms, soldOn, sum } from '../src/core.ts';
import { view } from '../src/view.ts';
import type { Game } from '../../shared/types.ts';
import { play } from './bot.ts';

function check(g: Game) {
  assert.ok(Number.isFinite(g.cash) && Number.isFinite(g.reputation));
  for (const r of g.rooms) if (r.resId !== null) {
    const res = g.reservations.find((x) => x.id === r.resId);
    assert.ok(res && res.roomId === r.id && res.status === 'hospedado', `quarto ${r.id} com hóspede inválido`);
    assert.equal(r.oooUntil, null, 'hóspede num quarto em obras');
  }
  const inside = g.reservations.filter((r) => r.status === 'hospedado');
  assert.equal(new Set(inside.map((r) => r.roomId)).size, inside.length, 'dois hóspedes no mesmo quarto');
}

test('150 dias em cada cidade mantêm o estado coerente', () => {
  for (const c of ['lisboa', 'algarve', 'douro'] as const) play(c, 'equilibrado', 11, 150, true, check);
});

test('a caixa bate certo com o livro de contas', () => {
  const g = play('lisboa', 'equilibrado', 3, 60, true);
  const all = sum(g.history.map((d) => sum(Object.values(d.ledger)))) + sum(Object.values(g.today));
  assert.ok(Math.abs(50000 + all - g.cash) < 1, `${50000 + all} vs ${g.cash}`);
});

test('RevPAR é igual a ADR vezes ocupação', () => {
  for (const d of play('douro', 'equilibrado', 5, 30, false).history) assert.ok(Math.abs(d.adr * d.occ - d.revpar) < 0.01);
});

test('sem overbooking nunca se vende mais do que existe', () => {
  play('algarve', 'equilibrado', 9, 200, false, (g) => {
    if (g.minute % 1440 === 0) for (let i = 0; i < 20; i++) assert.ok(soldOn(g, dayOf(g) + i) <= openRooms(g, dayOf(g) + i));
  });
});

test('o preço influencia a procura e o preço de mercado rende mais do que os extremos', () => {
  const run = (k: number) => {
    let rev = 0, occ = 0;
    for (const seed of [1, 2, 3]) {
      const g = newGame('t', 'T', 'lisboa', 'equilibrado', seed);
      while (dayOf(g) < 90) {
        if (g.event) { ACTIONS.event(g, { choice: g.event.choices.findIndex((c) => !c.disabled) }); continue; }
        if (g.report) ACTIONS.policy(g, { prices: Object.fromEntries(TYPES.map((t) => [t, marketBase(g, t) * k])) });
        g.report = null; tick(g);
      }
      rev += sum(g.history.map((d) => d.ledger.quartos)); occ += sum(g.history.map((d) => d.occ)) / 270;
    }
    return { rev, occ };
  };
  const low = run(0.55), fair = run(1), high = run(1.7);
  assert.ok(low.occ > fair.occ && fair.occ > high.occ);
  assert.ok(fair.rev > low.rev && fair.rev > high.rev);
});

test('todas as opções de todos os acontecimentos funcionam', () => {
  for (const e of EVENTS) for (let i = 0; i < e.choices.length; i++) for (const seed of [1, 2, 3, 4]) {
    const g = newGame('t', 'T', 'lisboa', 'equilibrado', seed);
    raise(g, e.id);
    assert.ok(!/undefined|NaN/.test(g.event!.text), g.event!.text);
    const out = resolveEvent(JSON.parse(JSON.stringify(g)) as Game, i);
    assert.ok(out && !/undefined|NaN/.test(out), out);
  }
});

test('sem dinheiro, há sempre pelo menos uma opção', () => {
  for (const e of EVENTS) {
    const g = newGame('t', 'T', 'lisboa', 'equilibrado', 1);
    g.cash = -500; raise(g, e.id);
    assert.ok(g.event!.choices.some((c) => !c.disabled), e.id);
  }
});

test('ações inválidas são recusadas sem alterar o jogo', () => {
  const g = newGame('t', 'T', 'lisboa', 'exigente', 4);
  const before = JSON.stringify(g);
  const bad: [string, object][] = [['build', { facility: 'spa' }], ['build', { facility: 'x' }], ['borrow', { value: 1e9 }], ['borrow', { value: 'abc' }], ['repay', { value: 10 }],
    ['fire', { staffId: 999999 }], ['upgrade', { roomId: g.rooms.find((r) => r.resId !== null)!.id }], ['checkin', { resId: 0, roomId: 101 }], ['floor', {}]];
  for (const [a, p] of bad) assert.throws(() => ACTIONS[a](g, p as Record<string, unknown>), Refused, a);
  assert.equal(JSON.stringify(g), before);
});

test('abandonado no modo exigente, o banco acaba por intervir; no descontraído nunca fecha', () => {
  const ruin = (d: 'exigente' | 'descontraido') => {
    const g = newGame('t', 'T', 'algarve', d, 2);
    ACTIONS.policy(g, { ota: false, marketing: 400, dailyReport: false, prices: { standard: 1500, superior: 1500, familiar: 1500, suite: 1500 } });
    while (dayOf(g) < 200 && !g.over) { if (g.event) ACTIONS.event(g, { choice: g.event.choices.findIndex((c) => !c.disabled) }); g.report = null; tick(g); }
    return g;
  };
  assert.equal(ruin('exigente').over, true);
  assert.equal(ruin('descontraido').over, false);
});

test('a vista serializa e conta bem os quartos', () => {
  const v = view(play('lisboa', 'equilibrado', 8, 20, true));
  assert.equal(v.totals.occupied + v.totals.free + v.totals.dirty + v.totals.ooo, v.rooms.length);
  assert.doesNotThrow(() => JSON.stringify(v));
});
