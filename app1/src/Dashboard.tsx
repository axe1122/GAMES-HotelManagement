import type { CSSProperties } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2 } from 'lucide-react';
import type { GameView, RoomStatus } from '../../shared/types.ts';
import { ROLE, STATUS, eur, num, pct, plural, signed } from '../../shared/labels.ts';
import { Chart, shortDay } from '../../shared/Charts.tsx';
import { STATUS_ICON } from './ui.tsx';
import type { Tab } from './App.tsx';

export function Dashboard({ g, openRoom, go }: { g: GameView; openRoom: (id: number) => void; go: (t: Tab) => void }) {
  const y = g.history[g.history.length - 1];
  const past = g.history.slice(-10);
  const next = g.forecast.slice(0, 10);
  return (
    <>
      <Todo g={g} go={go} openRoom={openRoom} />
      <section className="house">
        <Building g={g} openRoom={openRoom} />
        <div className="count">
          <p className="hero">{pct(g.totals.occ)}<span>de ocupação neste momento</span></p>
          <ul className="legend">
            {([['ocupado', g.totals.occupied], ['livre', g.totals.free], ['sujo', g.rooms.filter((r) => r.status === 'sujo').length], ['limpeza', g.rooms.filter((r) => r.status === 'limpeza').length], ['fora', g.totals.ooo]] as [RoomStatus, number][]).map(([s, n]) => {
              const I = STATUS_ICON[s];
              return <li key={s}><i className={`st-${s}`}><I aria-hidden /></i>{STATUS[s]}<b>{n}</b></li>;
            })}
          </ul>
          <p>{plural(g.totals.guests, 'hóspede', 'hóspedes')} na casa. Hoje: {plural(g.arrivals.length + g.waiting.length, 'chegada', 'chegadas')} e {plural(g.departuresToday, 'saída', 'saídas')} por fazer.</p>
        </div>
      </section>
      <section className="kpis" aria-label="Indicadores">
        <div><h3>Preço médio</h3><strong>{eur(g.live.adr)}</strong><p>Por quarto ocupado (ADR)</p></div>
        <div><h3>Receita por quarto</h3><strong>{eur(g.live.revpar)}</strong><p>Contando os vazios (RevPAR)</p></div>
        <div><h3>Resultado de ontem</h3><strong className={y && y.gop < 0 ? 'neg' : ''}>{y ? signed(y.gop) : '—'}</strong><p>{y ? `${eur(y.revenue)} de receita` : 'Aparece amanhã'}</p></div>
        <div><h3>Reputação</h3><strong>{num(g.reputation)}<small> em 100</small></strong><p>{g.reviews.length ? `Última nota: ${num(g.reviews[0].score, 1)} em 10` : 'Ainda sem avaliações'}</p></div>
      </section>
      <section className="two">
        <div className="panel"><Chart title="Ocupação por noite" kind="colunas" format={pct} max={1} futureFrom={past.length}
          labels={[...past.map((d) => shortDay(d.day)), ...next.map((d) => shortDay(d.day))]}
          series={[{ name: 'Ocupação', color: 'var(--chart-1)', values: [...past.map((d) => d.occ), ...next.map((d) => Math.min(1, d.occ))] }]} /></div>
        <div className="panel">{g.history.length > 1
          ? <Chart title="Resultado diário" kind="colunas" format={eur} labels={g.history.slice(-14).map((d) => shortDay(d.day))} series={[{ name: 'Resultado', color: 'var(--chart-1)', values: g.history.slice(-14).map((d) => d.gop) }]} />
          : <><strong>Resultado diário</strong><p>O gráfico começa depois da segunda noite.</p></>}</div>
      </section>
    </>
  );
}

function Todo({ g, go, openRoom }: { g: GameView; go: (t: Tab) => void; openRoom: (id: number) => void }) {
  const items: { text: string; label: string; on: (() => void) | string }[] = [];
  if (g.cash < 0) items.push({ text: `Conta a descoberto há ${plural(g.negativeDays, 'dia', 'dias')}. O banco intervém ao quinto.`, label: 'Ver banco', on: '/gestao/#financas' });
  if (g.waiting.length) items.push({ text: `${plural(g.waiting.length, 'hóspede espera', 'hóspedes esperam')} por quarto na receção.`, label: 'Atender', on: () => go('rececao') });
  const broken = g.rooms.filter((r) => r.issue);
  if (broken.length) items.push({ text: `${broken[0].issue!.text} no quarto ${broken[0].id}${broken.length > 1 ? `, e mais ${plural(broken.length - 1, 'avaria', 'avarias')}` : ''}.`, label: 'Ver quarto', on: () => openRoom(broken[0].id) });
  const short = (Object.keys(g.staffNeed) as (keyof typeof ROLE)[]).filter((r) => g.staffNeed[r].have < g.staffNeed[r].need * 0.75);
  if (short.length) items.push({ text: `Falta gente em: ${short.map((r) => ROLE[r]).join(', ')}.`, label: 'Contratar', on: '/gestao/#equipa' });
  const worn = g.rooms.filter((r) => r.condition < 50);
  if (worn.length > 2) items.push({ text: `${worn.length} quartos estão gastos e a precisar de arranjos.`, label: 'Ver quartos', on: '/gestao/#quartos' });
  return (
    <section className="todo" aria-label="A precisar de atenção">
      {items.length === 0 && <p className="calm"><CheckCircle2 aria-hidden />Tudo em ordem. Bom momento para investir ou tomar um café.</p>}
      {items.slice(0, 3).map((i) => <p key={i.label}><AlertTriangle aria-hidden /><span>{i.text}</span>
        {typeof i.on === 'string' ? <a href={i.on}>{i.label}<ArrowRight aria-hidden /></a> : <button onClick={i.on}>{i.label}<ArrowRight aria-hidden /></button>}</p>)}
    </section>
  );
}

function Building({ g, openRoom }: { g: GameView; openRoom: (id: number) => void }) {
  const floors = [...new Set(g.rooms.map((r) => r.floor))].sort((a, b) => b - a);
  return (
    <div className="building" style={{ '--n': g.perFloor } as CSSProperties} role="group" aria-label="Edifício, piso a piso">
      {g.floorBuild && <div className="fl site"><span>{g.floorBuild.floor}.º</span><p>Em construção. Abre daqui a {plural(g.floorBuild.readyDay - g.day, 'dia', 'dias')}.</p></div>}
      {floors.map((f) => <div className="fl" key={f}><span>{f}.º</span>
        {g.rooms.filter((r) => r.floor === f).map((r) => { const I = STATUS_ICON[r.status]; return (
          <button key={r.id} className={`win st-${r.status}`} aria-label={`Quarto ${r.id}, ${STATUS[r.status]}`} title={`Quarto ${r.id}: ${STATUS[r.status]}`} onClick={() => openRoom(r.id)}>
            <b>{r.id}</b><I aria-hidden />
          </button>); })}
      </div>)}
      <div className="fl ground"><span>R/C</span><p>Receção{g.facilities.bar.built && ' · Bar'}{g.facilities.restaurante.built && ' · Restaurante'}{g.facilities.ginasio.built && ' · Ginásio'}{g.facilities.spa.built && ' · Spa'}</p></div>
    </div>
  );
}
