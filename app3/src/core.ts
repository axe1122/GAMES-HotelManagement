import type { Game, Ledger, LedgerKey, LogEntry, Reservation, Role, Room, RoomType, Segment, Staff } from '../../shared/types.ts';
import { neededStaff } from '../../shared/labels.ts';
import { BASE_PRICE, CITIES, DIFF, FACILITIES, MARKET_WAGE, ROLES, STAFF_FIRST, STAFF_LAST, TYPES } from './data.ts';

/** Pedido recusado, com uma explicação para quem joga. */
export class Refused extends Error {}

export const DAY = 1440;
const START = Date.UTC(2027, 2, 1); // uma segunda-feira de março
export const dateOf = (day: number) => new Date(START + day * 86400000);
export const monthOf = (day: number) => dateOf(day).getUTCMonth();
export const dowOf = (day: number) => ((day % 7) + 7) % 7; // 0 = segunda
export const dayOf = (g: Game) => Math.floor(g.minute / DAY);
export const timeOf = (g: Game) => g.minute % DAY;
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

/** Gerador pseudoaleatório com o estado guardado no jogo (mulberry32). */
export function rnd(g: Game): number {
  g.seed = (g.seed + 0x6d2b79f5) | 0;
  let t = g.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const between = (g: Game, a: number, b: number) => a + rnd(g) * (b - a);
export const int = (g: Game, a: number, b: number) => Math.floor(between(g, a, b + 1));
export const pick = <T>(g: Game, a: T[]): T => a[Math.floor(rnd(g) * a.length)];
export function weighted<K extends string>(g: Game, w: Partial<Record<K, number>>): K {
  const e = Object.entries(w) as [K, number][];
  let r = rnd(g) * sum(e.map((x) => x[1]));
  for (const [k, v] of e) if ((r -= v) <= 0) return k;
  return e[e.length - 1][0];
}
export function poisson(g: Game, l: number): number {
  const L = Math.exp(-l);
  let k = 0, p = 1;
  do { k++; p *= rnd(g); } while (p > L);
  return k - 1;
}

export const emptyLedger = (): Ledger => ({
  quartos: 0, restauracao: 0, outros: 0, pessoal: 0, comissoes: 0, consumos: 0, energia: 0, manutencao: 0,
  marketing: 0, fixos: 0, compensacoes: 0, juros: 0, investimento: 0, financiamento: 0,
});
/** Lança um movimento: positivo é receita, negativo é custo. */
export function post(g: Game, key: LedgerKey, amount: number) {
  const v = Math.round(amount * 100) / 100;
  g.cash = Math.round((g.cash + v) * 100) / 100;
  g.today[key] += v;
}
export function log(g: Game, kind: LogEntry['kind'], text: string) {
  g.log.push({ id: g.nextId++, minute: g.minute, kind, text });
  if (g.log.length > 200) g.log.splice(0, g.log.length - 200);
}

export const has = (g: Game, f: keyof Game['facilities']) => g.facilities[f].built;
export const modSum = (g: Game, k: 'demand' | 'price' | 'satisfaction' | 'morale' | 'energy') => sum(g.modifiers.map((m) => m[k] ?? 0));
export const addMod = (g: Game, m: Omit<Game['modifiers'][number], 'until'>, days: number) => {
  g.modifiers = g.modifiers.filter((x) => x.key !== m.key);
  g.modifiers.push({ ...m, until: dayOf(g) + days });
};
export const rep = (g: Game, d: number) => { g.reputation = clamp(g.reputation + d, 1, 99); };

export const side = (g: Game, r: Room): 'frente' | 'traseiras' => (r.pos < g.perFloor / 2 ? 'frente' : 'traseiras');
/** O elevador fica a meio do corredor; são sossegados os quartos que não lhe ficam encostados. */
export const quiet = (g: Game, r: Room) => {
  const half = g.perFloor / 2, col = r.pos % half, lift = Math.ceil(half / 2);
  return col !== lift - 1 && col !== lift;
};
export const roomOf = (g: Game, id: number | null) => g.rooms.find((r) => r.id === id);
export const resOf = (g: Game, id: number | null) => g.reservations.find((r) => r.id === id);
export const oooOn = (r: Room, day: number) => r.oooUntil !== null && day < r.oooUntil;

export function prefMet(g: Game, res: Pick<Reservation, 'pref'>, r: Room) {
  switch (res.pref) {
    case 'andar_alto': return r.floor >= 3;
    case 'andar_baixo': return r.floor === 1;
    case 'sossego': return quiet(g, r);
    case 'frente': return side(g, r) === 'frente';
    default: return false;
  }
}

// ---- Equipa ----
export const team = (g: Game, role: Role) => g.staff.filter((s) => s.role === role && s.trainingUntil === null);
export const efficiency = (s: Staff) => (0.7 + 0.1 * s.skill) * (0.65 + (0.5 * s.morale) / 100);
export const power = (g: Game, role: Role) => sum(team(g, role).map(efficiency));
export function staffNeed(g: Game): Record<Role, number> {
  const guests = sum(g.reservations.filter((r) => r.status === 'hospedado').map((r) => r.party));
  return neededStaff(g.rooms.length, g.stars, guests, has(g, 'restaurante'));
}
export function makePerson(g: Game, role: Role, skill = int(g, 1, 5)): Staff {
  const wage = Math.round(MARKET_WAGE[role] * (0.82 + skill * 0.065) * between(g, 0.95, 1.08));
  return { id: g.nextId++, name: `${pick(g, STAFF_FIRST)} ${pick(g, STAFF_LAST)}`, role, skill, morale: int(g, 65, 80), wage, hiredDay: dayOf(g), trainingUntil: null };
}
export function refreshCandidates(g: Game) {
  g.candidates = ROLES.flatMap((r) => [makePerson(g, r), makePerson(g, r)]);
}

// ---- Preços e procura ----
export const dowPrice = (day: number) => [0.96, 0.96, 0.98, 1, 1.12, 1.14, 0.94][dowOf(day)];
export const seasonDemand = (g: Game, day: number) => CITIES[g.city].months[monthOf(day)];
export const seasonPrice = (g: Game, day: number) => 1 + (seasonDemand(g, day) - 1) * 0.45;
export const typeRooms = (g: Game, t: RoomType) => g.rooms.filter((r) => r.type === t);
export function typeLevel(g: Game, t: RoomType) {
  const rs = typeRooms(g, t);
  return rs.length ? sum(rs.map((r) => r.level)) / rs.length : 1;
}
/** Quanto o mercado acha que um quarto vale, sem época nem dia da semana. */
export const marketBase = (g: Game, t: RoomType) =>
  BASE_PRICE[t] * CITIES[g.city].price * (0.72 + (0.5 * g.reputation) / 100) * (0.8 + 0.1 * g.stars) * (0.88 + 0.06 * typeLevel(g, t));
export const marketPrice = (g: Game, t: RoomType, day: number) =>
  marketBase(g, t) * seasonPrice(g, day) * dowPrice(day) * (1 + modSum(g, 'price'));

export const covers = (r: Reservation, day: number) => r.arrive <= day && day < r.arrive + r.nights;
export const soldOn = (g: Game, day: number, t?: RoomType) =>
  g.reservations.filter((r) => covers(r, day) && (!t || r.stayType === t)).length;
export const openRooms = (g: Game, day: number, t?: RoomType) =>
  g.rooms.filter((r) => (!t || r.type === t) && !oooOn(r, day)).length;

/** Preço que o hotel pede por uma noite. */
export function quote(g: Game, t: RoomType, day: number) {
  const base = g.policy.prices[t];
  if (!g.policy.dynamic) return base;
  const occ = soldOn(g, day) / Math.max(1, openRooms(g, day));
  return Math.round(base * seasonPrice(g, day) * dowPrice(day) * (1 + modSum(g, 'price')) * (0.94 + 0.24 * occ));
}
export function freeOn(g: Game, t: RoomType, day: number) {
  const extra = t === 'standard' ? Math.floor((g.rooms.length * g.policy.overbooking) / 100) : 0;
  return openRooms(g, day, t) + extra - soldOn(g, day, t);
}
export function available(g: Game, t: RoomType, arrive: number, nights: number) {
  for (let d = arrive; d < arrive + nights; d++) if (freeOn(g, t, d) <= 0) return false;
  return true;
}
export const appeal = (g: Game, s: Segment) => sum(FACILITIES.filter((f) => has(g, f.id)).map((f) => f.appeal[s] ?? 0));
export const dailyDemand = (g: Game) =>
  15.5 * g.market * DIFF[g.difficulty].demand * CITIES[g.city].demand *
  (0.4 + (0.95 * g.reputation) / 100) * (0.8 + 0.1 * g.stars) *
  (1 + sum(FACILITIES.filter((f) => has(g, f.id)).map((f) => f.demand))) *
  (1 + 0.35 * (1 - Math.exp(-g.policy.marketing / 120))) *
  Math.max(0.2, 1 + modSum(g, 'demand')) * (g.policy.ota ? 1 : 0.55);

export const avgLevel = (g: Game) => sum(g.rooms.map((r) => r.level)) / g.rooms.length;
export { TYPES };
