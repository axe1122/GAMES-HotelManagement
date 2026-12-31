import type { CityId, DayRecord, Difficulty, Game, HotelConfig, Pref, Reservation, Room, RoomType, Segment } from '../../shared/types.ts';
import { CAPACITY, TYPE_RANK, defaultConfig, eur, roomTotal } from '../../shared/labels.ts';
import { CITIES, CLEAN_MIN, DIFF, FAC, FACILITIES, GRIPE, ISSUES, MARKET_WAGE, PEOPLE, PRAISE, ROLES, SEG, STAY_CLEAN_MIN } from './data.ts';
import {
  DAY, addMod, appeal, available, avgLevel, between, clamp, dailyDemand, dayOf, dowOf, efficiency, emptyLedger, has, int, log, makePerson,
  marketBase, marketPrice, modSum, oooOn, pick, poisson, post, power, prefMet, quote, refreshCandidates, rep, resOf, rnd, roomOf, seasonDemand,
  staffNeed, sum, team, timeOf, weighted,
} from './core.ts';
import { maybeEvent } from './events.ts';
import { GOALS, starRequirements } from './goals.ts';

export const TICK = 10;

export function makeRoom(floor: number, pos: number, type: RoomType, level: number, condition: number): Room {
  return { id: floor * 100 + pos + 1, floor, pos, type, level, condition, state: 'limpo', work: 0, priority: false, resId: null, issue: null, oooUntil: null, oooReason: null };
}

/** Distribui os quartos pelos pisos: Standard em baixo, suites VIP no topo. */
export const layout = (rooms: Record<RoomType, number>, perFloor: number) =>
  (['standard', 'familiar', 'superior', 'suite'] as const).flatMap((t) => Array<RoomType>(rooms[t]).fill(t))
    .map((type, i) => ({ type, floor: Math.floor(i / perFloor) + 1, pos: i % perFloor }));

export function newGame(id: string, name: string, city: CityId, difficulty: Difficulty, seed: number, cfg: HotelConfig = defaultConfig(difficulty)): Game {
  const total = roomTotal(cfg.rooms);
  const g: Game = {
    version: 1, id, name, city, difficulty, seed, nextId: 1, minute: 8 * 60, speed: 0,
    cash: cfg.cash, loan: 0, stars: cfg.stars, reputation: cfg.reputation,
    perFloor: cfg.perFloor, market: total / 24, floorsBuilt: 0,
    rooms: [], reservations: [], staff: [], candidates: [],
    facilities: Object.fromEntries(FACILITIES.map((f) => [f.id, { built: cfg.facilities[f.id], readyDay: null }])) as Game['facilities'],
    floorBuild: null,
    policy: { prices: { standard: 0, superior: 0, familiar: 0, suite: 0 }, dynamic: true, overbooking: 0, ota: true, marketing: 20, autoReception: true, dailyReport: true },
    modifiers: [], event: null, lastEventDay: 0, recentEvents: [], report: null,
    today: emptyLedger(), counters: { arrivals: 0, departures: 0, lost: 0, walked: 0, guests: 0, served: 0, reviews: 0 },
    history: [], reviews: [], log: [], objectives: [], negativeDays: 0, rescues: 0, over: false,
  };
  for (const { floor, pos, type } of layout(cfg.rooms, cfg.perFloor))
    g.rooms.push(makeRoom(floor, pos, type, cfg.comfort || (type === 'superior' || type === 'suite' ? 2 : 1 + (pos % 2)), int(g, 68, 92)));
  for (const role of ROLES) for (let i = 0; i < cfg.staff[role]; i++) g.staff.push(makePerson(g, role, i % 2 ? 2 : 3));
  for (const t of ['standard', 'superior', 'familiar', 'suite'] as const) g.policy.prices[t] = Math.round(marketBase(g, t));
  refreshCandidates(g);
  // O hotel já vinha a funcionar: hóspedes instalados e uma carteira de reservas.
  for (const r of g.rooms) {
    if (rnd(g) > 0.5) continue;
    const res = makeReservation(g, pick(g, segmentsFor(r.type)), 0, r.type);
    res.arrive = -1; res.nights = int(g, 1, 4) + 1;
    settle(g, res, r); g.reservations.push(res);
  }
  for (let i = 0; i < 85 * g.market; i++) tryBooking(g);
  startDay(g);
  log(g, 'marco', `Assumiu a direção do ${name}. A equipa espera instruções.`);
  return g;
}
const segmentsFor = (t: RoomType): Segment[] => (t === 'familiar' ? ['familia'] : t === 'suite' ? ['romantico'] : ['negocios', 'lazer', 'romantico']);

// ---- Reservas ----
/** Só se pede o que o edifício tem. */
const possiblePrefs = (g: Game) => (['andar_alto', 'andar_baixo', 'sossego', 'frente'] as Pref[]).filter((pref) => g.rooms.some((r) => prefMet(g, { pref }, r)));
function makeReservation(g: Game, segment: Segment, arrive: number, type: RoomType): Reservation {
  const country = weighted(g, Object.fromEntries(Object.entries(PEOPLE).map(([k, v]) => [k, v.w])));
  const p = PEOPLE[country];
  const s = SEG[segment];
  return {
    id: g.nextId++, name: `${pick(g, p.first)} ${pick(g, p.last)}`, country, segment, type, stayType: type,
    party: Math.min(pick(g, s.party), CAPACITY[type]),
    channel: segment === 'negocios' && rnd(g) < 0.5 ? 'empresa' : g.policy.ota && rnd(g) < 0.6 ? 'ota' : 'direto',
    arrive, nights: pick(g, s.nights), rate: 0, status: 'reservado',
    arriveMin: int(g, 84, 129) * 10, leaveMin: int(g, 48, 72) * 10, waited: 0, roomId: null, satisfaction: 64, causes: {},
    pref: rnd(g) < 0.4 ? pick(g, possiblePrefs(g)) : null, vip: rnd(g) < 0.03,
  };
}

export function tryBooking(g: Game): boolean {
  const today = dayOf(g);
  const segment = weighted(g, CITIES[g.city].segments);
  const s = SEG[segment];
  let arrive = today;
  for (let i = 0; i < 6; i++) { // amostragem por rejeição: época e dia da semana de chegada
    arrive = today + Math.min(45, Math.floor(-Math.log(1 - rnd(g)) * s.lead));
    if (arrive === today && timeOf(g) > 19 * 60) arrive++;
    if (rnd(g) < (s.dow[dowOf(arrive)] / 1.8)) break;
  }
  if (rnd(g) > seasonDemand(g, arrive) / 1.6) return false;
  let type = weighted(g, s.types);
  const res = makeReservation(g, segment, arrive, type);
  if (!available(g, type, arrive, res.nights)) {
    const alt = (['superior', 'standard', 'suite', 'familiar'] as RoomType[]).find((t) => t !== type && CAPACITY[t] >= res.party && available(g, t, arrive, res.nights));
    if (!alt || rnd(g) < 0.5) { g.counters.lost++; return false; }
    type = res.type = res.stayType = alt;
  }
  const price = quote(g, type, arrive);
  const ratio = price / marketPrice(g, type, arrive);
  const tolerance = segment === 'negocios' ? 1.12 : segment === 'romantico' ? 1.08 : 1.03;
  if (rnd(g) > 1 / (1 + Math.exp(6 * (ratio - tolerance)))) return false;
  res.rate = price;
  if (arrive === today) res.arriveMin = Math.max(res.arriveMin, timeOf(g) + 60);
  g.reservations.push(res);
  return true;
}

// ---- Satisfação ----
export function please(res: Reservation, cause: string, v: number) {
  res.satisfaction = clamp(res.satisfaction + v, 0, 100);
  res.causes[cause] = (res.causes[cause] ?? 0) + v;
}

/** Instala um hóspede num quarto. */
export function settle(g: Game, res: Reservation, room: Room) {
  const diff = TYPE_RANK[room.type] - TYPE_RANK[res.type];
  res.status = 'hospedado'; res.roomId = room.id; res.stayType = room.type; room.resId = res.id; room.priority = false;
  if (!res.rate) res.rate = quote(g, room.type, Math.max(0, res.arrive));
  please(res, 'conforto', (room.level - 1.5 - (g.stars - 2) * 0.7) * 5);
  please(res, 'estado', (room.condition - 72) * 0.28);
  please(res, 'servicos', Math.min(18, appeal(g, res.segment)) - (g.stars - 2) * 3);
  please(res, 'preco', clamp((1 - res.rate / marketPrice(g, res.type, Math.max(0, res.arrive))) * 45, -20, 10));
  please(res, 'equipa', (power(g, 'rececao') / staffNeed(g).rececao - 0.9) * 8);
  please(res, 'geral', between(g, -6, 6) + modSum(g, 'satisfaction'));
  if (prefMet(g, res, room)) please(res, 'preferencia', 9);
  if (diff > 0) please(res, 'oferta', 6);
  if (diff < 0) please(res, 'quarto', -14);
  g.counters.arrivals++;
}

export const canHost = (res: Reservation, r: Room) => r.resId === null && r.state === 'limpo' && !r.issue && CAPACITY[r.type] >= res.party;

function autoRoom(g: Game, res: Reservation): Room | undefined {
  const ok = g.rooms.filter((r) => canHost(res, r));
  const same = ok.filter((r) => r.type === res.type);
  // A receção nem sempre se lembra dos pedidos: só os bons funcionários acertam.
  const best = Math.max(0, ...team(g, 'rececao').map((s) => s.skill));
  if (same.length) return (rnd(g) < best * 0.12 && same.find((r) => prefMet(g, res, r))) || same[0];
  if (res.waited < 60) return undefined; // espera que limpem um quarto da categoria certa
  const rank = TYPE_RANK[res.type];
  // Não dar um quarto já prometido para as noites seguintes, a não ser em último recurso.
  const safe = ok.filter((r) => available(g, r.type, res.arrive, res.nights));
  return (safe.length || res.waited < 240 ? safe : ok).sort((a, b) => Math.abs(TYPE_RANK[a.type] - rank - 0.1) - Math.abs(TYPE_RANK[b.type] - rank - 0.1))[0];
}

function checkout(g: Game, res: Reservation) {
  const room = roomOf(g, res.roomId)!;
  Object.assign(room, { resId: null, state: room.issue ? 'fora' : 'sujo', work: CLEAN_MIN[room.type], priority: false });
  g.counters.departures++;
  g.reservations = g.reservations.filter((r) => r !== res);
  if (rnd(g) > (res.vip ? 1 : 0.45)) return;
  const score = clamp(Math.round((res.satisfaction / 10) * 10) / 10, 1, 10);
  const good = score >= 6.5;
  const list = Object.entries(res.causes).sort((a, b) => (good ? b[1] - a[1] : a[1] - b[1]));
  const cause = list.find(([k, v]) => (good ? v > 3 && PRAISE[k] : v < -3 && GRIPE[k]))?.[0] ?? 'geral';
  g.reviews.push({ id: g.nextId++, day: dayOf(g), name: res.name, country: res.country, score, text: pick(g, (good ? PRAISE : GRIPE)[cause]), room: room.id });
  if (g.reviews.length > 120) g.reviews.shift();
  g.counters.reviews++;
  // As expectativas sobem com a reputação: chegar a 90 custa mais do que chegar a 60.
  rep(g, (score * 10 - g.reputation) * (res.vip ? 0.05 : 0.014));
}

// ---- Ciclo ----
function startDay(g: Game) {
  const day = dayOf(g);
  g.counters = { ...g.counters, arrivals: 0, departures: 0, lost: 0, walked: 0 };
  g.modifiers = g.modifiers.filter((m) => m.until > day);
  for (const r of g.rooms) if (r.oooUntil !== null && day >= r.oooUntil) {
    log(g, 'bom', `Obras concluídas no quarto ${r.id}.`);
    Object.assign(r, { oooUntil: null, oooReason: null, state: 'limpo', work: 0 });
  }
  for (const f of FACILITIES) {
    const x = g.facilities[f.id];
    if (x.readyDay !== null && day >= x.readyDay) { x.built = true; x.readyDay = null; log(g, 'marco', `Inauguração: ${f.name}.`); }
  }
  if (g.floorBuild && day >= g.floorBuild.readyDay) {
    const f = g.floorBuild.floor;
    const row: RoomType[] = ['suite', 'superior', 'familiar', 'superior', 'standard', 'superior', 'standard', 'superior'];
    row.slice(0, g.perFloor).forEach((t, p) => g.rooms.push(makeRoom(f, p, t, 3, 100)));
    g.floorBuild = null; g.floorsBuilt++;
    log(g, 'marco', `O ${f}.º piso abriu, com ${g.perFloor} quartos novos.`);
  }
  for (const s of g.staff) if (s.trainingUntil !== null && day >= s.trainingUntil) {
    s.trainingUntil = null; s.skill = Math.min(5, s.skill + 1); s.morale = Math.min(100, s.morale + 8);
    log(g, 'bom', `${s.name} terminou a formação e voltou ao trabalho.`);
  }
  if (day > 0 && day % 5 === 0) refreshCandidates(g);
  for (const r of [...g.reservations]) {
    if (r.status !== 'reservado') continue;
    if (r.arrive === day && rnd(g) < (r.channel === 'ota' ? 0.05 : 0.03)) { // não apareceu: cobra-se meia noite
      post(g, 'outros', r.rate * 0.5);
      log(g, 'info', `${r.name} não vai aparecer. Foi cobrada meia noite.`);
      g.reservations = g.reservations.filter((x) => x !== r);
    } else if (r.arrive > day && rnd(g) < (r.channel === 'ota' ? 0.018 : 0.007)) {
      g.reservations = g.reservations.filter((x) => x !== r);
    }
  }
}

export function nightAudit(g: Game) {
  const day = dayOf(g) - 1; // acabámos de passar a meia-noite
  const inhouse = g.reservations.filter((r) => r.status === 'hospedado');
  const guests = sum(inhouse.map((r) => r.party));
  for (const r of inhouse) {
    post(g, 'quartos', r.rate);
    if (r.channel === 'ota') post(g, 'comissoes', -r.rate * 0.17);
    roomOf(g, r.roomId)!.condition = Math.max(5, roomOf(g, r.roomId)!.condition - 0.45);
  }
  g.counters.served += inhouse.length;
  g.counters.guests += guests;
  const winter = seasonDemand(g, day) < 0.8 ? 1.2 : 1;
  post(g, 'pessoal', -sum(g.staff.map((s) => s.wage)));
  post(g, 'consumos', -(inhouse.length * (5 + g.stars * 1.5)));
  post(g, 'energia', -(g.rooms.length * 2.6 + inhouse.length * 5) * winter * (has(g, 'solar') ? 0.65 : 1) * (1 + modSum(g, 'energy')));
  post(g, 'fixos', -(240 + g.rooms.length * (6 + g.stars * 3.5) + sum(FACILITIES.filter((f) => has(g, f.id)).map((f) => f.daily))));
  if (g.policy.marketing) post(g, 'marketing', -g.policy.marketing);
  const interest = (g.loan * 0.07) / 365 + (g.cash < 0 ? (-g.cash * 0.14) / 365 : 0);
  if (interest) post(g, 'juros', -interest);

  // Equipa: salário, carga de trabalho e ambiente puxam o moral.
  const need = staffNeed(g);
  for (const s of [...g.staff]) {
    const load = need[s.role] / Math.max(0.5, power(g, s.role));
    const target = 72 + (s.wage / (MARKET_WAGE[s.role] * (0.82 + s.skill * 0.065)) - 1) * 130 - Math.max(0, load - 1.1) * 40 + modSum(g, 'morale');
    s.morale = clamp(s.morale + (target - s.morale) * 0.12, 0, 100);
    if (s.morale < 25 && rnd(g) < 0.15) {
      g.staff = g.staff.filter((x) => x !== s);
      log(g, 'mau', `${s.name} demitiu-se. "Desejo-vos sorte" foi o mais simpático que disse.`);
    }
  }

  const L = g.today;
  const revenue = L.quartos + L.restauracao + L.outros;
  const costs = -(L.pessoal + L.comissoes + L.consumos + L.energia + L.manutencao + L.marketing + L.fixos + L.compensacoes);
  const rooms = g.rooms.length, sold = inhouse.length, gop = revenue - costs;
  const rec: DayRecord = {
    day, rooms, sold, occ: sold / rooms, adr: sold ? L.quartos / sold : 0, revpar: L.quartos / rooms, goppar: gop / rooms,
    revenue, costs, gop, net: gop + L.juros, cash: g.cash, reputation: g.reputation, guests,
    arrivals: g.counters.arrivals, departures: g.counters.departures, lost: g.counters.lost, walked: g.counters.walked, ledger: L,
  };
  g.history.push(rec);
  if (g.history.length > 400) g.history.shift();
  g.today = emptyLedger();
  if (g.policy.dailyReport) g.report = rec;

  // Banco
  g.negativeDays = g.cash < 0 ? g.negativeDays + 1 : 0;
  if (g.negativeDays === 1) log(g, 'mau', 'A conta está a descoberto. O banco cobra 14 % ao ano e dá cinco dias para recuperar.');
  if (g.negativeDays >= 5) {
    if (g.rescues >= DIFF[g.difficulty].rescues) {
      g.over = true; g.speed = 0; g.report = null;
      log(g, 'mau', 'O banco executou a dívida. O hotel mudou de mãos.');
    } else {
      const amount = Math.ceil((-g.cash + 25000) / 5000) * 5000;
      g.rescues++; g.negativeDays = 0; g.loan += amount; post(g, 'financiamento', amount); rep(g, -4);
      log(g, 'mau', `O banco obrigou a um empréstimo de ${eur(amount)}. A notícia correu e a reputação ressentiu-se.`);
    }
  }
  // Estrelas e objetivos
  const next = starRequirements(g);
  if (next && next.reqs.every((r) => r.done)) {
    g.stars = next.stars;
    log(g, 'marco', `A inspeção confirmou: o hotel tem agora ${g.stars} estrelas. Os hóspedes pagam mais, e exigem mais.`);
    addMod(g, { key: 'estrela', label: 'Notícia da nova estrela', demand: 0.2 }, 7);
  }
  for (const o of GOALS) if (!g.objectives.includes(o.id) && o.check(g)) {
    g.objectives.push(o.id);
    post(g, 'outros', o.reward);
    log(g, 'marco', `Objetivo cumprido: ${o.title}. Prémio de ${eur(o.reward)}.`);
  }
}

function hourly(g: Game, h: number) {
  const day = dayOf(g);
  const inhouse = g.reservations.filter((r) => r.status === 'hospedado');
  const guests = sum(inhouse.map((r) => r.party));
  if (h >= 8) for (let i = poisson(g, (dailyDemand(g) * 1.75) / 16); i > 0; i--) tryBooking(g);

  // Avarias: mais prováveis em quartos gastos.
  for (const r of g.rooms) {
    if (r.issue || r.state === 'fora') continue;
    if (rnd(g) < 0.00025 + ((100 - r.condition) / 100) ** 2 * 0.004) {
      r.issue = { text: pick(g, ISSUES), work: int(g, 5, 13) * 10 };
      if (r.resId === null) r.state = 'fora';
      log(g, 'mau', `${r.issue.text} no quarto ${r.id}.`);
    }
  }
  for (const r of g.rooms) if (r.issue && r.resId !== null && h >= 8 && h < 23) please(resOf(g, r.resId)!, 'avaria', -2.2 * DIFF[g.difficulty].patience);

  if (h === 9) for (const r of g.rooms) {
    const res = resOf(g, r.resId);
    if (res && res.arrive < day && res.arrive + res.nights > day) r.work = STAY_CLEAN_MIN;
  }
  if (h === 10 && guests) {
    post(g, 'consumos', -guests * (3 + g.stars * 1.2)); // pequeno-almoço incluído
    const cover = power(g, 'restauracao') / staffNeed(g).restauracao;
    if (cover < 0.8) for (const r of inhouse) please(r, 'pequeno_almoco', -(0.8 - cover) * 9);
  }
  if (h === 18) for (const r of g.rooms) if (r.resId !== null && r.work > 0) { r.work = 0; please(resOf(g, r.resId)!, 'limpeza', -5); }
  if (h === 22 && guests) {
    const serve = clamp(power(g, 'restauracao') / staffNeed(g).restauracao, 0.2, 1);
    const weekend = dowOf(day) === 4 || dowOf(day) === 5 ? 1.3 : 0.95;
    for (const id of ['bar', 'restaurante'] as const) if (has(g, id)) {
      const v = guests * FAC[id].revenue * weekend * serve * between(g, 0.8, 1.2) * (0.8 + g.stars * 0.08);
      post(g, 'restauracao', v); post(g, 'consumos', -v * 0.3);
    }
    let other = 0;
    if (has(g, 'spa')) other += guests * FAC.spa.revenue * between(g, 0.7, 1.3);
    if (has(g, 'estacionamento')) other += guests * FAC.estacionamento.revenue * between(g, 0.8, 1.2);
    if (has(g, 'conferencias') && dowOf(day) < 5 && rnd(g) < 0.35) {
      const v = between(g, 500, 1300); other += v;
      log(g, 'bom', `A sala de conferências recebeu um evento e rendeu ${eur(v)}.`);
    }
    if (other) post(g, 'outros', other);
  }
}

function housekeeping(g: Game, t: number) {
  for (const r of g.rooms) if (r.state === 'limpeza') r.state = 'sujo';
  if (t < 9 * 60 || t >= 21 * 60) return;
  const crew = team(g, 'limpeza').sort((a, b) => b.skill - a.skill);
  // Turno principal até às 17h; depois fica metade da equipa.
  const n = t < 17 * 60 ? crew.length : Math.floor(crew.length / 2);
  const wanted = new Set(g.reservations.filter((r) => r.status === 'espera').map((r) => r.type));
  const score = (r: Room) => (r.priority ? 100 : 0) + (r.resId === null ? 20 : 0) + (wanted.has(r.type) ? 10 : 0) - r.work / 100;
  const jobs = g.rooms.filter((r) => r.work > 0 && r.state !== 'fora').sort((a, b) => score(b) - score(a));
  for (let i = 0; i < n && i < jobs.length; i++) {
    const r = jobs[i];
    r.work -= TICK * efficiency(crew[i]) * 1.02;
    if (r.resId === null) r.state = 'limpeza';
    if (r.work <= 0) { r.work = 0; r.priority = false; if (r.resId === null) r.state = 'limpo'; }
  }
}

function maintenance(g: Game, t: number) {
  if (t < 8 * 60 || t >= 20 * 60) return;
  const crew = team(g, 'manutencao');
  const jobs = g.rooms.filter((r) => r.issue).sort((a, b) => Number(b.priority) - Number(a.priority) || Number(b.resId !== null) - Number(a.resId !== null));
  for (let i = 0; i < crew.length && i < jobs.length; i++) {
    const r = jobs[i];
    r.issue!.work -= TICK * efficiency(crew[i]);
    if (r.issue!.work <= 0) fixIssue(g, r);
  }
}
export function fixIssue(g: Game, r: Room) {
  r.issue = null; r.condition = Math.min(100, r.condition + 3);
  post(g, 'manutencao', -int(g, 18, 60));
  if (r.resId === null && r.oooUntil === null) { r.state = r.work > 0 ? 'sujo' : 'limpo'; }
}

function reception(g: Game, t: number) {
  const day = dayOf(g);
  for (const r of g.reservations) if (r.status === 'reservado' && r.arrive === day && t >= r.arriveMin) r.status = 'espera';
  const waiting = g.reservations.filter((r) => r.status === 'espera').sort((a, b) => Number(b.vip) - Number(a.vip) || b.waited - a.waited);
  let slots = Math.max(rnd(g) < 0.5 ? 1 : 0, Math.round(power(g, 'rececao') * 0.6));
  // Sem receção automática, a equipa só intervém ao fim de uma hora e meia.
  const grace = g.policy.autoReception ? 30 : 90;
  for (const r of waiting) {
    r.waited += TICK;
    if (r.waited > 40 && r.waited % 30 === 0) please(r, 'espera', -4 * DIFF[g.difficulty].patience);
    if (r.waited >= grace && slots > 0) {
      const room = autoRoom(g, r);
      if (room) { settle(g, r, room); slots--; }
    }
    if (r.status === 'espera' && t >= 23 * 60 + 40) { // sem quarto: paga-se outro hotel
      post(g, 'compensacoes', -r.rate * 1.5); rep(g, -1.8); g.counters.walked++;
      g.reservations = g.reservations.filter((x) => x !== r);
      log(g, 'mau', `Sem quarto para ${r.name}. Pagou-se a noite noutro hotel: ${eur(r.rate * 1.5)}.`);
    }
  }
}

/** Avança dez minutos. Não faz nada enquanto houver uma decisão ou relatório pendente. */
export function tick(g: Game) {
  if (g.event || g.report || g.over) return;
  g.minute += TICK;
  const t = timeOf(g), day = dayOf(g);
  if (t === 0) { nightAudit(g); if (g.over) return; startDay(g); }
  for (const r of [...g.reservations]) if (r.status === 'hospedado' && r.arrive + r.nights <= day && t >= r.leaveMin) checkout(g, r);
  if (t % 60 === 0) hourly(g, t / 60);
  housekeeping(g, t);
  maintenance(g, t);
  reception(g, t);
  if (t % 60 === 0 && t >= 10 * 60 && t <= 20 * 60) maybeEvent(g);
}

export { DAY, avgLevel, oooOn };
