import type { CityId, Difficulty, FacilityId, Role, RoomType, Segment } from '../../shared/types.ts';

export const TYPES: RoomType[] = ['standard', 'superior', 'familiar', 'suite'];
export const ROLES: Role[] = ['rececao', 'limpeza', 'manutencao', 'restauracao'];

export const BASE_PRICE: Record<RoomType, number> = { standard: 88, superior: 118, familiar: 138, suite: 210 };
/** Minutos de limpeza após saída. Referência do setor: 30-45 min numa saída, 15-25 numa estadia. */
export const CLEAN_MIN: Record<RoomType, number> = { standard: 34, superior: 38, familiar: 45, suite: 58 };
export const STAY_CLEAN_MIN = 18;
export const UPGRADE_FACTOR: Record<RoomType, number> = { standard: 1, superior: 1.2, familiar: 1.3, suite: 1.8 };

/** Custo diário total de um trabalhador (com encargos). */
export const MARKET_WAGE: Record<Role, number> = { rececao: 62, limpeza: 54, manutencao: 66, restauracao: 58 };

interface City { demand: number; price: number; months: number[]; segments: Record<Segment, number> }
export const CITIES: Record<CityId, City> = {
  lisboa: {
    demand: 1, price: 1,
    months: [0.72, 0.78, 0.92, 1.05, 1.12, 1.15, 1.1, 1.12, 1.18, 1.08, 0.85, 0.8],
    segments: { negocios: 38, lazer: 34, familia: 14, romantico: 14 },
  },
  algarve: {
    demand: 1.08, price: 0.98,
    months: [0.45, 0.52, 0.72, 0.95, 1.08, 1.3, 1.5, 1.6, 1.28, 0.95, 0.55, 0.52],
    segments: { negocios: 10, lazer: 42, familia: 32, romantico: 16 },
  },
  douro: {
    demand: 0.92, price: 1.1,
    months: [0.55, 0.62, 0.8, 1, 1.12, 1.12, 1.1, 1.18, 1.45, 1.25, 0.75, 0.72],
    segments: { negocios: 12, lazer: 34, familia: 14, romantico: 40 },
  },
};

export const DIFF: Record<Difficulty, { cash: number; patience: number; demand: number; rescues: number }> = {
  descontraido: { cash: 90000, patience: 0.6, demand: 1.12, rescues: Infinity },
  equilibrado: { cash: 50000, patience: 1, demand: 1, rescues: 2 },
  exigente: { cash: 25000, patience: 1.3, demand: 0.92, rescues: 1 },
};

export const SEG: Record<Segment, { nights: number[]; lead: number; types: Partial<Record<RoomType, number>>; dow: number[]; party: number[] }> = {
  // dow: segunda a domingo (procura relativa por dia de chegada)
  negocios: { nights: [1, 1, 2, 2, 3], lead: 6, types: { standard: 60, superior: 35, suite: 5 }, dow: [1.3, 1.3, 1.2, 1, 0.4, 0.2, 0.7], party: [1, 1, 1, 2] },
  lazer: { nights: [2, 2, 3, 3, 4, 5], lead: 14, types: { standard: 62, superior: 32, suite: 6 }, dow: [0.8, 0.7, 0.8, 1, 1.4, 1.2, 0.8], party: [1, 2, 2, 2] },
  familia: { nights: [2, 3, 3, 4, 6], lead: 16, types: { familiar: 90, suite: 10 }, dow: [0.8, 0.6, 0.6, 0.8, 1.4, 1.5, 0.9], party: [3, 3, 4] },
  romantico: { nights: [1, 2, 2, 3], lead: 10, types: { standard: 25, superior: 47, suite: 28 }, dow: [0.4, 0.4, 0.6, 0.9, 1.8, 1.5, 0.4], party: [2] },
};

export interface FacilitySpec {
  id: FacilityId; name: string; text: string; cost: number; daily: number; days: number;
  revenue: number; /** receita média por hóspede e dia */ demand: number; appeal: Partial<Record<Segment, number>>;
}
export const FACILITIES: FacilitySpec[] = [
  { id: 'wifi', name: 'Wi-Fi de fibra', text: 'Acaba com a queixa mais frequente de quem viaja em trabalho.', cost: 3500, daily: 8, days: 2, revenue: 0, demand: 0.03, appeal: { negocios: 7, lazer: 3, familia: 3, romantico: 2 } },
  { id: 'bar', name: 'Bar do lobby', text: 'Receita todas as noites, sobretudo ao fim de semana.', cost: 12000, daily: 30, days: 4, revenue: 6, demand: 0.03, appeal: { negocios: 3, lazer: 4, romantico: 4 } },
  { id: 'estacionamento', name: 'Estacionamento', text: 'Pago à noite. Atrai famílias e quem viaja de carro.', cost: 18000, daily: 10, days: 5, revenue: 3, demand: 0.05, appeal: { familia: 4, negocios: 2 } },
  { id: 'ginasio', name: 'Ginásio', text: 'Exigido para as quatro estrelas. Quase todos perguntam, poucos o usam.', cost: 15000, daily: 20, days: 4, revenue: 0, demand: 0.04, appeal: { negocios: 4, lazer: 2 } },
  { id: 'solar', name: 'Painéis solares', text: 'Cortam 35 % da conta de água e energia.', cost: 22000, daily: 0, days: 5, revenue: 0, demand: 0.01, appeal: {} },
  { id: 'restaurante', name: 'Restaurante', text: 'Boa receita, mas precisa de equipa de restauração.', cost: 28000, daily: 90, days: 7, revenue: 17, demand: 0.07, appeal: { lazer: 4, romantico: 6, familia: 4, negocios: 3 } },
  { id: 'conferencias', name: 'Sala de conferências', text: 'Eventos de empresas durante a semana.', cost: 38000, daily: 40, days: 7, revenue: 5, demand: 0.08, appeal: { negocios: 6 } },
  { id: 'piscina', name: 'Piscina', text: 'No verão, vende quartos sozinha.', cost: 45000, daily: 70, days: 10, revenue: 0, demand: 0.12, appeal: { lazer: 6, familia: 9, romantico: 4 } },
  { id: 'spa', name: 'Spa', text: 'Massagens, sauna e silêncio cobrado à hora.', cost: 55000, daily: 110, days: 10, revenue: 10, demand: 0.09, appeal: { romantico: 9, lazer: 5, negocios: 2 } },
];
export const FAC = Object.fromEntries(FACILITIES.map((f) => [f.id, f])) as Record<FacilityId, FacilitySpec>;

export const PEOPLE: Record<string, { w: number; first: string[]; last: string[] }> = {
  Portugal: { w: 28, first: ['Helena', 'Rui', 'Teresa', 'Duarte', 'Inês', 'Tiago', 'Graça', 'Nuno', 'Sofia', 'Artur'], last: ['Vasconcelos', 'Moreira', 'Tavares', 'Pinheiro', 'Azevedo', 'Cardoso', 'Fonseca', 'Leal', 'Brandão', 'Matos'] },
  Espanha: { w: 13, first: ['Carmen', 'Javier', 'Lucía', 'Álvaro', 'Pilar', 'Diego'], last: ['Navarro', 'Ortega', 'Romero', 'Iglesias', 'Vidal', 'Serrano'] },
  'Reino Unido': { w: 13, first: ['Margaret', 'Oliver', 'Fiona', 'Graham', 'Hazel', 'Simon'], last: ['Whitcombe', 'Harding', 'Ellis', 'Barlow', 'Pemberton', 'Shaw'] },
  França: { w: 11, first: ['Camille', 'Luc', 'Hélène', 'Antoine', 'Margaux', 'Bernard'], last: ['Lefèvre', 'Moreau', 'Girard', 'Dubois', 'Fontaine', 'Mercier'] },
  Alemanha: { w: 11, first: ['Ingrid', 'Jürgen', 'Katrin', 'Matthias', 'Ute', 'Stefan'], last: ['Hoffmann', 'Keller', 'Brandt', 'Vogel', 'Lorenz', 'Seidel'] },
  'Estados Unidos': { w: 10, first: ['Diane', 'Walter', 'Monica', 'Greg', 'Yvonne', 'Curtis'], last: ['Reynolds', 'Caldwell', 'Hayes', 'Bennett', 'Novak', 'Whitaker'] },
  Brasil: { w: 8, first: ['Renata', 'Caio', 'Beatriz', 'Otávio', 'Lívia', 'Murilo'], last: ['Siqueira', 'Barbosa', 'Prado', 'Nogueira', 'Teixeira', 'Campos'] },
  Itália: { w: 6, first: ['Chiara', 'Paolo', 'Giulia', 'Enzo'], last: ['Ricci', 'Colombo', 'Marini', 'Gallo'] },
};
export const STAFF_FIRST = ['Amélia', 'Bruno', 'Carla', 'Davide', 'Elsa', 'Fábio', 'Gabriela', 'Hugo', 'Irina', 'Joaquim', 'Lurdes', 'Márcio', 'Nádia', 'Óscar', 'Patrícia', 'Raquel', 'Sandro', 'Tânia', 'Valter', 'Zulmira'];
export const STAFF_LAST = ['Antunes', 'Baptista', 'Correia', 'Domingues', 'Esteves', 'Figueiredo', 'Guerreiro', 'Henriques', 'Lourenço', 'Marques', 'Neves', 'Peixoto', 'Quintela', 'Ramalho', 'Simões', 'Valente'];

export const ISSUES = ['Torneira a pingar', 'Ar condicionado avariado', 'Lâmpadas fundidas', 'Autoclismo a correr', 'Fechadura presa', 'Televisão sem sinal', 'Estore encravado', 'Água quente a falhar'];

export const PRAISE: Record<string, string[]> = {
  conforto: ['O colchão merecia um prémio. Dormimos até à hora do pequeno-almoço acabar.', 'Quarto impecável, melhor do que nas fotografias.'],
  estado: ['Tudo bem conservado, nota-se cuidado.', 'Nada partido, nada a pingar. Hoje em dia já é raro.'],
  servicos: ['O hotel tem tudo o que precisávamos sem sair à rua.', 'Boas comodidades. Quase não vimos a cidade.'],
  preco: ['Pagámos menos do que esperávamos e recebemos mais.', 'Excelente relação qualidade-preço.'],
  equipa: ['A equipa sabia o nosso nome ao segundo dia.', 'Pessoal atencioso sem ser intrometido.'],
  preferencia: ['Pedimos um quarto a nosso gosto e acertaram em cheio.', 'Ouviram o que pedimos ao chegar. Voltaremos.'],
  oferta: ['Deram-nos um quarto melhor do que o reservado. Assim é fácil gostar.'],
  geral: ['Estadia agradável, sem nada a apontar.', 'Cumpriu tudo o que prometia.'],
};
export const GRIPE: Record<string, string[]> = {
  conforto: ['O quarto pedia uma remodelação. Já a pedia há uns anos.', 'A cama rangia sempre que alguém respirava.'],
  estado: ['Tinta a descascar e uma alcatifa com histórias para contar.', 'O quarto estava gasto.'],
  preco: ['Pagámos preço de palácio por um quarto normal.', 'Caro para o que oferece.'],
  equipa: ['A equipa parecia exausta. Tivemos pena, mas também tivemos sede.', 'Serviço lento e pouca gente à vista.'],
  espera: ['Esperámos tanto na receção que já conhecíamos os sofás pelo nome.', 'Check-in demorado depois de uma viagem longa.'],
  avaria: ['Reportámos uma avaria e ficámos a vê-la envelhecer.', 'Algo no quarto não funcionava e ninguém apareceu a tempo.'],
  limpeza: ['Ninguém passou a arrumar o quarto.', 'As toalhas do primeiro dia foram também as do último.'],
  pequeno_almoco: ['Fila para o café ao pequeno-almoço e pouca gente a servir.', 'O pequeno-almoço estava sempre por repor.'],
  quarto: ['Reservámos uma categoria e recebemos outra pior.'],
  geral: ['Esperávamos um pouco mais.', 'Não foi mau. Também não foi bom.'],
};
