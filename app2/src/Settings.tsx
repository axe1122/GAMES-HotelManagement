import { Button, Card, Segmented, Space, Switch } from 'antd';
import type { GameView, Prefs, UpdateState } from '../../shared/types.ts';
import { DIFFICULTY } from '../../shared/labels.ts';
import { api, setPrefs } from '../../shared/client.ts';
import { updateBusy, updateText } from '../../shared/updates.ts';
import type { Run } from './App.tsx';

export function Settings({ g, run, prefs, update }: { g: GameView; run: Run; prefs: Prefs; update: UpdateState | null }) {
  const Row = ({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) => <label className="line"><span>{label}</span><Switch aria-label={label} checked={on} onChange={set} /></label>;
  return (
    <>
      <h2>Visão e ritmo</h2>
      <div className="grid big">
        <Card title="Visão e som"><div className="stack">
          <div>Tema</div><Segmented<Prefs['theme']> value={prefs.theme} onChange={(v) => setPrefs({ theme: v })} options={[{ value: 'escuro', label: 'Escuro' }, { value: 'claro', label: 'Claro' }]} />
          <div>Tamanho do texto</div><Segmented vertical value={prefs.fontScale} onChange={(v) => setPrefs({ fontScale: v })} options={[{ value: 1, label: 'Grande' }, { value: 1.25, label: 'Maior' }, { value: 1.5, label: 'Muito grande' }, { value: 1.75, label: 'Máximo' }]} />
          <Row label="Contraste máximo" on={prefs.contrast} set={(v) => setPrefs({ contrast: v })} />
          <Row label="Sem animações" on={prefs.calm} set={(v) => setPrefs({ calm: v })} />
          <Row label="Campainha da receção" on={prefs.sound} set={(v) => setPrefs({ sound: v })} />
        </div></Card>
        <Card title="Ritmo do jogo"><div className="stack">
          <Row label="A equipa atribui os quartos sozinha" on={g.policy.autoReception} set={(v) => run('policy', { autoReception: v })} />
          <Row label="Mostrar o resumo no fim de cada dia" on={g.policy.dailyReport} set={(v) => run('policy', { dailyReport: v })} />
          <p className="muted">Dificuldade: {DIFFICULTY[g.difficulty].name}. O jogo guarda-se sozinho.</p>
          <Space><Button onClick={async () => { await api('POST', '/menu'); location.href = '/'; }}>Guardar e voltar ao início</Button></Space>
        </div></Card>
        {update && <Card title={`Atualizações: versão ${update.current}`}><div className="stack">
          <p>{updateText(update)}</p>
          <Space>{update.status === 'pronta' ? <Button type="primary" onClick={() => api('POST', '/update/install')}>Atualizar e reabrir o jogo</Button>
            : <Button disabled={updateBusy(update)} onClick={() => api('POST', '/update/check')}>Procurar atualizações</Button>}</Space>
        </div></Card>}
      </div>
    </>
  );
}
