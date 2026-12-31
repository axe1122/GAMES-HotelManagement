import { newGame, tick } from '../src/sim.ts';
import { ACTIONS, upgradeCost } from '../src/actions.ts';
import { dayOf, marketBase, staffNeed, sum, team, TYPES } from '../src/core.ts';
import type { CityId, Difficulty, Game } from '../../shared/types.ts';

const attempt = (f: () => unknown) => { try { f(); return true; } catch { return false; } };

/** Joga sozinho. "ativo" gere e investe; "passivo" só decide os acontecimentos. */
export function play(city: CityId, diff: Difficulty, seed: number, days: number, active: boolean, each?: (g: Game) => void): Game {
  const g = newGame('t', 'Teste', city, diff, seed);
  while (dayOf(g) < days && !g.over) {
    if (g.event) { ACTIONS.event(g, { choice: g.event.choices.findIndex((c) => !c.disabled) }); continue; }
    if (g.report) {
      ACTIONS.report(g, {});
      if (active) manage(g);
    }
    tick(g); each?.(g);
  }
  return g;
}
function manage(g: Game) {
  ACTIONS.policy(g, { prices: Object.fromEntries(TYPES.map((t) => [t, marketBase(g, t)])), marketing: 60 });
  const need = staffNeed(g);
  for (const r of Object.keys(need) as (keyof typeof need)[])
    if (team(g, r).length < need[r]) { const c = g.candidates.find((x) => x.role === r); if (c) ACTIONS.hire(g, { staffId: c.id }); }
  const order = ['wifi', 'bar', 'restaurante', 'ginasio', 'estacionamento', 'FLOOR', 'solar', 'piscina', 'FLOOR', 'spa', 'conferencias', 'FLOOR'];
  let floors = Math.max(...g.rooms.map((r) => r.floor)) - 3 + (g.floorBuild ? 1 : 0);
  for (const o of order) {
    if (o === 'FLOOR') { if (floors-- > 0) continue; } else { const f = g.facilities[o as 'bar']; if (f.built || f.readyDay !== null) continue; }
    if (g.cash > 12000) attempt(() => { if (o === 'FLOOR') { if (g.cash < 75000) throw 0; ACTIONS.floor(g, {}); } else { if (g.cash < 12000 + g.stars * 2000) throw 0; ACTIONS.build(g, { facility: o }); } });
    break;
  }
  for (const r of g.rooms) {
    if (r.condition < 60 && g.cash > 3000) attempt(() => ACTIONS.refresh(g, { roomId: r.id }));
    else if (g.cash > 9000 + upgradeCost(r.type, r.level) && r.level < 5 && r.level <= g.stars) attempt(() => ACTIONS.upgrade(g, { roomId: r.id }));
  }
}
export const summary = (g: Game) => {
  const h = g.history.slice(-30), a = (k: 'occ' | 'adr' | 'gop' | 'revenue') => sum(h.map((d) => d[k])) / h.length;
  return `dia ${dayOf(g)} ocup ${a('occ').toFixed(2)} adr ${a('adr').toFixed(0)} rec ${a('revenue').toFixed(0)} gop ${a('gop').toFixed(0)} (${((a('gop') / a('revenue')) * 100).toFixed(0)}%) caixa ${g.cash.toFixed(0)} rep ${g.reputation.toFixed(0)} * ${g.stars} quartos ${g.rooms.length} equipa ${g.staff.length} moral ${(sum(g.staff.map((s) => s.morale)) / g.staff.length).toFixed(0)} obj ${g.objectives.length} resg ${g.rescues} fim ${g.over}`;
};
