import { AlertTriangle, CheckCircle2, Circle, Info, Star, ThumbsUp } from 'lucide-react';
import type { GameView } from '../../shared/types.ts';
import { eur, num, plural } from '../../shared/labels.ts';
import { dayMonth } from '../../shared/Charts.tsx';

const ICON = { info: Info, bom: ThumbsUp, mau: AlertTriangle, marco: Star };
export function Diary({ g }: { g: GameView }) {
  const avg = g.reviews.length ? g.reviews.reduce((a, r) => a + r.score, 0) / g.reviews.length : 0;
  return (
    <section className="two">
      <div className="panel"><h2>Livro de ocorrências</h2>
        <ul className="log">{g.log.map((l) => { const I = ICON[l.kind]; const t = l.minute % 1440; return <li key={l.id} className={l.kind}><I aria-hidden /><span>{l.text}<small>{dayMonth(Math.floor(l.minute / 1440))}, {String(Math.floor(t / 60)).padStart(2, '0')}:{String(t % 60).padStart(2, '0')}</small></span></li>; })}</ul>
      </div>
      <div className="panel"><h2>O que dizem os hóspedes</h2>
        {!g.reviews.length ? <p>As primeiras avaliações chegam quando os hóspedes fizerem o check-out.</p> : <p>Média das últimas {plural(g.reviews.length, 'avaliação', 'avaliações')}: <strong>{num(avg, 1)}</strong> em 10.</p>}
        <ul className="reviews">{g.reviews.map((r) => <li key={r.id}><b>{num(r.score, 1)}</b><span>{r.text}<small>{r.name}, {r.country}. Quarto {r.room}, {dayMonth(r.day)}</small></span></li>)}</ul>
      </div>
    </section>
  );
}

export function Goals({ g }: { g: GameView }) {
  const Mark = ({ done }: { done: boolean }) => done ? <CheckCircle2 className="pos" aria-label="Cumprido" /> : <Circle aria-label="Por cumprir" />;
  return (
    <>
      <section className="panel"><h2>{g.starNext ? `A caminho das ${g.starNext.stars} estrelas` : 'Cinco estrelas conquistadas'}</h2>
        {g.starNext ? <><p>A inspeção acontece sozinha à meia-noite, assim que cumprir tudo.</p><ul className="checks">{g.starNext.reqs.map((r) => <li key={r.label}><Mark done={r.done} />{r.label}</li>)}</ul></> : <p>Não há mais nada acima disto. Exceto mantê-las.</p>}
      </section>
      <section className="panel"><h2>Objetivos</h2><p>{g.goals.filter((o) => o.done).length} de {g.goals.length} cumpridos.</p>
        <ul className="goals">{[...g.goals].sort((a, b) => Number(a.done) - Number(b.done)).map((o) => <li key={o.id} className={o.done ? 'done' : ''}><Mark done={o.done} /><span><strong>{o.title}</strong>{o.text}</span><b>{o.done ? 'Cumprido' : eur(o.reward)}</b></li>)}</ul>
      </section>
      {g.modifiers.length > 0 && <section className="panel"><h2>A influenciar o hotel agora</h2><ul className="checks">{g.modifiers.map((m) => <li key={m.key}>{m.label}: mais {plural(m.until - g.day, 'dia', 'dias')}</li>)}</ul></section>}
    </>
  );
}
