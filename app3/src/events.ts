import type { Game, Reservation, Room, Staff } from '../../shared/types.ts';
import { addMod, clamp, dayOf, dowOf, has, log, monthOf, oooOn, pick, post, rep, resOf, rnd, roomOf, soldOn, team } from './core.ts';

interface Ctx { room?: Room; res?: Reservation; staff?: Staff }
interface Choice { label: string; detail: string; cost?: number; run: (g: Game, c: Ctx) => string }
interface Ev {
  id: string; w?: number; when?: (g: Game) => boolean; need?: 'guest' | 'staff';
  title: string; text: (g: Game, c: Ctx) => string; choices: Choice[];
}
const like = (r: Reservation | undefined, v: number) => { if (r) { r.satisfaction = clamp(r.satisfaction + v, 0, 100); r.causes.equipa = (r.causes.equipa ?? 0) + v; } };
const allGuests = (g: Game, v: number) => g.reservations.forEach((r) => r.status === 'hospedado' && like(r, v));
const mood = (g: Game, v: number) => g.staff.forEach((s) => { s.morale = clamp(s.morale + v, 0, 100); });
const pay = (g: Game, v: number) => post(g, 'compensacoes', -v);
const at = (c: Ctx) => `${c.res!.name}, do quarto ${c.room!.id}`;

export const EVENTS: Ev[] = [
  { id: 'influencer', title: 'Uma proposta irrecusável', text: () => 'Uma criadora de conteúdos com 340 mil seguidores pede duas noites grátis numa suite "em troca de visibilidade". Anexa um portefólio de fotografias de abacate.',
    choices: [
      { label: 'Aceitar', detail: 'Custa cerca de 300 €. O resultado é incerto.', cost: 300, run: (g) => { pay(g, 300); if (rnd(g) < 0.65) { addMod(g, { key: 'influencer', label: 'Vídeo viral sobre o hotel', demand: 0.25 }, 8); return 'O vídeo correu bem. A procura sobe 25 % durante oito dias.'; } rep(g, -1.5); return 'Publicou três vídeos. Todos sobre o autoclismo. Perdeu alguma reputação.'; } },
      { label: 'Propor 50 % de desconto', detail: 'Compromisso seguro, com efeito pequeno.', run: (g) => { addMod(g, { key: 'influencer', label: 'Menção nas redes sociais', demand: 0.08 }, 5); return 'Aceitou, um pouco ofendida. A procura sobe 8 % durante cinco dias.'; } },
      { label: 'Recusar com elegância', detail: 'Sem custos. A equipa agradece.', run: (g) => { mood(g, 3); return 'A receção emoldurou a sua resposta. O moral da equipa subiu.'; } },
    ] },
  { id: 'critico', title: 'Hóspede com caderninho', need: 'guest', text: (_g, c) => `${at(c)}, mede o pé-direito, fotografa os rodapés e pergunta a marca do sabonete. A governanta jura que é crítica de hotelaria.`,
    choices: [
      { label: 'Tratamento especial', detail: 'Flores, vinho e atenção: 180 €.', cost: 180, run: (g, c) => { pay(g, 180); like(c.res, 14); if (rnd(g) < 0.7) { rep(g, 3); return 'Era mesmo crítica. Saiu um artigo elogioso e a reputação subiu 3 pontos.'; } return 'Afinal vende sabonetes. Gostou muito do vinho.'; } },
      { label: 'Tratar como qualquer hóspede', detail: 'O hotel que fale por si.', run: (g) => { const good = g.reputation > 62; rep(g, good ? 2 : -1.5); return good ? 'O artigo elogia "um serviço igual para todos". A reputação subiu.' : 'O artigo fala em "charme por descobrir". A reputação desceu um pouco.'; } },
    ] },
  { id: 'inundacao', title: 'Água onde não devia haver', need: 'guest', w: 1.2, text: (_g, c) => `Um cano cedeu na casa de banho do quarto ${c.room!.id}. ${c.res!.name} está de pé em cima da cama, com as malas ao colo.`,
    choices: [
      { label: 'Chamar canalizador urgente', detail: '320 €, resolvido de imediato.', cost: 320, run: (g, c) => { post(g, 'manutencao', -320); like(c.res, 2); return 'Em 40 minutos estava seco. O hóspede ficou impressionado com a rapidez.'; } },
      { label: 'A manutenção trata disso', detail: 'Sem custo extra, mas o quarto fica com uma avaria.', run: (_g, c) => { c.room!.issue = { text: 'Cano rebentado', work: 150 }; like(c.res, -8); return 'A equipa está a caminho com baldes. O hóspede não esconde o que pensa.'; } },
      { label: 'Oferecer a noite e pedir desculpa', detail: 'Perde a noite e repara com calma.', run: (g, c) => { pay(g, c.res!.rate); c.room!.issue = { text: 'Cano rebentado', work: 120 }; like(c.res, 10); return 'O gesto foi apreciado. Há hóspedes que se molham com gosto por uma noite grátis.'; } },
    ] },
  { id: 'aumento', title: 'Uma conversa à porta fechada', need: 'staff', w: 1.3, text: (_g, c) => `${c.staff!.name} pede para falar consigo. Recebeu uma proposta do hotel do outro lado da rua e quer mais 12 %.`,
    choices: [
      { label: 'Dar o aumento', detail: 'O custo diário desta pessoa sobe 12 %.', run: (_g, c) => { c.staff!.wage = Math.round(c.staff!.wage * 1.12); c.staff!.morale = Math.min(100, c.staff!.morale + 25); return `${c.staff!.name} fica, e com outro ânimo.`; } },
      { label: 'Prémio único de 250 €', detail: 'Mais barato, com efeito menor.', cost: 250, run: (g, c) => { post(g, 'pessoal', -250); c.staff!.morale = Math.min(100, c.staff!.morale + 10); return 'Aceitou o prémio. Volta a falar consigo quando o gastar.'; } },
      { label: 'Recusar', detail: 'Pode ir-se embora.', run: (g, c) => { if (rnd(g) < 0.45) { g.staff = g.staff.filter((s) => s !== c.staff); return `${c.staff!.name} atravessou a rua. Literalmente.`; } c.staff!.morale = Math.max(0, c.staff!.morale - 22); return 'Ficou, mas deixou de dizer bom dia.'; } },
    ] },
  { id: 'casamento', title: 'Vem aí um casamento', when: (g) => soldOn(g, dayOf(g) + 6) < g.rooms.length * 0.6, text: () => 'Uma organizadora de casamentos procura um hotel para o copo-d’água e para alojar parte da família. Avisa que o tio do noivo canta.',
    choices: [
      { label: 'Aceitar com serviço completo', detail: 'Rende cerca de 2 800 €. Os outros hóspedes vão ouvir o tio.', run: (g) => { post(g, 'outros', 2800); allGuests(g, -6); mood(g, -5); return 'A festa rendeu 2 800 €. O tio cantou até às três.'; } },
      { label: 'Aceitar só até à meia-noite', detail: 'Rende menos, mas ninguém se queixa.', run: (g) => { post(g, 'outros', 1500); rep(g, 0.5); return 'Tudo correu bem. Rendeu 1 500 € e uma fatia de bolo para a equipa.'; } },
      { label: 'Recusar', detail: 'O sossego também é um serviço.', run: (g) => { allGuests(g, 2); return 'Noite tranquila. A organizadora foi para o hotel do outro lado da rua.'; } },
    ] },
  { id: 'gato', title: 'Um hóspede não registado', need: 'guest', text: (_g, c) => `A equipa de limpeza encontrou um gato no quarto ${c.room!.id}. ${c.res!.name} garante que é "uma almofada muito realista".`,
    choices: [
      { label: 'Cobrar taxa de animal', detail: 'Recebe 40 €. O hóspede resmunga.', run: (g, c) => { post(g, 'outros', 40); like(c.res, -4); return 'Pagou a taxa da almofada. A almofada bufou.'; } },
      { label: 'Fazer de conta que não viu', detail: 'Hóspede feliz, quarto um pouco mais gasto.', run: (_g, c) => { like(c.res, 10); c.room!.condition = Math.max(5, c.room!.condition - 8); return 'O hóspede ficou-lhe eternamente grato. As cortinas nem tanto.'; } },
      { label: 'Dar-lhe as boas-vindas do hotel', detail: 'Taça de água, mantinha e fotografia: 25 €.', cost: 25, run: (g, c) => { pay(g, 25); like(c.res, 14); rep(g, 0.8); return 'A fotografia do gato na receção é a mais vista de sempre na página do hotel.'; } },
    ] },
  { id: 'inspecao', title: 'Inspeção sanitária', w: 0.8, text: () => 'Dois inspetores entram pela porta de serviço, de luvas calçadas e sem vontade de tomar café.',
    choices: [
      { label: 'Abrir todas as portas', detail: 'O resultado depende do estado dos quartos.', run: (g) => { const avg = g.rooms.reduce((a, r) => a + r.condition, 0) / g.rooms.length; if (avg >= 65) { rep(g, 1.5); return 'Sem reparos. O certificado vai para a parede da receção.'; } post(g, 'fixos', -900); return 'Multa de 900 € pelo estado de conservação. Convém renovar alguns quartos.'; } },
      { label: 'Pedir para voltarem amanhã e limpar a fundo', detail: 'Horas extra: 260 €. Resultado garantido.', cost: 260, run: (g) => { post(g, 'pessoal', -260); mood(g, -4); return 'O hotel brilha. A equipa, nem por isso.'; } },
    ] },
  { id: 'ruido', title: 'Queixa de ruído', need: 'guest', w: 1.2, text: (_g, c) => `${at(c)}, liga para a receção: o vizinho do lado está a aprender acordeão. Sem grandes progressos.`,
    choices: [
      { label: 'Falar com o acordeonista', detail: 'Diplomacia: nem sempre funciona.', run: (g, c) => { if (rnd(g) < 0.6) { like(c.res, 7); return 'O concerto acabou. O hóspede agradece a intervenção.'; } like(c.res, -6); return 'O acordeonista percebeu "mais alto".'; } },
      { label: 'Oferecer tampões e uma garrafa', detail: '35 €, resolve quase sempre.', cost: 35, run: (g, c) => { pay(g, 35); like(c.res, 6); return 'Com a garrafa, até o acordeão melhorou.'; } },
      { label: 'Pedir paciência', detail: 'Sem custos.', run: (_g, c) => { like(c.res, -11); return 'A paciência não estava incluída na tarifa.'; } },
    ] },
  { id: 'festival', title: 'Festival na cidade', w: 0.9, when: (g) => monthOf(dayOf(g)) >= 4, text: () => 'A câmara anunciou um festival de música para esta semana. Os telefones já não param.',
    choices: [
      { label: 'Subir preços', detail: 'Preços 18 % acima, mais procura, algum desagrado.', run: (g) => { addMod(g, { key: 'festival', label: 'Festival, com preços altos', demand: 0.3, price: 0.18, satisfaction: -4 }, 6); return 'Os preços subiram 18 % durante seis dias.'; } },
      { label: 'Manter preços', detail: 'Casa mais cheia e boa imagem.', run: (g) => { addMod(g, { key: 'festival', label: 'Festival na cidade', demand: 0.4 }, 6); rep(g, 1); return 'A procura sobe 40 % durante seis dias.'; } },
    ] },
  { id: 'greve', title: 'Greve dos transportes', w: 0.8, text: () => 'Greve geral dos transportes. Vai haver cancelamentos, mas quem cá está também não consegue sair.',
    choices: [
      { label: 'Oferecer transporte próprio', detail: '300 € em carrinhas.', cost: 300, run: (g) => { pay(g, 300); allGuests(g, 5); rep(g, 1); return 'As carrinhas salvaram meia dúzia de reuniões e um divórcio.'; } },
      { label: 'Esperar que passe', detail: 'A procura cai durante quatro dias.', run: (g) => { addMod(g, { key: 'greve', label: 'Greve dos transportes', demand: -0.3 }, 4); return 'A procura cai 30 % durante quatro dias.'; } },
    ] },
  { id: 'calor', title: 'Onda de calor', when: (g) => [5, 6, 7, 8].includes(monthOf(dayOf(g))), text: () => 'Previsão de 41 graus. O ar condicionado do hotel já geme.',
    choices: [
      { label: 'Ar condicionado no máximo', detail: 'A energia custa mais 60 % durante cinco dias.', run: (g) => { addMod(g, { key: 'calor', label: 'Ar condicionado no máximo', energy: 0.6, satisfaction: 4 }, 5); return 'Os hóspedes descem para jantar de casaco. Estão encantados.'; } },
      { label: 'Limitar aos 25 graus', detail: 'Poupa energia. Os hóspedes notam.', run: (g) => { addMod(g, { key: 'calor', label: 'Quartos quentes', satisfaction: -7 }, 5); return 'Um hóspede perguntou se a sauna estava incluída.'; } },
    ] },
  { id: 'vip', title: 'Exigências de camarim', need: 'guest', text: (_g, c) => `${at(c)}, é afinal uma atriz de telenovela em viagem discreta. Pede água de uma nascente específica, lençóis pretos e "nenhum contacto visual antes das onze".`,
    choices: [
      { label: 'Cumprir tudo à risca', detail: '220 € e alguma correria.', cost: 220, run: (g, c) => { pay(g, 220); like(c.res, 20); rep(g, 1.8); mood(g, -2); return 'Mencionou o hotel numa entrevista. A equipa ainda olha para o chão.'; } },
      { label: 'Cumprir só a água', detail: '40 €.', cost: 40, run: (g, c) => { pay(g, 40); like(c.res, 2); return 'Achou a água "correta". Vindo dela, é um elogio.'; } },
      { label: 'Explicar que isto é um hotel', detail: 'Sem custos e com consequências.', run: (g, c) => { like(c.res, -16); mood(g, 6); return 'Saiu ofendida. A equipa aplaudiu na copa.'; } },
    ] },
  { id: 'fornecedor', title: 'O preço do pão', text: () => 'O fornecedor do pequeno-almoço aumentou os preços. Há uma alternativa mais barata, com croissants de textura "industrial".',
    choices: [
      { label: 'Manter a qualidade', detail: 'Paga 400 € para fixar o contrato.', cost: 400, run: (g) => { post(g, 'consumos', -400); rep(g, 0.6); return 'O pão continua a chegar quente às seis e meia.'; } },
      { label: 'Mudar para o barato', detail: 'Sem custos. Os hóspedes notam.', run: (g) => { addMod(g, { key: 'croissant', label: 'Croissants industriais', satisfaction: -4 }, 10); return 'Um hóspede tentou devolver o croissant à natureza. Não se decompôs.'; } },
    ] },
  { id: 'anel', title: 'Perdidos e achados', text: () => 'Apareceu um anel de diamantes no saco do aspirador. Ninguém o reclamou, por enquanto.',
    choices: [
      { label: 'Procurar o dono', detail: '60 € em telefonemas e portes.', cost: 60, run: (g) => { post(g, 'fixos', -60); rep(g, 2); return 'O dono chorou ao telefone e contou a história a toda a gente. A reputação subiu 2 pontos.'; } },
      { label: 'Guardar no cofre', detail: 'Espera que alguém ligue.', run: (g) => { if (rnd(g) < 0.5) { rep(g, 1); return 'Ligaram dois dias depois. Tudo acabou bem.'; } return 'Ninguém ligou. O cofre tem agora um anel, três dentaduras e um saxofone.'; } },
    ] },
  { id: 'elevador', title: 'O elevador parou', w: 1.1, when: (g) => g.rooms.some((r) => r.floor > 1), text: () => 'O elevador parou entre o 1.º e o 2.º piso. Lá dentro estão um casal, um contabilista e uma mala de rodas.',
    choices: [
      { label: 'Assistência urgente', detail: '480 €, a funcionar numa hora.', cost: 480, run: (g) => { post(g, 'manutencao', -480); return 'Saíram todos ilesos. O casal e o contabilista vão jantar juntos.'; } },
      { label: 'Assistência normal', detail: '180 €. Dois dias de escadas.', cost: 180, run: (g) => { post(g, 'manutencao', -180); allGuests(g, -6); return 'Os hóspedes do piso de cima descobriram músculos novos. E escreveram sobre isso.'; } },
    ] },
  { id: 'empresa', title: 'Contrato com uma empresa', when: (g) => dowOf(dayOf(g)) < 5, text: (g) => `Uma consultora quer alojar equipas no hotel durante um mês. Pede um acordo. ${has(g, 'wifi') ? 'Gostaram do Wi-Fi.' : 'Perguntaram três vezes pelo Wi-Fi.'}`,
    choices: [
      { label: 'Assinar', detail: 'Mais procura durante 25 dias. Pagam 1 200 € à cabeça.', run: (g) => { post(g, 'outros', 1200); addMod(g, { key: 'empresa', label: 'Contrato com consultora', demand: 0.12, price: -0.04 }, 25); return 'Contrato assinado. Trouxeram 40 crachás e nenhum sentido de humor.'; } },
      { label: 'Recusar', detail: 'Mantém os preços intactos.', run: () => 'Agradeceram com um documento de doze páginas.' },
    ] },
  { id: 'vindimas', title: 'Grupo de provadores de vinho', w: 0.8, text: () => 'Um clube de vinhos quer fazer uma prova no lobby esta noite. São vinte, e garantem que cospem.',
    choices: [
      { label: 'Receber o grupo', detail: 'Rende 700 €. Risco de nódoas.', run: (g) => { post(g, 'outros', 700); if (rnd(g) < 0.4) { post(g, 'manutencao', -240); return 'Não cuspiram. Rendeu 700 €, menos 240 € de alcatifa.'; } return 'Noite animada e 700 € em caixa. Um deles recitou Pessoa.'; } },
      { label: 'Sugerir outro sítio', detail: 'Sem risco.', run: () => 'O lobby continua com a cor original.' },
    ] },
  { id: 'heroi', title: 'Equipa em grande', need: 'staff', text: (_g, c) => `${c.staff!.name} encontrou o passaporte de um hóspede e correu até ao aeroporto para o entregar. Chegou a tempo.`,
    choices: [
      { label: 'Dar um prémio de 150 €', detail: 'Toda a equipa vai saber.', cost: 150, run: (g, c) => { post(g, 'pessoal', -150); c.staff!.morale = 100; mood(g, 4); rep(g, 1.5); return 'O hóspede contou a história a um jornal. Prémio bem gasto.'; } },
      { label: 'Agradecer em público', detail: 'Sem custos.', run: (g, c) => { c.staff!.morale = Math.min(100, c.staff!.morale + 12); rep(g, 1); return 'Houve palmas na copa e um bolo de iogurte.'; } },
    ] },
  { id: 'gripe', title: 'Gripe na equipa', w: 0.9, text: () => 'Metade da equipa acordou com febre. A outra metade acordou com desconfiança.',
    choices: [
      { label: 'Chamar trabalho temporário', detail: '420 € por hoje.', cost: 420, run: (g) => { post(g, 'pessoal', -420); return 'Os substitutos aprenderam o caminho para a lavandaria à terceira.'; } },
      { label: 'Aguentar com quem há', detail: 'Moral mais baixo e quartos mais lentos.', run: (g) => { mood(g, -12); return 'Aguentaram. Houve chá de limão para todos.'; } },
    ] },
  { id: 'fantasma', title: 'O fantasma do segundo piso', w: 0.7, when: (g) => g.rooms.some((r) => r.floor > 1), text: () => 'Corre o boato de que o 2.º piso é assombrado por um antigo hóspede que nunca fez o check-out.',
    choices: [
      { label: 'Aproveitar a história', detail: 'Visitas noturnas guiadas: 200 € a montar.', cost: 200, run: (g) => { post(g, 'marketing', -200); addMod(g, { key: 'fantasma', label: 'Visitas ao piso assombrado', demand: 0.15 }, 12); return 'As visitas esgotam. A procura sobe 15 % durante doze dias.'; } },
      { label: 'Desmentir', detail: 'Sem custos.', run: () => 'O desmentido foi lido por catorze pessoas e, dizem, por uma alma.' },
    ] },
  { id: 'arquiteto', title: 'Oferta de um arquiteto', w: 0.8, when: (g) => g.rooms.some((r) => r.level < 3 && r.resId === null && !oooOn(r, dayOf(g))), text: () => 'Um arquiteto em início de carreira oferece-se para melhorar um quarto pelo preço dos materiais. Usa muito a palavra "narrativa".',
    choices: [
      { label: 'Aceitar', detail: '600 €. Um quarto livre sobe um nível de conforto.', cost: 600, run: (g) => { const r = pick(g, g.rooms.filter((x) => x.level < 3 && x.resId === null && !oooOn(x, dayOf(g)))); post(g, 'investimento', -600); r.level++; r.condition = 100; return `O quarto ${r.id} ficou com narrativa e um candeeiro muito bom.`; } },
      { label: 'Recusar', detail: 'Sem custos.', run: () => 'Partiu para reinterpretar uma paragem de autocarro.' },
    ] },
  { id: 'reclusa', title: 'Prolongar a estadia', need: 'guest', w: 0.9, when: () => true, text: (_g, c) => `${at(c)}, gosta tanto do hotel que pergunta se há desconto na próxima visita.`,
    choices: [
      { label: 'Oferecer cartão de cliente habitual', detail: '20 €. Mais reservas diretas nos próximos dias.', cost: 20, run: (g, c) => { post(g, 'marketing', -20); like(c.res, 10); addMod(g, { key: 'fiel', label: 'Clientes habituais', demand: 0.06 }, 14); return 'Já recomendou o hotel ao grupo de caminhada inteiro.'; } },
      { label: 'Agradecer e sorrir', detail: 'Sem custos.', run: (_g, c) => { like(c.res, 3); return 'Um sorriso também é política comercial.'; } },
    ] },
  { id: 'energia', title: 'Falha de eletricidade', w: 0.9, text: () => 'O bairro ficou às escuras à hora de jantar. O hotel tem quarenta velas e um gerador com opinião própria.',
    choices: [
      { label: 'Ligar o gerador', detail: '150 € de gasóleo.', cost: 150, run: (g) => { post(g, 'energia', -150); allGuests(g, 3); return 'O hotel é o único ponto de luz da rua. Entraram três curiosos e um reservou.'; } },
      { label: 'Jantar à luz das velas', detail: 'Pode ser romântico. Ou não.', run: (g) => { if (rnd(g) < 0.55) { allGuests(g, 6); return 'Foi a melhor noite do mês. Pediram para repetir.'; } allGuests(g, -7); return 'Dois tornozelos torcidos e um guardanapo em chamas.'; } },
    ] },
];
const BY_ID = Object.fromEntries(EVENTS.map((e) => [e.id, e]));

export function maybeEvent(g: Game) {
  const day = dayOf(g);
  if (g.event || day < 1 || day === g.lastEventDay) return;
  const gap = day - g.lastEventDay;
  if (rnd(g) > (gap === 1 ? 0.04 : gap === 2 ? 0.11 : 0.25)) return;
  const guests = g.rooms.filter((r) => r.resId !== null && !r.issue);
  const pool = EVENTS.filter((e) => !g.recentEvents.includes(e.id) && (!e.when || e.when(g)) && (e.need !== 'guest' || guests.length) && (e.need !== 'staff' || team(g, 'limpeza').length));
  let x = rnd(g) * pool.reduce((a, e) => a + (e.w ?? 1), 0);
  const ev = pool.find((e) => (x -= e.w ?? 1) <= 0) ?? pool[0];
  if (ev) raise(g, ev.id);
}
export function raise(g: Game, id: string) {
  const ev = BY_ID[id];
  const c: Ctx = {};
  if (ev.need === 'guest') { c.room = pick(g, g.rooms.filter((r) => r.resId !== null && !r.issue)); c.res = resOf(g, c.room.resId); }
  if (ev.need === 'staff') c.staff = pick(g, g.staff);
  g.event = {
    id, title: ev.title, text: ev.text(g, c), ctx: { roomId: c.room?.id, resId: c.res?.id, staffId: c.staff?.id },
    choices: ev.choices.map((o) => ({ label: o.label, detail: o.detail, disabled: !!o.cost && g.cash < o.cost })),
  };
  // Nunca deixar o jogador sem saída: a opção mais barata pode pôr a conta a descoberto.
  if (g.event.choices.every((o) => o.disabled)) {
    const costs = ev.choices.map((o) => o.cost ?? 0);
    g.event.choices[costs.indexOf(Math.min(...costs))].disabled = false;
  }
  g.lastEventDay = dayOf(g);
  g.recentEvents = [...g.recentEvents, id].slice(-12);
}
export function resolveEvent(g: Game, i: number): string {
  const e = g.event!;
  const choice = BY_ID[e.id].choices[i];
  const c: Ctx = { room: roomOf(g, e.ctx.roomId ?? null), res: resOf(g, e.ctx.resId ?? null), staff: g.staff.find((s) => s.id === e.ctx.staffId) };
  const text = choice.run(g, c);
  g.event = null;
  log(g, 'info', `${e.title}: ${text}`);
  return text;
}
