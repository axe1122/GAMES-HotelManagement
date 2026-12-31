import { useState } from 'react';
import { Customize, resolve, type Draft } from './Customize.tsx';
import { Eye, Trash2 } from 'lucide-react';
import type { CityId, Difficulty, Snapshot } from '../../shared/types.ts';
import { CITY, DIFFICULTY, eur } from '../../shared/labels.ts';
import { api } from '../../shared/client.ts';
import { UpdatePanel } from './Updates.tsx';
import { Dialog, Stars } from './ui.tsx';

export function Start({ snap, onVision }: { snap: Snapshot; onVision: () => void }) {
  const [creating, setCreating] = useState(!snap.saves.length);
  const [name, setName] = useState('');
  const [city, setCity] = useState<CityId>('lisboa');
  const [diff, setDiff] = useState<Difficulty>('descontraido');
  const [cfg, setCfg] = useState<Draft>({});
  const [remove, setRemove] = useState<string | null>(null);
  const [error, setError] = useState('');
  const go = async (p: Promise<{ ok: boolean; message: string }>) => { const r = await p; if (!r.ok) setError(r.message); };
  const target = snap.saves.find((s) => s.id === remove);
  const form = creating || !snap.saves.length;
  return (
    <div className="start">
      <div className="facade" aria-hidden>{Array.from({ length: 60 }, (_, i) => <i key={i} className={(i * 7 + (i >> 2) * 5) % 11 < 5 ? 'on' : ''} />)}</div>
      <main>
        <h1>Grande Hotel</h1>
        <p className="lead">Um hotel com quartos por encher, uma equipa à espera e as chaves na sua mão.</p>
        {error && !form && <p className="alert" role="alert">{error}</p>}
        {!form && <>
          <ul className="saves">{snap.saves.map((s) => (
            <li key={s.id}>
              <button onClick={() => go(api('POST', `/games/${s.id}/load`))}>
                <strong>{s.name}</strong> <Stars n={s.stars} />
                <span>{s.city}, dia {s.day}, {eur(s.cash)} em caixa</span>
              </button>
              <button className="icon" aria-label={`Apagar ${s.name}`} title="Apagar" onClick={() => setRemove(s.id)}><Trash2 aria-hidden /></button>
            </li>))}
          </ul>
          <button className="btn" onClick={() => setCreating(true)}>Abrir um hotel novo</button>
        </>}
        {form && <form onSubmit={(e) => { e.preventDefault(); void go(api('POST', '/games', { name: name.trim() || 'Hotel Miradouro', city, difficulty: diff, config: resolve(cfg, diff) })); }}>
          <label className="field"><span>Nome do hotel</span><input value={name} maxLength={40} placeholder="Hotel Miradouro" onChange={(e) => setName(e.target.value)} /></label>
          <fieldset><legend>Onde fica</legend><div className="cards">{(Object.keys(CITY) as CityId[]).map((c) =>
            <label key={c}><input type="radio" name="city" checked={city === c} onChange={() => setCity(c)} /><strong>{CITY[c].name}</strong><span>{CITY[c].text}</span></label>)}</div></fieldset>
          <fieldset><legend>Dificuldade</legend><div className="cards">{(Object.keys(DIFFICULTY) as Difficulty[]).map((c) =>
            <label key={c}><input type="radio" name="diff" checked={diff === c} onChange={() => setDiff(c)} /><strong>{DIFFICULTY[c].name}</strong><span>{DIFFICULTY[c].text}</span></label>)}</div></fieldset>
          <Customize draft={cfg} set={setCfg} diff={diff} />
          {error && <p className="alert" role="alert">{error}</p>}
          <div className="row"><button className="btn">Receber as chaves</button>{snap.saves.length > 0 && <button type="button" className="btn quiet" onClick={() => setCreating(false)}>Voltar</button>}</div>
        </form>}
        <button className="btn quiet" onClick={onVision}><Eye aria-hidden />Visão e som</button>
        {snap.update && <UpdatePanel u={snap.update} />}
      </main>
      {target && <Dialog label="Apagar hotel" onClose={() => setRemove(null)}>
        <h2>Apagar o {target.name}?</h2><p className="story">Os {target.day} dias de jogo perdem-se e não há forma de os recuperar.</p>
        <div className="row"><button className="btn" onClick={() => setRemove(null)}>Manter</button><button className="btn danger" onClick={() => { void go(api('DELETE', `/games/${target.id}`)); setRemove(null); }}>Apagar</button></div>
      </Dialog>}
    </div>
  );
}
