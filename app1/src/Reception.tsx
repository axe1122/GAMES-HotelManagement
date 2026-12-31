import { useState } from 'react';
import type { GameView, Reservation } from '../../shared/types.ts';
import { CAPACITY, PREF, ROOM_TYPE, SEGMENT, TYPE_RANK, plural } from '../../shared/labels.ts';
import { shortDay } from '../../shared/Charts.tsx';

type VRoom = GameView['rooms'][number];
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const fits = (p: Reservation['pref'], r: VRoom) =>
  p === 'andar_alto' ? r.floor >= 3 : p === 'andar_baixo' ? r.floor === 1 : p === 'sossego' ? r.quiet : p === 'frente' ? r.side === 'frente' : false;

export function Reception({ g, run, openRoom }: { g: GameView; run: (t: string, p?: object) => Promise<unknown>; openRoom: (id: number) => void }) {
  const [picked, pick] = useState<number | null>(null);
  const guest = g.waiting.find((r) => r.id === picked) ?? g.waiting[0];
  const rooms = guest ? g.rooms.filter((r) => r.status === 'livre' && !r.issue && CAPACITY[r.type] >= guest.party)
    .map((r) => ({ r, diff: TYPE_RANK[r.type] - TYPE_RANK[guest.type], liked: fits(guest.pref, r) }))
    .sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff) || b.diff - a.diff || Number(b.liked) - Number(a.liked)) : [];
  return (
    <>
      <section className="desk">
        <div className="queue">
          <h2>À espera de quarto</h2>
          {!g.waiting.length && <p>Ninguém ao balcão. {g.arrivals.length ? `A próxima chegada é às ${hhmm(g.arrivals[0].arriveMin)}.` : 'Hoje já não se espera mais ninguém.'}</p>}
          {g.waiting.map((r) => (
            <button key={r.id} aria-pressed={guest?.id === r.id} onClick={() => pick(r.id)}>
              <strong>{r.name}{r.vip && ' (VIP)'}</strong>
              <span>{ROOM_TYPE[r.type]}, {plural(r.party, 'pessoa', 'pessoas')}, {plural(r.nights, 'noite', 'noites')}</span>
              <span className={r.waited > 40 ? 'bad' : ''}>{r.waited > 40 ? `Impaciente: espera há ${r.waited} minutos` : `Chegou há ${Math.max(10, r.waited)} minutos`}</span>
            </button>
          ))}
        </div>
        {guest && <div className="panel pickroom">
          <h2>Que quarto para {guest.name}?</h2>
          <p className="story">{guest.pref ? `“Se possível, gostava de ${PREF[guest.pref]}.”` : 'Não fez nenhum pedido especial.'} Reservou {ROOM_TYPE[guest.type]}. {SEGMENT[guest.segment]}, {guest.country}.</p>
          {rooms.length === 0 && <p className="alert">Não há quartos prontos que sirvam. Peça uma limpeza imediata a um quarto por limpar, na planta.</p>}
          <div className="keys">{rooms.slice(0, 12).map(({ r, diff, liked }) => (
            <button key={r.id} className={liked ? 'liked' : ''} onClick={() => run('checkin', { resId: guest.id, roomId: r.id })}>
              <strong>{r.id}</strong><span>{ROOM_TYPE[r.type]}, conforto {r.level}</span>
              <b>{[liked && 'Como pediu', diff > 0 && 'Melhor do que reservou', diff < 0 && 'Pior do que reservou'].filter(Boolean).join('. ') || 'Categoria certa'}</b>
            </button>))}</div>
        </div>}
      </section>
      <label className="check"><input type="checkbox" checked={g.policy.autoReception} onChange={(e) => run('policy', { autoReception: e.target.checked })} />A equipa atribui quartos sozinha ao fim de meia hora</label>
      <p className="hint">Acertar no pedido de um hóspede deixa-o mais satisfeito e rende uma gorjeta. A equipa nem sempre se lembra de perguntar.</p>
      <section className="two">
        <List title="Chegadas de hoje" empty="Sem mais chegadas hoje." rows={g.arrivals.map((r) => [hhmm(r.arriveMin), r.name, `${ROOM_TYPE[r.type]}, ${plural(r.nights, 'noite', 'noites')}`])} />
        <List title="Próximas reservas" empty="Sem reservas futuras." rows={g.upcoming.slice(0, 14).map((r) => [shortDay(r.arrive), r.name, `${ROOM_TYPE[r.type]}, ${plural(r.nights, 'noite', 'noites')}`])} />
      </section>
      <section className="panel"><h2>Hóspedes na casa</h2><div className="tbl"><table className="table"><thead><tr><th>Quarto</th><th>Hóspede</th><th>País</th><th>Sai</th></tr></thead>
        <tbody>{g.guests.map((r) => <tr key={r.id}><td><button className="link" onClick={() => openRoom(r.roomId!)}>{r.roomId}</button></td><td>{r.name}</td><td>{r.country}</td><td>{r.arrive + r.nights <= g.day ? `hoje, ${hhmm(r.leaveMin)}` : shortDay(r.arrive + r.nights)}</td></tr>)}</tbody></table></div></section>
    </>
  );
}
const List = ({ title, rows, empty }: { title: string; rows: string[][]; empty: string }) => (
  <div className="panel"><h2>{title}</h2>{rows.length ? <ul className="lines">{rows.map((r, i) => <li key={i}><b>{r[0]}</b><span>{r[1]}<small>{r[2]}</small></span></li>)}</ul> : <p>{empty}</p>}</div>
);
