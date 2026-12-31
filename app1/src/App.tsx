import { useEffect, useRef, useState } from 'react';
import { Settings2, BookOpen, Briefcase, ConciergeBell, Eye, FastForward, LayoutDashboard, LogOut, Map as MapIcon, Moon, Pause, Play, SkipForward, Sun, Trophy } from 'lucide-react';
import type { GameView, Prefs, UpdateState } from '../../shared/types.ts';
import { eur, num, pct, signed } from '../../shared/labels.ts';
import { act, api, setPrefs, useClockKeys, useSnapshot } from '../../shared/client.ts';
import { Dialog, Listen, Stars, bell } from './ui.tsx';
import { InstallButton, UpdatePanel } from './Updates.tsx';
import { Start } from './Start.tsx';
import { Dashboard } from './Dashboard.tsx';
import { Plan } from './Plan.tsx';
import { Reception } from './Reception.tsx';
import { Diary, Goals } from './Pages.tsx';

const NAV = [
  ['painel', 'Painel', LayoutDashboard], ['planta', 'Planta', MapIcon], ['rececao', 'Receção', ConciergeBell],
  ['diario', 'Diário', BookOpen], ['objetivos', 'Objetivos', Trophy],
] as const;
export type Tab = (typeof NAV)[number][0];

export function App() {
  const snap = useSnapshot();
  const g = snap?.game ?? null;
  const [tab, setTab] = useState<Tab>('painel');
  const [room, setRoom] = useState<number | null>(null);
  const [vision, setVision] = useState(false);
  const [outcome, setOutcome] = useState<{ title: string; text: string } | null>(null);
  const [toast, setToast] = useState<{ text: string; bad: boolean } | null>(null);
  const seen = useRef({ waiting: 0, event: false });
  useClockKeys(g?.speed, !!g && !g.event && !g.report && !vision && !outcome);

  useEffect(() => {
    if (!g) return;
    const s = seen.current;
    if (snap!.prefs.sound) {
      if (g.event && !s.event) bell('decisao');
      else if (g.waiting.length > s.waiting && g.speed < 3) bell('chegada');
    }
    seen.current = { waiting: g.waiting.length, event: !!g.event };
  }, [g, snap]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 6000); return () => clearTimeout(t); }, [toast]);

  if (!snap) return <p className="loading">A abrir o hotel…</p>;
  const run = async (type: string, payload: object = {}) => {
    const r = await act(type, payload);
    if (r.message) setToast({ text: r.message, bad: !r.ok });
    return r;
  };
  const openRoom = (id: number) => { setRoom(id); setTab('planta'); };
  const visionDialog = vision && <Vision prefs={snap.prefs} update={snap.update} onClose={() => setVision(false)} />;
  if (!g) return <><Start snap={snap} onVision={() => setVision(true)} />{visionDialog}</>;

  return (
    <div className="shell">
      <header className="top">
        <div className="brand"><h1>{g.name}</h1><Stars n={g.stars} /></div>
        <div className="when"><strong>{g.clock}</strong><span>{g.weekday}, {g.dateLabel}<br />Dia {g.day + 1}</span></div>
        <div className="speed" role="group" aria-label="Velocidade do tempo">
          {([[0, 'Pausa', Pause], [1, 'Normal', Play], [2, 'Rápido', FastForward], [3, 'Muito rápido', FastForward]] as const).map(([v, l, I]) =>
            <button key={v} aria-pressed={g.speed === v} title={v ? `${l} (tecla ${v})` : 'Pausa (barra de espaço)'} onClick={() => run('speed', { value: v })}><I aria-hidden /><span>{l}</span></button>)}
          <button title="Avançar até às 8h da manhã" onClick={() => run('skip')}><SkipForward aria-hidden /><span>Saltar o dia</span></button>
        </div>
        <div className={'cash' + (g.cash < 0 ? ' neg' : '')}><span>Em caixa</span><strong>{eur(g.cash)}</strong></div>
      </header>
      <nav aria-label="Principal">
        {NAV.map(([id, label, I]) => (
          <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
            <I aria-hidden />{label}{id === 'rececao' && g.waiting.length > 0 && <b aria-label={`${g.waiting.length} à espera`}>{g.waiting.length}</b>}
          </button>
        ))}
        <a href="/gestao/"><Briefcase aria-hidden />Gestão</a>
        <a href="/gestao/#configurar"><Settings2 aria-hidden />Configurar hotel</a>
        <div className="foot">
          {snap.update?.status === 'pronta' && <InstallButton u={snap.update} className="new" />}
          <button onClick={() => setPrefs({ theme: snap.prefs.theme === 'escuro' ? 'claro' : 'escuro' })}>
            {snap.prefs.theme === 'escuro' ? <><Sun aria-hidden />Tema claro</> : <><Moon aria-hidden />Tema escuro</>}
          </button>
          <button onClick={() => setVision(true)}><Eye aria-hidden />Visão e som</button>
          <button onClick={() => api('POST', '/menu')}><LogOut aria-hidden />Guardar e sair</button>
        </div>
      </nav>
      <main key={tab}>
        {tab === 'painel' && <Dashboard g={g} openRoom={openRoom} go={setTab} />}
        {tab === 'planta' && <Plan g={g} room={room} setRoom={setRoom} run={run} />}
        {tab === 'rececao' && <Reception g={g} run={run} openRoom={openRoom} />}
        {tab === 'diario' && <Diary g={g} />}
        {tab === 'objetivos' && <Goals g={g} />}
      </main>
      <div className="toast" role="status">{toast && <p className={toast.bad ? 'bad' : ''}>{toast.text}</p>}</div>
      {visionDialog}
      {outcome && <Dialog label={outcome.title} onClose={() => setOutcome(null)}>
        <h2>{outcome.title}</h2><p className="story">{outcome.text}</p>
        <div className="row"><button className="btn" autoFocus onClick={() => setOutcome(null)}>Continuar</button><Listen text={outcome.text} /></div>
      </Dialog>}
      {g.event && !outcome && <EventDialog g={g} done={(text) => setOutcome({ title: g.event!.title, text })} />}
      {g.report && !g.event && !outcome && <Report g={g} run={run} />}
      {g.over && <Dialog label="Fim do jogo">
        <h2>O banco ficou com o hotel</h2>
        <p className="story">Dirigiu o {g.name} durante {num(g.day)} dias. O próximo hotel já sabe o que evitar.</p>
        <button className="btn" onClick={() => api('POST', '/menu')}>Voltar ao início</button>
      </Dialog>}
    </div>
  );
}

function EventDialog({ g, done }: { g: GameView; done: (t: string) => void }) {
  const e = g.event!;
  return (
    <Dialog label={e.title}>
      <p className="over">Precisa da sua decisão, {g.clock}</p>
      <h2>{e.title}</h2>
      <p className="story">{e.text}</p>
      <div className="choices">
        {e.choices.map((c, i) => (
          <button key={i} disabled={c.disabled} onClick={async () => { const r = await act('event', { choice: i }); if (r.ok) done(r.message); }}>
            <strong>{c.label}</strong><span>{c.disabled ? 'Não há dinheiro em caixa para esta opção.' : c.detail}</span>
          </button>
        ))}
      </div>
      <Listen text={`${e.title}. ${e.text} ${e.choices.map((c, i) => `Opção ${i + 1}: ${c.label}. ${c.detail}`).join(' ')}`} />
    </Dialog>
  );
}

function Report({ g, run }: { g: GameView; run: (t: string, p?: object) => Promise<unknown> }) {
  const r = g.report!;
  const prev = g.history.length > 1 ? g.history[g.history.length - 2] : null;
  const verdict = r.occ >= 0.95 ? 'Casa cheia.' : r.gop < 0 ? 'Um dia no vermelho.' : r.occ >= 0.75 ? 'Boa noite para o negócio.' : r.occ >= 0.45 ? 'Uma noite normal.' : 'Uma noite muito calma.';
  const say = `${verdict} ${r.sold} quartos ocupados em ${r.rooms}. Receita de ${num(r.revenue)} euros, custos de ${num(r.costs)} euros, resultado de ${num(r.gop)} euros.`;
  return (
    <Dialog label="Fecho do dia">
      <p className="over">Fecho do dia {r.day + 1}</p>
      <h2>{verdict}</h2>
      <p className="hero">{pct(r.occ)}<span>{r.sold} de {r.rooms} quartos ocupados</span></p>
      <dl className="sheet">
        <div><dt>Receita</dt><dd>{eur(r.revenue)}</dd></div>
        <div><dt>Custos</dt><dd>{eur(-r.costs)}</dd></div>
        <div className="total"><dt>Resultado do dia</dt><dd className={r.gop < 0 ? 'neg' : 'pos'}>{signed(r.gop)}</dd></div>
        <div><dt>Preço médio por quarto</dt><dd>{eur(r.adr)}</dd></div>
        <div><dt>Reputação</dt><dd>{num(r.reputation, 1)}{prev && Math.abs(r.reputation - prev.reputation) >= 0.05 && ` (${r.reputation >= prev.reputation ? '+' : ''}${num(r.reputation - prev.reputation, 1)})`}</dd></div>
        {r.lost > 0 && <div><dt>Pedidos recusados por falta de quarto</dt><dd>{r.lost}</dd></div>}
        {r.walked > 0 && <div><dt>Hóspedes enviados para outro hotel</dt><dd>{r.walked}</dd></div>}
      </dl>
      <div className="row"><button className="btn" autoFocus onClick={() => run('report')}>Abrir o novo dia</button><Listen text={say} /></div>
      <label className="check"><input type="checkbox" checked={g.policy.dailyReport} onChange={(e) => run('policy', { dailyReport: e.target.checked })} />Mostrar este resumo todos os dias</label>
    </Dialog>
  );
}

function Vision({ prefs, update, onClose }: { prefs: Prefs; update: UpdateState | null; onClose: () => void }) {
  return (
    <Dialog label="Visão e som" onClose={onClose}>
      <h2>Visão e som</h2>
      <fieldset><legend>Tema</legend><div className="seg">
        <button aria-pressed={prefs.theme === 'escuro'} onClick={() => setPrefs({ theme: 'escuro' })}><Moon aria-hidden />Escuro</button>
        <button aria-pressed={prefs.theme === 'claro'} onClick={() => setPrefs({ theme: 'claro' })}><Sun aria-hidden />Claro</button>
      </div></fieldset>
      <fieldset><legend>Tamanho do texto</legend><div className="seg">
        {([[1, 'Grande'], [1.25, 'Maior'], [1.5, 'Muito grande'], [1.75, 'Máximo']] as const).map(([v, l]) =>
          <button key={v} aria-pressed={prefs.fontScale === v} onClick={() => setPrefs({ fontScale: v })}>{l}</button>)}
      </div></fieldset>
      <label className="check"><input type="checkbox" checked={prefs.contrast} onChange={(e) => setPrefs({ contrast: e.target.checked })} />Contraste máximo (preto e branco puros)</label>
      <label className="check"><input type="checkbox" checked={prefs.calm} onChange={(e) => setPrefs({ calm: e.target.checked })} />Sem animações</label>
      <label className="check"><input type="checkbox" checked={prefs.sound} onChange={(e) => setPrefs({ sound: e.target.checked })} />Campainha quando alguém chega</label>
      <p className="hint">Teclado: espaço pausa o tempo; 1, 2 e 3 mudam a velocidade; Ctrl com + ou − aproxima o ecrã todo.</p>
      {update && <UpdatePanel u={update} />}
      <button className="btn" onClick={onClose}>Fechar</button>
    </Dialog>
  );
}
