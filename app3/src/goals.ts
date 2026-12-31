import type { Game } from '../../shared/types.ts';
import { avgLevel, dayOf, has, sum } from './core.ts';

const last = (g: Game) => g.history[g.history.length - 1];
const month = (g: Game) => g.history.slice(-30);

export const GOALS: { id: string; title: string; text: string; reward: number; check: (g: Game) => boolean }[] = [
  { id: 'semana', title: 'Primeira semana', text: 'Dirigir o hotel durante sete dias.', reward: 1500, check: (g) => dayOf(g) >= 7 },
  { id: 'ocup80', title: 'Boa casa', text: 'Chegar a 80 % de ocupação numa noite.', reward: 2000, check: (g) => last(g)?.occ >= 0.8 },
  { id: 'reviews', title: 'Dar que falar', text: 'Receber 25 avaliações de hóspedes.', reward: 2000, check: (g) => g.counters.reviews >= 25 },
  { id: 'bar', title: 'O que vai tomar?', text: 'Abrir o bar do lobby.', reward: 2500, check: (g) => has(g, 'bar') },
  { id: 'cheia', title: 'Casa cheia', text: 'Vender todos os quartos na mesma noite.', reward: 4000, check: (g) => last(g)?.occ >= 1 },
  { id: 'estrela3', title: 'Três estrelas', text: 'Passar na inspeção das três estrelas.', reward: 6000, check: (g) => g.stars >= 3 },
  { id: 'adr', title: 'Preço de respeito', text: 'Fechar uma noite com preço médio (ADR) acima de 140 €.', reward: 4000, check: (g) => last(g)?.adr > 140 && last(g).sold >= 10 },
  { id: 'rep75', title: 'Nome feito', text: 'Chegar a 75 pontos de reputação.', reward: 5000, check: (g) => g.reputation >= 75 },
  { id: 'gop', title: 'Mês de ouro', text: 'Somar 30 000 € de resultado operacional em 30 dias.', reward: 8000, check: (g) => sum(month(g).map((d) => d.gop)) >= 30000 },
  { id: 'piso4', title: 'Mais um andar', text: 'Construir um piso novo.', reward: 8000, check: (g) => g.floorsBuilt > 0 },
  { id: 'estrela4', title: 'Quatro estrelas', text: 'Passar na inspeção das quatro estrelas.', reward: 15000, check: (g) => g.stars >= 4 },
  { id: 'rico', title: 'Contas em ordem', text: 'Ter 150 000 € em caixa e nenhuma dívida.', reward: 10000, check: (g) => g.cash >= 150000 && g.loan === 0 },
  { id: 'ano', title: 'Um ano à frente da casa', text: 'Dirigir o hotel durante 365 dias.', reward: 20000, check: (g) => dayOf(g) >= 365 },
  { id: 'estrela5', title: 'Grande Hotel', text: 'Conquistar as cinco estrelas.', reward: 50000, check: (g) => g.stars >= 5 },
];

export function starRequirements(g: Game): { stars: number; reqs: { label: string; done: boolean }[] } | null {
  const lvl = avgLevel(g), r = (label: string, done: boolean) => ({ label, done });
  if (g.stars === 2) return { stars: 3, reqs: [
    r('Reputação de 60 pontos', g.reputation >= 60), r('Conforto médio dos quartos: nível 2', lvl >= 2),
    r('Wi-Fi de fibra', has(g, 'wifi')), r('Bar do lobby', has(g, 'bar')),
  ] };
  if (g.stars === 3) return { stars: 4, reqs: [
    r('Reputação de 72 pontos', g.reputation >= 72), r('Conforto médio dos quartos: nível 3', lvl >= 3),
    r('Restaurante', has(g, 'restaurante')), r('Ginásio', has(g, 'ginasio')), r('32 quartos', g.rooms.length >= 32),
  ] };
  if (g.stars === 4) return { stars: 5, reqs: [
    r('Reputação de 82 pontos', g.reputation >= 82), r('Conforto médio dos quartos: nível 4', lvl >= 4),
    r('Spa', has(g, 'spa')), r('Piscina', has(g, 'piscina')), r('Sala de conferências', has(g, 'conferencias')), r('40 quartos', g.rooms.length >= 40),
  ] };
  return null;
}
