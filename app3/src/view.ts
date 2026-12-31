import type { Game, GameView, Role, RoomStatus, RoomType, Room } from '../../shared/types.ts';
import { CITY } from '../../shared/labels.ts';
import { FACILITIES, ROLES } from './data.ts';
import { TYPES, covers, dateOf, dayOf, marketBase, openRooms, power, quiet, quote, side, soldOn, staffNeed, sum, timeOf } from './core.ts';
import { GOALS, starRequirements } from './goals.ts';
import { floorCost, loanMax } from './actions.ts';

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('pt-PT', { ...o, timeZone: 'UTC' });
const long = fmt({ day: 'numeric', month: 'long' }), wk = fmt({ weekday: 'long' }), short = fmt({ weekday: 'short', day: 'numeric' });

export const statusOf = (r: Room): RoomStatus =>
  r.resId !== null ? 'ocupado' : r.state === 'fora' ? 'fora' : r.state === 'limpeza' ? 'limpeza' : r.state === 'sujo' ? 'sujo' : 'livre';

export function view(g: Game): GameView {
  const { seed: _s, nextId: _n, recentEvents: _r, reservations, ...rest } = g;
  const day = dayOf(g), t = timeOf(g), d = dateOf(day);
  const need = staffNeed(g);
  const guests = reservations.filter((r) => r.status === 'hospedado').sort((a, b) => a.roomId! - b.roomId!);
  const rooms = g.rooms.map((r) => ({ ...r, status: statusOf(r), side: side(g, r), quiet: quiet(g, r), freeDays: r.oooUntil ? r.oooUntil - day : 0 }));
  const count = (s: RoomStatus) => rooms.filter((r) => r.status === s).length;
  const occupied = count('ocupado');
  const roomRev = sum(guests.map((r) => r.rate));
  const perType = <T,>(f: (t: RoomType) => T) => Object.fromEntries(TYPES.map((x) => [x, f(x)])) as Record<RoomType, T>;
  return {
    ...rest, day, dateLabel: long.format(d), weekday: wk.format(d), cityName: CITY[g.city].name,
    clock: `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`,
    rooms, guests,
    waiting: reservations.filter((r) => r.status === 'espera').sort((a, b) => b.waited - a.waited),
    arrivals: reservations.filter((r) => r.status === 'reservado' && r.arrive === day).sort((a, b) => a.arriveMin - b.arriveMin),
    upcoming: reservations.filter((r) => r.status === 'reservado' && r.arrive > day).sort((a, b) => a.arrive - b.arrive).slice(0, 60),
    departuresToday: guests.filter((r) => r.arrive + r.nights <= day).length,
    totals: { rooms: rooms.length, occupied, free: count('livre'), dirty: count('sujo') + count('limpeza'), ooo: count('fora'), occ: occupied / rooms.length, guests: sum(guests.map((r) => r.party)) },
    live: { adr: occupied ? roomRev / occupied : 0, revpar: roomRev / rooms.length },
    forecast: Array.from({ length: 14 }, (_, i) => {
      const x = day + i, sold = soldOn(g, x), n = Math.max(1, openRooms(g, x));
      const rs = reservations.filter((r) => covers(r, x) && r.rate);
      return { day: x, label: short.format(dateOf(x)), sold, rooms: n, occ: sold / n, price: rs.length ? sum(rs.map((r) => r.rate)) / rs.length : 0 };
    }),
    recommended: perType((x) => Math.round(marketBase(g, x))),
    quotes: perType((x) => quote(g, x, day)),
    history: g.history.slice(-60), log: g.log.slice(-60).reverse(), reviews: g.reviews.slice(-40).reverse(),
    catalogue: FACILITIES.map(({ id, name, text, cost, daily, days }) => ({ id, name, text, cost, daily, days })),
    staffNeed: Object.fromEntries(ROLES.map((r) => [r, { have: Math.round(power(g, r) * 10) / 10, need: need[r] }])) as Record<Role, { have: number; need: number }>,
    starNext: starRequirements(g),
    goals: GOALS.map(({ id, title, text, reward }) => ({ id, title, text, reward, done: g.objectives.includes(id) })),
    loanMax: loanMax(g), floorCost: floorCost(g),
  };
}
