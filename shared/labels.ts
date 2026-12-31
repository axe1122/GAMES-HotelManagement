import type { Channel, CityId, Difficulty, HotelConfig, LedgerKey, Pref, Role, RoomStatus, RoomType, Segment } from './types.ts';

export const ROOM_TYPE: Record<RoomType, string> = { standard: 'Standard', superior: 'Superior', familiar: 'Familiar', suite: 'Suite VIP' };
export const CAPACITY: Record<RoomType, number> = { standard: 2, superior: 2, familiar: 4, suite: 3 };
export const TYPE_RANK: Record<RoomType, number> = { standard: 0, superior: 1, familiar: 2, suite: 3 };
export const ROLE: Record<Role, string> = { rececao: 'Receção', limpeza: 'Limpeza', manutencao: 'Manutenção', restauracao: 'Restauração' };
export const SEGMENT: Record<Segment, string> = { negocios: 'Negócios', lazer: 'Lazer', familia: 'Família', romantico: 'Escapadinha a dois' };
export const CHANNEL: Record<Channel, string> = { direto: 'Reserva direta', ota: 'Site de reservas', empresa: 'Empresa' };
export const STATUS: Record<RoomStatus, string> = { livre: 'Livre', ocupado: 'Ocupado', sujo: 'Por limpar', limpeza: 'Em limpeza', fora: 'Fora de serviço' };
export const PREF: Record<Pref, string> = {
  andar_alto: 'um piso alto (3.º ou acima)', andar_baixo: 'o 1.º piso', sossego: 'um quarto sossegado, longe do elevador', frente: 'um quarto com vista, virado à frente',
};
export const LEDGER: Record<LedgerKey, string> = {
  quartos: 'Alojamento', restauracao: 'Restauração e bar', outros: 'Outras receitas',
  pessoal: 'Pessoal', comissoes: 'Comissões de reservas', consumos: 'Lavandaria e consumos', energia: 'Água e energia',
  manutencao: 'Manutenção', marketing: 'Marketing', fixos: 'Custos fixos', compensacoes: 'Compensações a hóspedes',
  juros: 'Juros', investimento: 'Obras e investimento', financiamento: 'Empréstimos e acertos',
};
export const CITY: Record<CityId, { name: string; text: string }> = {
  lisboa: { name: 'Lisboa', text: 'Procura estável todo o ano. Muitos hóspedes de negócios durante a semana.' },
  algarve: { name: 'Algarve', text: 'Verões cheios, invernos longos. Famílias e praia.' },
  douro: { name: 'Douro', text: 'Casais, vinho e sossego. O pico chega com as vindimas, em setembro.' },
};
export const DIFFICULTY: Record<Difficulty, { name: string; text: string }> = {
  descontraido: { name: 'Descontraído', text: 'Mais dinheiro inicial, hóspedes pacientes e o banco nunca fecha o hotel.' },
  equilibrado: { name: 'Equilibrado', text: 'As contas pedem atenção, mas há margem para errar.' },
  exigente: { name: 'Exigente', text: 'Pouco dinheiro, hóspedes difíceis e um banco sem paciência.' },
};

export const START_CASH: Record<Difficulty, number> = { descontraido: 90000, equilibrado: 50000, exigente: 25000 };
/** Mais de oito quartos por piso deixaria a planta ilegível. */
export const PER_FLOOR = [4, 6, 8];
export const LIMITS = { floors: 12, minRooms: 4, staff: 40, cash: 5_000_000 };
export const roomTotal = (r: Record<RoomType, number>) => Object.values(r).reduce((a, b) => a + b, 0);

/** Pessoas necessárias. Mais estrelas, mais serviço por quarto; na limpeza a norma do setor é 12-16 quartos por turno. */
export function neededStaff(rooms: number, stars: number, guests: number, restaurant: boolean): Record<Role, number> {
  const service = 1 + 0.2 * (stars - 2), n = rooms * service;
  return {
    rececao: Math.max(1, Math.ceil(n / 13)), limpeza: Math.max(1, Math.ceil(n / 13)), manutencao: Math.max(1, Math.round(rooms / 30)),
    restauracao: Math.max(1, Math.ceil((guests * service) / (restaurant ? 11 : 22))),
  };
}
/** Equipa aconselhada para uma ocupação de 75 %. */
export const adviseStaff = (c: Pick<HotelConfig, 'rooms' | 'stars' | 'facilities'>) =>
  neededStaff(roomTotal(c.rooms), c.stars, roomTotal(c.rooms) * 0.75 * 1.9, c.facilities.restaurante);
export const startCash = (d: Difficulty, rooms: number) => Math.round((START_CASH[d] * Math.max(1, rooms / 24)) / 1000) * 1000;
export const defaultConfig = (d: Difficulty): HotelConfig => ({
  rooms: { standard: 14, superior: 6, familiar: 2, suite: 2 }, perFloor: 8, comfort: 0,
  staff: { rececao: 2, limpeza: 2, manutencao: 1, restauracao: 2 }, cash: START_CASH[d], reputation: 55, stars: 2,
  facilities: { wifi: false, bar: false, restaurante: false, ginasio: false, piscina: false, spa: false, conferencias: false, estacionamento: false, solar: false },
});
export const FACILITY: Record<keyof HotelConfig['facilities'], string> = {
  wifi: 'Wi-Fi de fibra', bar: 'Bar do lobby', restaurante: 'Restaurante', ginasio: 'Ginásio', piscina: 'Piscina',
  spa: 'Spa', conferencias: 'Sala de conferências', estacionamento: 'Estacionamento', solar: 'Painéis solares',
};

// Separador de milhares sempre visível: "1 234 €" (o Intl em pt-PT omite-o abaixo de 10 000).
export const num = (v: number, d = 0) => {
  const [i, f] = Math.abs(v).toFixed(d).split('.');
  const s = i.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + (f ? ',' + f : '');
  return v < 0 && /[1-9]/.test(s) ? '−' + s : s;
};
export const eur = (v: number) => num(v) + '\u00a0€';
export const signed = (v: number) => (Math.round(v) > 0 ? '+' : '') + eur(v);
export const pct = (v: number) => num(v * 100) + '\u00a0%';
export const plural = (n: number, one: string, many: string) => `${num(n)} ${n === 1 ? one : many}`;
