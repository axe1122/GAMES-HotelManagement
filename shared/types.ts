export type RoomType = 'standard' | 'superior' | 'familiar' | 'suite';
export type Role = 'rececao' | 'limpeza' | 'manutencao' | 'restauracao';
export type Segment = 'negocios' | 'lazer' | 'familia' | 'romantico';
export type Channel = 'direto' | 'ota' | 'empresa';
export type CityId = 'lisboa' | 'algarve' | 'douro';
export type Difficulty = 'descontraido' | 'equilibrado' | 'exigente';
export type FacilityId =
  | 'wifi' | 'bar' | 'restaurante' | 'ginasio' | 'piscina'
  | 'spa' | 'conferencias' | 'estacionamento' | 'solar';
export type Pref = 'andar_alto' | 'andar_baixo' | 'sossego' | 'frente';

/** Estado visível de um quarto, tal como aparece na planta. */
export type RoomStatus = 'livre' | 'ocupado' | 'sujo' | 'limpeza' | 'fora';

export type LedgerKey =
  | 'quartos' | 'restauracao' | 'outros'
  | 'pessoal' | 'comissoes' | 'consumos' | 'energia' | 'manutencao'
  | 'marketing' | 'fixos' | 'compensacoes' | 'juros' | 'investimento' | 'financiamento';
export type Ledger = Record<LedgerKey, number>;

export interface Room {
  id: number; // número da porta: 101, 102...
  floor: number;
  pos: number; // 0-3 lado da frente, 4-7 traseiras
  type: RoomType;
  level: number; // conforto 1-5
  condition: number; // 0-100
  state: 'limpo' | 'sujo' | 'limpeza' | 'fora';
  work: number; // minutos de limpeza em falta
  priority: boolean;
  resId: number | null;
  issue: { text: string; work: number } | null;
  oooUntil: number | null; // dia em que terminam as obras
  oooReason: string | null;
}

export interface Reservation {
  id: number;
  name: string;
  country: string;
  party: number;
  segment: Segment;
  channel: Channel;
  type: RoomType;
  stayType: RoomType; // tipo de quarto realmente atribuído
  arrive: number;
  nights: number;
  rate: number;
  status: 'reservado' | 'espera' | 'hospedado';
  arriveMin: number;
  leaveMin: number;
  waited: number;
  roomId: number | null;
  satisfaction: number;
  causes: Record<string, number>;
  pref: Pref | null;
  vip: boolean;
}

export interface Staff {
  id: number; name: string; role: Role; skill: number; morale: number;
  wage: number; hiredDay: number; trainingUntil: number | null;
}

export interface Review {
  id: number; day: number; name: string; country: string; score: number; text: string; room: number;
}
export interface LogEntry { id: number; minute: number; kind: 'info' | 'bom' | 'mau' | 'marco'; text: string }
export interface Modifier {
  key: string; label: string; until: number;
  demand?: number; price?: number; satisfaction?: number; morale?: number; energy?: number;
}
export interface PendingEvent {
  id: string; title: string; text: string;
  ctx: { roomId?: number; resId?: number; staffId?: number };
  choices: { label: string; detail: string; disabled?: boolean }[];
}
export interface DayRecord {
  day: number; rooms: number; sold: number; occ: number; adr: number; revpar: number; goppar: number;
  revenue: number; costs: number; gop: number; net: number; cash: number; reputation: number;
  guests: number; arrivals: number; departures: number; lost: number; walked: number; ledger: Ledger;
}
export interface Policy {
  prices: Record<RoomType, number>;
  dynamic: boolean;
  overbooking: number; // 0-15 %
  ota: boolean;
  marketing: number; // € por dia
  autoReception: boolean;
  dailyReport: boolean;
}
export interface Facility { built: boolean; readyDay: number | null }

export interface Game {
  version: 1;
  id: string; name: string; city: CityId; difficulty: Difficulty;
  seed: number; nextId: number;
  minute: number; speed: 0 | 1 | 2 | 3;
  cash: number; loan: number; stars: number; reputation: number;
  perFloor: number; // quartos por piso: 4, 6 ou 8
  market: number; // procura base, proporcional ao tamanho configurado
  floorsBuilt: number;
  rooms: Room[]; reservations: Reservation[]; staff: Staff[]; candidates: Staff[];
  facilities: Record<FacilityId, Facility>;
  floorBuild: { floor: number; readyDay: number } | null;
  policy: Policy;
  modifiers: Modifier[];
  event: PendingEvent | null; lastEventDay: number; recentEvents: string[];
  report: DayRecord | null;
  today: Ledger;
  counters: { arrivals: number; departures: number; lost: number; walked: number; guests: number; served: number; reviews: number };
  history: DayRecord[]; reviews: Review[]; log: LogEntry[];
  objectives: string[];
  negativeDays: number; rescues: number; over: boolean;
}

/** Configuração do hotel. Ao criar um jogo usa-se inteira; a meio, só o que mudou. */
export interface HotelConfig {
  rooms: Record<RoomType, number>;
  perFloor: number;
  comfort: number; // 0 = misto (1 e 2)
  staff: Record<Role, number>;
  cash: number; reputation: number; stars: number;
  facilities: Record<FacilityId, boolean>;
}
export type ConfigChange = Partial<Omit<HotelConfig, 'staff' | 'facilities'>> & { staff?: Partial<HotelConfig['staff']>; facilities?: Partial<HotelConfig['facilities']>; name?: string };

export interface Prefs {
  theme: 'claro' | 'escuro';
  fontScale: number; // 1 a 1.75
  contrast: boolean;
  calm: boolean; // reduzir animações
  sound: boolean;
}

export interface SaveInfo { id: string; name: string; city: string; day: number; stars: number; cash: number; savedAt: number }

export interface ForecastDay { day: number; label: string; sold: number; rooms: number; occ: number; price: number }

/** O que a API envia aos dois front-ends. */
export interface GameView extends Omit<Game, 'seed' | 'nextId' | 'recentEvents' | 'reservations' | 'history' | 'log' | 'reviews' | 'rooms'> {
  day: number; dateLabel: string; clock: string; weekday: string;
  cityName: string;
  rooms: (Room & { status: RoomStatus; side: 'frente' | 'traseiras'; quiet: boolean; freeDays: number })[];
  guests: Reservation[]; waiting: Reservation[]; arrivals: Reservation[]; upcoming: Reservation[];
  departuresToday: number;
  totals: { rooms: number; occupied: number; free: number; dirty: number; ooo: number; occ: number; guests: number };
  live: { adr: number; revpar: number };
  forecast: ForecastDay[];
  recommended: Record<RoomType, number>;
  quotes: Record<RoomType, number>;
  history: DayRecord[]; log: LogEntry[]; reviews: Review[];
  catalogue: { id: FacilityId; name: string; text: string; cost: number; daily: number; days: number }[];
  staffNeed: Record<Role, { have: number; need: number }>;
  starNext: { stars: number; reqs: { label: string; done: boolean }[] } | null;
  goals: { id: string; title: string; text: string; reward: number; done: boolean }[];
  loanMax: number;
  floorCost: number | null;
}

export interface UpdateState {
  current: string;
  status: 'parado' | 'procurar' | 'descarregar' | 'pronta' | 'atual' | 'erro';
  version?: string; percent?: number;
}
/** `update` é nulo fora da aplicação instalada, por exemplo no navegador. */
export interface Snapshot { game: GameView | null; prefs: Prefs; saves: SaveInfo[]; update: UpdateState | null }
