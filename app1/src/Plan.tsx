import { useState } from 'react';
import { BedDouble } from 'lucide-react';
import type { FacilityId, GameView, RoomStatus } from '../../shared/types.ts';
import { CHANNEL, PREF, ROOM_TYPE, SEGMENT, STATUS, eur, plural } from '../../shared/labels.ts';
import { Meter, STATUS_ICON, StatusTag } from './ui.tsx';

type VRoom = GameView['rooms'][number];
type Run = (t: string, p?: object) => Promise<unknown>;

export function Plan({ g, room, setRoom, run }: { g: GameView; room: number | null; setRoom: (id: number | null) => void; run: Run }) {
  const floors = [...new Set(g.rooms.map((r) => r.floor))].sort((a, b) => a - b);
  const [chosen, setFloor] = useState(room ? Math.floor(room / 100) : 1);
  const floor = Math.min(chosen, floors.length); // o edifício pode ter encolhido
  const rooms = g.rooms.filter((r) => r.floor === floor);
  const sel = rooms.find((r) => r.id === room);
  const n = (s: RoomStatus) => rooms.filter((r) => r.status === s).length;
  return (
    <>
      <div className="floors" role="group" aria-label="Escolher piso">
        {[0, ...floors].map((f) => {
          const rs = g.rooms.filter((r) => r.floor === f);
          return <button key={f} aria-pressed={floor === f} onClick={() => { setFloor(f); setRoom(null); }}>
            <strong>{f ? `${f}.º piso` : 'Rés do chão'}</strong><span>{f ? `${rs.filter((r) => r.status === 'ocupado').length} de ${rs.length} ocupados` : 'Áreas comuns'}</span></button>;
        })}
      </div>
      {floor === 0 ? <Ground g={g} /> : (
        <div className="planwrap">
          <div className="plan">
            <FloorSvg rooms={rooms} g={g} sel={room} onSel={setRoom} />
            <ul className="legend across">{(['ocupado', 'livre', 'sujo', 'limpeza', 'fora'] as RoomStatus[]).map((s) => { const I = STATUS_ICON[s]; return <li key={s}><i className={`st-${s}`}><I aria-hidden /></i>{STATUS[s]}<b>{n(s)}</b></li>; })}</ul>
          </div>
          <aside className="panel" aria-live="off">{sel ? <Detail r={sel} g={g} run={run} /> : <div className="empty"><BedDouble aria-hidden /><p>Escolha um quarto na planta para ver quem lá está e o que precisa.</p></div>}</aside>
        </div>
      )}
    </>
  );
}

const W = 270, H = 250, COR = 84, CORE = 120;

function FloorSvg({ rooms, g, sel, onSel }: { rooms: VRoom[]; g: GameView; sel: number | null; onSel: (id: number) => void }) {
  const half = g.perFloor / 2, lift = Math.ceil(half / 2), L = lift * W, total = W * half + CORE;
  const roomX = (p: number) => { const c = p % half; return c * W + (c >= lift ? CORE : 0); };
  return (
    <svg viewBox={`-8 -40 ${total + 16} ${H * 2 + COR + 80}`} role="group" aria-label={`Planta do ${rooms[0].floor}.º piso`}>
      <defs>
        <pattern id="risca" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="18" fill="var(--hatch)" /></pattern>
        <pattern id="xadrez" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 11H22M11 0V22" stroke="var(--hatch)" strokeWidth="5" /></pattern>
      </defs>
      <text className="cap" x={total / 2} y={-14}>Frente, com vista</text>
      <text className="cap" x={total / 2} y={H * 2 + COR + 30}>Traseiras</text>
      <rect className="floorbase" x={0} y={0} width={total} height={H * 2 + COR} />
      <text className="cap" x={L / 2} y={H + COR / 2 + 9}>Corredor</text><text className="cap" x={(L + CORE + total) / 2} y={H + COR / 2 + 9}>Corredor</text>
      <g className="core">
        <rect x={L + 10} y={H - 74} width={CORE - 20} height={74} /><path d={`M${L + 10},${H - 74}l${CORE - 20},74m0,-74l-${CORE - 20},74`} /><text className="cap" x={L + CORE / 2} y={H - 90}>Elevador</text>
        <rect x={L + 10} y={H + COR} width={CORE - 20} height={90} />{[1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${L + 10},${H + COR + i * 15}h${CORE - 20}`} />)}<text className="cap" x={L + CORE / 2} y={H + COR + 120}>Escadas</text>
      </g>
      {rooms.map((r) => {
        const x = roomX(r.pos), top = r.pos < half, y = top ? 0 : H + COR;
        const res = g.guests.find((q) => q.id === r.resId);
        const I = STATUS_ICON[r.status];
        const line = res ? res.name.split(' ').slice(-1)[0] : r.oooUntil ? plural(r.freeDays, 'dia', 'dias') : r.issue ? 'Avaria' : '';
        const doorX = x + W - 62, doorY = top ? H : y;
        return (
          <g key={r.id} className={`room s-${r.status}${sel === r.id ? ' sel' : ''}`} role="button" tabIndex={0} aria-pressed={sel === r.id}
            aria-label={`Quarto ${r.id}, ${ROOM_TYPE[r.type]}, ${STATUS[r.status]}${res ? `, ${res.name}` : ''}${r.issue ? `, avaria: ${r.issue.text}` : ''}`}
            onClick={() => onSel(r.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSel(r.id); } }}>
            <rect className="fill" x={x + 4} y={y + 4} width={W - 8} height={H - 8} />
            {r.status === 'sujo' && <rect x={x + 4} y={y + 4} width={W - 8} height={H - 8} fill="url(#risca)" />}
            {r.status === 'fora' && <rect x={x + 4} y={y + 4} width={W - 8} height={H - 8} fill="url(#xadrez)" />}
            <Furniture type={r.type} x={x} y={y} top={top} />
            <path className="door" d={`M${doorX},${doorY}v${top ? -44 : 44}a44,44 0 0 ${top ? 1 : 0} 44,${top ? 44 : -44}`} />
            <rect className="wall" x={x + 4} y={y + 4} width={W - 8} height={H - 8} />
            <text className="no" x={x + 20} y={y + (top ? 160 : 62)}>{r.id}</text>
            <text className="stt" x={x + 20} y={y + (top ? 195 : 97)}>{STATUS[r.status]}</text>
            <text className="who" x={x + 20} y={y + (top ? 229 : 130)}>{line}</text>
            <I x={x + (r.id > 999 ? 150 : 128)} y={y + (top ? 119 : 21)} width={46} height={46} strokeWidth={2.2} aria-hidden />
            {r.issue && r.resId !== null && <STATUS_ICON.fora x={x + 128} y={y + (top ? 170 : 72)} width={36} height={36} aria-hidden />}
          </g>
        );
      })}
    </svg>
  );
}

/** Mobiliário desenhado do lado da janela, para deixar o centro livre para o texto. */
function Furniture({ type, x, y, top }: { type: VRoom['type']; x: number; y: number; top: boolean }) {
  const T = (yy: number, h: number) => (top ? y + yy : y + H - yy - h);
  const bed = (bx: number, w: number) => <g key={bx}><rect x={x + bx} y={T(20, 84)} width={w} height={84} rx={5} /><rect x={x + bx + 6} y={T(26, 18)} width={w - 12} height={18} rx={5} /></g>;
  return (
    <g className="furn">
      {type === 'familiar' ? [bed(20, 68), bed(98, 44)] : type === 'suite' ? bed(20, 92) : bed(20, type === 'superior' ? 78 : 66)}
      {type === 'suite' && <><rect x={x + 124} y={T(24, 26)} width={46} height={26} rx={6} /><circle cx={x + 147} cy={T(74, 0)} r={13} /></>}
      {type === 'superior' && <rect x={x + 116} y={T(24, 28)} width={44} height={28} rx={6} />}
      <path d={`M${x + 184},${T(4, 0)}V${T(96, 0)}H${x + W - 4}`} /><circle cx={x + 214} cy={T(34, 0)} r={13} /><rect x={x + 238} y={T(14, 40)} width={18} height={40} rx={7} />
    </g>
  );
}

function Detail({ r, g, run }: { r: VRoom; g: GameView; run: Run }) {
  const res = g.guests.find((q) => q.id === r.resId);
  return (
    <div className="detail">
      <h2>Quarto {r.id}</h2><StatusTag s={r.status} />
      {r.issue && <p className="alert">{r.issue.text}</p>}
      {r.oooUntil !== null && <p>{r.oooReason}. Pronto daqui a {plural(r.freeDays, 'dia', 'dias')}.</p>}
      {res && <>
        <h3>{res.name}{res.vip && ' (VIP)'}</h3>
        <p>{res.country}. {SEGMENT[res.segment]}, {plural(res.party, 'pessoa', 'pessoas')}.<br />Sai {res.arrive + res.nights <= g.day ? 'hoje' : `daqui a ${plural(res.arrive + res.nights - g.day, 'noite', 'noites')}`}. Paga {eur(res.rate)} por noite ({CHANNEL[res.channel].toLowerCase()}).</p>
        <p>Satisfação: {res.satisfaction >= 78 ? 'encantado com a estadia' : res.satisfaction >= 62 ? 'contente' : res.satisfaction >= 45 ? 'indiferente' : 'descontente'}</p><Meter v={res.satisfaction} label="Satisfação" />
      </>}
      <dl className="sheet">
        <div><dt>Categoria</dt><dd>{ROOM_TYPE[r.type]}</dd></div>
        <div><dt>Conforto</dt><dd>{r.level} em 5</dd></div>
        <div><dt>Conservação</dt><dd>{Math.round(r.condition)} %</dd></div>
        <div><dt>Situação</dt><dd>{r.side === 'frente' ? 'Com vista' : 'Traseiras'}{r.quiet ? ', sossegado' : ', junto ao elevador'}</dd></div>
        <div><dt>Preço hoje</dt><dd>{eur(g.quotes[r.type])}</dd></div>
      </dl>
      <div className="stack">
        {res && !res.causes.mimo && <button className="btn" onClick={() => run('gift', { resId: res.id })}>Enviar uma atenção (25 €)</button>}
        {r.issue && <button className="btn" onClick={() => run('urgentFix', { roomId: r.id })}>Técnico urgente (140 €)</button>}
        {(r.status === 'sujo' || r.status === 'limpeza') && <button className="btn" onClick={() => run('urgentClean', { roomId: r.id })}>Limpeza imediata (30 €)</button>}
        {(r.status === 'sujo' || r.issue) && <button className="btn quiet" aria-pressed={r.priority} onClick={() => run('priority', { roomId: r.id })}>{r.priority ? 'Retirar prioridade' : 'Dar prioridade'}</button>}
        {r.resId === null && r.oooUntil === null && <button className="btn quiet" onClick={() => run('refresh', { roomId: r.id })}>Pintura e arranjos (350 €, 1 dia)</button>}
        <a className="btn quiet" href="/gestao/#quartos">Remodelar na Gestão</a>
      </div>
    </div>
  );
}

const AREAS: { id: FacilityId | null; name: string; x: number; y: number; w: number; h: number }[] = [
  { id: null, name: 'Receção e lobby', x: 400, y: 330, w: 400, h: 250 },
  { id: null, name: 'Pequenos-almoços', x: 0, y: 330, w: 390, h: 250 },
  { id: 'bar', name: 'Bar', x: 810, y: 330, w: 390, h: 250 },
  { id: 'restaurante', name: 'Restaurante', x: 0, y: 170, w: 390, h: 150 },
  { id: 'conferencias', name: 'Conferências', x: 400, y: 170, w: 400, h: 150 },
  { id: 'ginasio', name: 'Ginásio', x: 810, y: 170, w: 190, h: 150 },
  { id: 'spa', name: 'Spa', x: 1010, y: 170, w: 190, h: 150 },
  { id: 'piscina', name: 'Piscina', x: 0, y: 0, w: 590, h: 150 },
  { id: 'estacionamento', name: 'Estacionamento', x: 610, y: 0, w: 590, h: 150 },
];
function Ground({ g }: { g: GameView }) {
  const extra = (['wifi', 'solar'] as const).map((id) => { const f = g.facilities[id], c = g.catalogue.find((x) => x.id === id)!; return `${c.name}: ${f.built ? 'instalado' : f.readyDay !== null ? 'em instalação' : 'por instalar'}`; });
  return (
    <div className="plan">
      <svg viewBox="-8 -8 1216 640" role="img" aria-label="Planta do rés do chão">
        {AREAS.map((a) => {
          const f = a.id && g.facilities[a.id], c = a.id && g.catalogue.find((x) => x.id === a.id);
          const on = !a.id || (f && f.built), soon = f && f.readyDay !== null;
          return <g key={a.name} className={`area ${on ? 'on' : soon ? 'soon' : 'off'}`}>
            <rect x={a.x} y={a.y} width={a.w} height={a.h} rx={a.id === 'piscina' ? 40 : 2} />
            <text className="aname" x={a.x + a.w / 2} y={a.y + a.h / 2 - 2}>{a.name}</text>
            <text className="who" x={a.x + a.w / 2} y={a.y + a.h / 2 + 30}>{on ? (a.id ? 'A funcionar' : a.name.startsWith('Rece') ? `${g.waiting.length} à espera` : 'Aberto das 7h às 10h') : soon ? `Abre em ${plural((f as { readyDay: number }).readyDay - g.day, 'dia', 'dias')}` : c && eur(c.cost)}</text>
          </g>;
        })}
        <path className="wall" d="M0,160H1200V590H0Z" /><text className="cap" x={600} y={620}>Entrada</text><path className="gap" d="M550,590H650" />
      </svg>
      <p>{extra.join('. ')}. <a href="/gestao/#instalacoes">Construir novas instalações</a></p>
    </div>
  );
}
