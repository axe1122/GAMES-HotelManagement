import { useState } from 'react';
import { Button, Card, InputNumber, Slider, Space, Switch, Table } from 'antd';
import type { GameView, RoomType } from '../../shared/types.ts';
import { ROOM_TYPE, eur, pct } from '../../shared/labels.ts';
import type { Run } from './App.tsx';

const TYPES = Object.keys(ROOM_TYPE) as RoomType[];

export function Pricing({ g, run }: { g: GameView; run: Run }) {
  const p = g.policy;
  const [draft, setDraft] = useState(p.prices);
  const dirty = TYPES.some((t) => draft[t] !== p.prices[t]);
  const [mkt, setMkt] = useState(p.marketing), [over, setOver] = useState(p.overbooking);
  const save = async (prices: Record<RoomType, number>) => { setDraft(prices); await run('policy', { prices }); };
  const opinion = (t: RoomType) => { const r = draft[t] / g.recommended[t]; return r > 1.2 ? 'Muito acima do mercado' : r > 1.07 ? 'Acima do mercado' : r < 0.8 ? 'Muito abaixo do mercado' : r < 0.93 ? 'Abaixo do mercado' : 'Em linha com o mercado'; };
  return (
    <>
      <h2>Preços e reservas</h2>
      <div className="grid">{TYPES.map((t) => (
        <Card key={t} title={ROOM_TYPE[t]}><div className="stack">
          <InputNumber aria-label={`Preço base ${ROOM_TYPE[t]}`} min={20} max={1500} step={5} value={draft[t]} onChange={(v) => v && setDraft({ ...draft, [t]: v })} suffix="€" style={{ width: '100%' }} />
          <p><strong>{opinion(t)}</strong><br />O mercado paga {eur(g.recommended[t])}</p>
          <p className="muted">Preço de hoje: {eur(g.quotes[t])}</p>
        </div></Card>))}</div>
      <Space wrap><Button type="primary" disabled={!dirty} onClick={() => save(draft)}>Guardar preços</Button><Button onClick={() => save(g.recommended)}>Usar preços de mercado</Button></Space>
      <div className="grid big">
        <Card title="Preço dinâmico" extra={<Switch aria-label="Preço dinâmico" checked={p.dynamic} onChange={(v) => run('policy', { dynamic: v })} />}>Ajusta o preço base à época, ao dia da semana e aos quartos já vendidos. Desligado, cobra sempre o preço base.</Card>
        <Card title="Sites de reservas" extra={<Switch aria-label="Sites de reservas" checked={p.ota} onChange={(v) => run('policy', { ota: v })} />}>Trazem muitos hóspedes, cobram 17 % de comissão e têm mais cancelamentos. Sem eles, a procura cai para perto de metade.</Card>
        <Card title={`Overbooking: ${over} %`}><Slider ariaLabelForHandle="Overbooking" min={0} max={15} value={over} onChange={setOver} onChangeComplete={(v) => run('policy', { overbooking: v })} /><p>Vender mais quartos do que os que existem, a contar com quem não aparece. Se todos vierem, paga a noite noutro hotel e perde reputação.</p></Card>
        <Card title={`Marketing: ${eur(mkt)} por dia`}><Slider ariaLabelForHandle="Marketing" min={0} max={400} step={10} value={mkt} onChange={setMkt} onChangeComplete={(v) => run('policy', { marketing: v })} /><p>Os primeiros 100 € são os que mais rendem. Acima de 250 € quase não se nota.</p></Card>
      </div>
      <h3>Próximas duas semanas</h3>
      <Table rowKey="day" pagination={false} dataSource={g.forecast} scroll={{ x: 'max-content' }} columns={[
        { title: 'Noite', dataIndex: 'label' }, { title: 'Quartos vendidos', render: (_, r) => `${r.sold} de ${r.rooms}` },
        { title: 'Ocupação', align: 'right', render: (_, r) => pct(r.occ) }, { title: 'Preço médio', align: 'right', render: (_, r) => (r.price ? eur(r.price) : '—') },
      ]} />
    </>
  );
}
