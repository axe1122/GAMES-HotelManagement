import type { FacilityId, Game, RoomType } from '../../shared/types.ts';
import { LIMITS, ROOM_TYPE, eur, plural } from '../../shared/labels.ts';
import { FAC, UPGRADE_FACTOR } from './data.ts';
import { Refused, TYPES, addMod, clamp, dayOf, freeOn, log, oooOn, post, prefMet, resOf, roomOf } from './core.ts';
import { canHost, fixIssue, settle, tick } from './sim.ts';
import { resolveEvent } from './events.ts';
import { configure, readChange } from './config.ts';

export { Refused };
const no = (m: string): never => { throw new Refused(m); };
const spend = (g: Game, v: number) => { if (g.cash < v) no(`Faltam ${eur(v - g.cash)} em caixa.`); };

export const upgradeCost = (t: RoomType, level: number) => Math.round((900 * level * UPGRADE_FACTOR[t]) / 50) * 50;
export const REFRESH_COST = 350;
export const CONVERT_COST = 6000;
export const TRAIN_COST = 400;
export const loanMax = (g: Game) => 50000 * g.stars;
export const floorCost = (g: Game) => {
  const top = Math.max(...g.rooms.map((r) => r.floor));
  return top >= LIMITS.floors ? null : Math.round((Math.max(40000, 60000 + (top - 3) * 25000) * g.perFloor) / 8);
};

type P = Record<string, unknown>;
const n = (p: P, k: string) => { const v = Number(p[k]); return Number.isFinite(v) ? v : no('Valor inválido.'); };
const room = (g: Game, p: P) => roomOf(g, n(p, 'roomId')) ?? no('Esse quarto não existe.');
const person = (g: Game, p: P) => g.staff.find((s) => s.id === n(p, 'staffId')) ?? no('Essa pessoa já não trabalha aqui.');

function works(g: Game, p: P, days: number, cost: number, reason: string) {
  const r = room(g, p), today = dayOf(g);
  if (r.resId !== null) no('O quarto está ocupado. Espere pela saída do hóspede.');
  if (oooOn(r, today)) no('O quarto já está em obras.');
  spend(g, cost);
  // Só entra em obras se sobrar um quarto desta categoria para cada reserva já aceite.
  for (let d = today; d < today + days; d++) if (freeOn(g, r.type, d) < 1) no(`Os quartos ${ROOM_TYPE[r.type]} estão todos reservados nos próximos dias. Tente outra altura.`);
  post(g, 'investimento', -cost);
  Object.assign(r, { state: 'fora', work: 0, issue: null, oooUntil: today + days, oooReason: reason });
  return r;
}

export const ACTIONS: Record<string, (g: Game, p: P) => string> = {
  configure(g, p) { return configure(g, readChange(p.config)); },
  speed(g, p) { g.speed = clamp(Math.round(n(p, 'value')), 0, 3) as Game['speed']; return ''; },
  skip(g) {
    if (g.event) no('Há uma decisão à sua espera.');
    g.report = null;
    const until = (dayOf(g) + (g.minute % 1440 < 480 ? 0 : 1)) * 1440 + 480;
    while (g.minute < until && !g.event && !g.report && !g.over) tick(g);
    return '';
  },
  report(g) { g.report = null; return ''; },
  event(g, p) {
    const i = n(p, 'choice');
    if (!g.event) no('Essa decisão já foi tomada.');
    const c = g.event!.choices[i] ?? no('Opção inválida.');
    if (c.disabled) no('Não há dinheiro para essa opção.');
    return resolveEvent(g, i);
  },
  checkin(g, p) {
    const res = resOf(g, n(p, 'resId')) ?? no('Esse hóspede já foi instalado.');
    const r = room(g, p);
    if (res.status !== 'espera') no('Esse hóspede já foi instalado.');
    if (!canHost(res, r)) no('Esse quarto não está pronto ou é pequeno para o grupo.');
    const liked = prefMet(g, res, r);
    settle(g, res, r);
    if (liked) post(g, 'outros', 10);
    return liked ? `${res.name} ficou no ${r.id}, tal como tinha pedido. Deixou 10 € de gorjeta.` : `${res.name} ficou no quarto ${r.id}.`;
  },
  priority(g, p) { const r = room(g, p); r.priority = !r.priority; return r.priority ? `O quarto ${r.id} passa à frente.` : `O quarto ${r.id} volta à fila normal.`; },
  urgentClean(g, p) {
    const r = room(g, p);
    if (r.resId !== null || (r.state !== 'sujo' && r.state !== 'limpeza')) no('Este quarto não precisa de limpeza.');
    spend(g, 30); post(g, 'pessoal', -30); Object.assign(r, { state: 'limpo', work: 0, priority: false });
    return `O quarto ${r.id} está pronto.`;
  },
  urgentFix(g, p) {
    const r = room(g, p);
    if (!r.issue) no('Este quarto não tem avarias.');
    spend(g, 140); post(g, 'manutencao', -140); fixIssue(g, r);
    return `Avaria resolvida no quarto ${r.id}.`;
  },
  refresh(g, p) { const r = works(g, p, 1, REFRESH_COST, 'Pintura e arranjos'); r.condition = 100; return `Arranjos no quarto ${r.id}. Fica pronto amanhã.`; },
  upgrade(g, p) {
    const r = room(g, p);
    if (r.level >= 5) no('Este quarto já tem o conforto máximo.');
    works(g, p, 2, upgradeCost(r.type, r.level), 'Remodelação'); r.level++; r.condition = 100;
    return `Remodelação no quarto ${r.id}. Fica pronto daqui a dois dias, com conforto ${r.level}.`;
  },
  convert(g, p) {
    const r = room(g, p), t = p.to as RoomType;
    if (!TYPES.includes(t)) no('Categoria inválida.');
    if (r.type === t) no('O quarto já é dessa categoria.');
    // Garante que as reservas futuras da categoria atual continuam a caber.
    for (let d = dayOf(g); d < dayOf(g) + 46; d++) if (freeOn(g, r.type, d) < 1) no(`Ainda há reservas para todos os quartos ${ROOM_TYPE[r.type]}. Tente outra altura.`);
    works(g, p, 4, CONVERT_COST, `Conversão para ${ROOM_TYPE[t]}`); r.type = t; r.condition = 100;
    return `O quarto ${r.id} vai passar a ${ROOM_TYPE[t]}. Obras de quatro dias.`;
  },
  hire(g, p) {
    const c = g.candidates.find((x) => x.id === n(p, 'staffId')) ?? no('Essa pessoa já aceitou outro emprego.');
    g.candidates = g.candidates.filter((x) => x !== c);
    c.hiredDay = dayOf(g); g.staff.push(c);
    log(g, 'info', `${c.name} entrou para a equipa.`);
    return `${c.name} começa já hoje.`;
  },
  fire(g, p) {
    const s = person(g, p), cost = s.wage * 10;
    spend(g, cost); post(g, 'pessoal', -cost); g.staff = g.staff.filter((x) => x !== s);
    g.staff.filter((x) => x.role === s.role).forEach((x) => { x.morale = Math.max(0, x.morale - 6); });
    return `${s.name} saiu, com ${eur(cost)} de indemnização.`;
  },
  wage(g, p) {
    const s = person(g, p), v = clamp(Math.round(n(p, 'value')), 46, 250), up = v - s.wage;
    s.wage = v; s.morale = clamp(s.morale + clamp((up / s.wage) * 100, -30, 20), 0, 100);
    return `${s.name} custa agora ${eur(v)} por dia.`;
  },
  train(g, p) {
    const s = person(g, p);
    if (s.trainingUntil !== null) no('Já está em formação.');
    if (s.skill >= 5) no('Já tem a competência máxima.');
    spend(g, TRAIN_COST); post(g, 'pessoal', -TRAIN_COST); s.trainingUntil = dayOf(g) + 3;
    return `${s.name} está em formação durante três dias.`;
  },
  policy(g, p) {
    const o = g.policy;
    if (p.prices && typeof p.prices === 'object') for (const t of TYPES) {
      const v = Number((p.prices as P)[t]);
      if (Number.isFinite(v)) o.prices[t] = clamp(Math.round(v), 20, 1500);
    }
    for (const k of ['dynamic', 'ota', 'autoReception', 'dailyReport'] as const) if (typeof p[k] === 'boolean') o[k] = p[k];
    if (p.overbooking !== undefined) o.overbooking = clamp(Math.round(n(p, 'overbooking')), 0, 15);
    if (p.marketing !== undefined) o.marketing = clamp(Math.round(n(p, 'marketing')), 0, 400);
    return 'Alterações guardadas.';
  },
  build(g, p) {
    const f = FAC[p.facility as FacilityId] ?? no('Instalação desconhecida.');
    const x = g.facilities[f.id];
    if (x.built || x.readyDay !== null) no('Já está construída ou em obras.');
    spend(g, f.cost); post(g, 'investimento', -f.cost); x.readyDay = dayOf(g) + f.days;
    log(g, 'info', `Começaram as obras: ${f.name}.`);
    return `${f.name}: pronto em ${plural(f.days, 'dia', 'dias')}.`;
  },
  floor(g) {
    const cost = floorCost(g) ?? no('O edifício já tem a altura máxima permitida.');
    if (g.floorBuild) no('Já há um piso em construção.');
    spend(g, cost); post(g, 'investimento', -cost);
    const floor = Math.max(...g.rooms.map((r) => r.floor)) + 1;
    g.floorBuild = { floor, readyDay: dayOf(g) + 14 };
    addMod(g, { key: 'obras', label: 'Barulho das obras', satisfaction: -3 }, 14);
    return `Começou a construção do ${floor}.º piso. Demora 14 dias.`;
  },
  borrow(g, p) {
    const v = Math.round(n(p, 'value'));
    if (v <= 0) no('Indique um valor.');
    if (g.loan + v > loanMax(g)) no(`O banco empresta até ${eur(loanMax(g))} no total.`);
    g.loan += v; post(g, 'financiamento', v);
    return `Entraram ${eur(v)} em caixa.`;
  },
  repay(g, p) {
    const v = Math.min(Math.round(n(p, 'value')), g.loan);
    if (v <= 0) no('Não há dívida para pagar.');
    spend(g, v); g.loan -= v; post(g, 'financiamento', -v);
    return g.loan ? `Pagou ${eur(v)}. Faltam ${eur(g.loan)}.` : 'Dívida saldada. O gerente do banco ficou quase triste.';
  },
  gift(g, p) { // gesto comercial para um hóspede instalado
    const res = resOf(g, n(p, 'resId')) ?? no('Esse hóspede já saiu.');
    if (res.status !== 'hospedado') no('Esse hóspede ainda não está instalado.');
    if (res.causes.mimo) no('Já recebeu uma atenção nesta estadia.');
    spend(g, 25); post(g, 'compensacoes', -25); res.causes.mimo = 6; res.satisfaction = clamp(res.satisfaction + 6, 0, 100);
    return `${res.name} encontrou fruta e um cartão no quarto.`;
  },
};
