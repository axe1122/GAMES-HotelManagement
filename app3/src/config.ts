import type { ConfigChange, Difficulty, Game, HotelConfig, Room, RoomType } from '../../shared/types.ts';
import { LIMITS, PER_FLOOR, ROLE, ROOM_TYPE, defaultConfig, plural, roomTotal } from '../../shared/labels.ts';
import { FACILITIES, ROLES } from './data.ts';
import { Refused, TYPES, available, log, makePerson, post, resOf } from './core.ts';
import { layout, makeRoom } from './sim.ts';

const no = (m: string): never => { throw new Refused(m); };
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const int = (v: unknown, min: number, max: number, what: string) =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : no(`${what}: escolha um valor entre ${min} e ${max}.`);

/** Valida o que veio do ecrã e devolve só os campos presentes. */
export function readChange(raw: unknown): ConfigChange {
  if (!isObj(raw)) return no('Configuração inválida.');
  const c: ConfigChange = {};
  if (raw.name !== undefined) c.name = typeof raw.name === 'string' && raw.name.trim().length > 0 && raw.name.length <= 40 ? raw.name.trim() : no('Nome inválido.');
  if (raw.rooms !== undefined) {
    const r = isObj(raw.rooms) ? raw.rooms : no('Quartos inválidos.');
    c.rooms = Object.fromEntries(TYPES.map((t) => [t, int(r[t], 0, 96, ROOM_TYPE[t])])) as HotelConfig['rooms'];
  }
  if (raw.perFloor !== undefined) c.perFloor = PER_FLOOR.includes(raw.perFloor as number) ? (raw.perFloor as number) : no('Quartos por piso: escolha 4, 6 ou 8.');
  if (raw.comfort !== undefined) c.comfort = int(raw.comfort, 0, 5, 'Conforto');
  if (raw.staff !== undefined) {
    const s = isObj(raw.staff) ? raw.staff : no('Equipa inválida.');
    c.staff = Object.fromEntries(ROLES.filter((r) => s[r] !== undefined).map((r) => [r, int(s[r], 1, LIMITS.staff, ROLE[r])]));
  }
  if (raw.cash !== undefined) c.cash = int(raw.cash, 0, LIMITS.cash, 'Dinheiro');
  if (raw.reputation !== undefined) c.reputation = int(raw.reputation, 1, 99, 'Reputação');
  if (raw.stars !== undefined) c.stars = int(raw.stars, 2, 5, 'Estrelas');
  if (raw.facilities !== undefined) {
    const f = isObj(raw.facilities) ? raw.facilities : no('Instalações inválidas.');
    c.facilities = Object.fromEntries(FACILITIES.filter((x) => typeof f[x.id] === 'boolean').map((x) => [x.id, f[x.id]]));
  }
  return c;
}
function checkSize(rooms: HotelConfig['rooms'], perFloor: number) {
  const n = roomTotal(rooms), max = perFloor * LIMITS.floors;
  if (n < LIMITS.minRooms) no(`O hotel precisa de pelo menos ${LIMITS.minRooms} quartos.`);
  if (n > max) no(`Com ${perFloor} quartos por piso cabem no máximo ${max} quartos.`);
}
export function readConfig(raw: unknown, d: Difficulty): HotelConfig {
  const base = defaultConfig(d);
  if (raw === undefined) return base;
  const { name: _name, ...c } = readChange(raw);
  const cfg: HotelConfig = { ...base, ...c, staff: { ...base.staff, ...c.staff }, facilities: { ...base.facilities, ...c.facilities } };
  checkSize(cfg.rooms, cfg.perFloor);
  return cfg;
}

/** Refaz o edifício. Cada quarto existente conserva hóspede, conforto e obras; pode mudar de número. */
function rebuild(g: Game, rooms: HotelConfig['rooms'], perFloor: number, comfort: number) {
  checkSize(rooms, perFloor);
  for (const t of TYPES) {
    const busy = g.rooms.filter((r) => r.type === t && r.resId !== null).length;
    if (busy > rooms[t]) no(`Há ${plural(busy, 'quarto ocupado', 'quartos ocupados')} na categoria ${ROOM_TYPE[t]}. Mantenha pelo menos esse número ou espere pelas saídas.`);
  }
  const before = g.rooms.length;
  const slots = layout(rooms, perFloor).map((s) => ({ ...s, id: s.floor * 100 + s.pos + 1, room: null as Room | null }));
  const value = (r: Room) => (r.resId !== null ? 100 : 0) + (r.oooUntil !== null ? 50 : 0) + r.level;
  for (const t of TYPES) {
    const mine = slots.filter((s) => s.type === t);
    const kept = g.rooms.filter((r) => r.type === t).sort((a, b) => value(b) - value(a)).slice(0, mine.length);
    const rest = kept.filter((r) => { const s = mine.find((x) => x.id === r.id); if (s) s.room = r; return !s; });
    for (const s of mine) if (!s.room) s.room = rest.shift() ?? null;
  }
  g.rooms = slots.map((s) => {
    if (!s.room) return makeRoom(s.floor, s.pos, s.type, comfort || 2, 100);
    Object.assign(s.room, { id: s.id, floor: s.floor, pos: s.pos });
    const res = resOf(g, s.room.resId);
    if (res) res.roomId = s.id;
    return s.room;
  });
  g.perFloor = perFloor;
  g.market *= g.rooms.length / before; // um hotel maior trabalha num mercado maior
  if (g.floorBuild) {
    const next = Math.max(...g.rooms.map((r) => r.floor)) + 1;
    if (next > LIMITS.floors) g.floorBuild = null; else g.floorBuild.floor = next;
  }
  // As reservas que deixaram de caber são canceladas, das mais distantes para as mais próximas.
  const pending = g.reservations.filter((r) => r.status !== 'hospedado').sort((a, b) => a.arrive - b.arrive);
  g.reservations = g.reservations.filter((r) => r.status === 'hospedado');
  let lost = 0;
  for (const r of pending) if (available(g, r.type, r.arrive, r.nights)) g.reservations.push(r); else lost++;
  return lost;
}

export function configure(g: Game, c: ConfigChange): string {
  if (g.event) no('Responda primeiro à decisão que está à espera no hotel.');
  let lost = 0;
  // Os quartos vêm primeiro: é o único passo que pode ser recusado.
  if (c.rooms || c.perFloor) {
    const now = Object.fromEntries(TYPES.map((t) => [t, g.rooms.filter((r) => r.type === t).length])) as Record<RoomType, number>;
    lost = rebuild(g, c.rooms ?? now, c.perFloor ?? g.perFloor, c.comfort ?? 0);
  }
  if (c.name) g.name = c.name;
  for (const role of ROLES) {
    const want = c.staff?.[role];
    if (want === undefined) continue;
    const have = g.staff.filter((s) => s.role === role).sort((a, b) => b.skill - a.skill);
    for (let i = have.length; i < want; i++) g.staff.push(makePerson(g, role, 3));
    const out = new Set(have.slice(want));
    g.staff = g.staff.filter((s) => !out.has(s));
  }
  if (c.cash !== undefined) { post(g, 'financiamento', c.cash - g.cash); g.negativeDays = 0; }
  if (c.reputation !== undefined) g.reputation = c.reputation;
  if (c.stars !== undefined) g.stars = c.stars;
  for (const f of FACILITIES) {
    const on = c.facilities?.[f.id];
    if (on !== undefined) g.facilities[f.id] = { built: on, readyDay: null };
  }
  const text = lost ? `Hotel reconfigurado. ${plural(lost, 'reserva cancelada', 'reservas canceladas')} por falta de quarto.` : 'Hotel reconfigurado.';
  log(g, 'info', text);
  return text;
}

/** Jogos guardados na versão 1.0 não tinham estes campos. */
export function migrate(g: Game): Game {
  g.perFloor ??= 8;
  g.market ??= 1;
  g.floorsBuilt ??= Math.max(0, (g.rooms.length - 24) / 8);
  return g;
}
