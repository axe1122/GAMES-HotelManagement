import { useState } from 'react';
import { Button, Card, InputNumber, Segmented, Space, Statistic, Table } from 'antd';
import type { GameView, LedgerKey } from '../../shared/types.ts';
import { LEDGER, eur, pct, signed } from '../../shared/labels.ts';
import { Chart, shortDay } from '../../shared/Charts.tsx';
import type { Run } from './App.tsx';

const REV: LedgerKey[] = ['quartos', 'restauracao', 'outros'];
const COST: LedgerKey[] = ['pessoal', 'comissoes', 'consumos', 'energia', 'manutencao', 'marketing', 'fixos', 'compensacoes'];
const REST: LedgerKey[] = ['juros', 'investimento', 'financiamento'];

export function Finance({ g, run }: { g: GameView; run: Run }) {
  const [days, setDays] = useState(7);
  const [amount, setAmount] = useState(10000);
  const h = g.history.slice(-days);
  const total = (k: LedgerKey) => h.reduce((a, d) => a + d.ledger[k], 0);
  const sum = (ks: LedgerKey[]) => ks.reduce((a, k) => a + total(k), 0);
  const revenue = sum(REV), gop = revenue + sum(COST), nights = h.reduce((a, d) => a + d.sold, 0), rooms = h.reduce((a, d) => a + d.rooms, 0);
  const share = (v: number) => (revenue ? pct(Math.abs(v) / revenue) : '—');
  const rows = [
    ...REV.map((k) => ({ key: k as string, name: LEDGER[k], v: total(k), strong: false })), { key: 'r', name: 'Receita total', v: revenue, strong: true },
    ...COST.map((k) => ({ key: k as string, name: LEDGER[k], v: total(k), strong: false })), { key: 'g', name: 'Resultado operacional (GOP)', v: gop, strong: true },
    ...REST.map((k) => ({ key: k as string, name: LEDGER[k], v: total(k), strong: false })), { key: 'c', name: 'Variação de caixa', v: gop + sum(REST), strong: true },
  ];
  return (
    <>
      <div className="line"><h2>Finanças</h2>
        <Segmented value={days} onChange={setDays} options={[{ value: 1, label: 'Ontem' }, { value: 7, label: '7 dias' }, { value: 30, label: '30 dias' }]} /></div>
      {!h.length ? <Card>As contas aparecem depois do primeiro fecho do dia, à meia-noite.</Card> : <>
        <div className="grid">
          <Card><Statistic title="Ocupação" value={pct(nights / rooms)} /><p className="muted">Noites vendidas sobre disponíveis</p></Card>
          <Card><Statistic title="Preço médio (ADR)" value={eur(nights ? total('quartos') / nights : 0)} /><p className="muted">Por quarto vendido</p></Card>
          <Card><Statistic title="RevPAR" value={eur(total('quartos') / rooms)} /><p className="muted">Alojamento por quarto disponível</p></Card>
          <Card><Statistic title="GOPPAR" value={eur(gop / rooms)} /><p className="muted">Resultado por quarto disponível</p></Card>
        </div>
        {g.history.length > 2 && <Card><Chart title="Preço médio e receita por quarto" kind="linhas" format={eur} labels={g.history.slice(-30).map((d) => shortDay(d.day))}
          series={[{ name: 'Preço médio (ADR)', color: 'var(--chart-1)', values: g.history.slice(-30).map((d) => d.adr) }, { name: 'RevPAR', color: 'var(--chart-2)', values: g.history.slice(-30).map((d) => d.revpar) }]} /></Card>}
        <Table rowKey="key" pagination={false} dataSource={rows} scroll={{ x: 'max-content' }} columns={[
          { title: 'Conta', dataIndex: 'name', render: (t, r) => (r.strong ? <strong>{t}</strong> : t) },
          { title: 'Valor', dataIndex: 'v', align: 'right', render: (v: number, r) => (r.strong ? <strong className={v < 0 ? 'neg' : ''}>{signed(v)}</strong> : signed(v)) },
          { title: 'Peso na receita', align: 'right', render: (_, r) => (['investimento', 'financiamento', 'c'].includes(r.key) ? '' : share(r.v)) },
        ]} />
        <p className="muted">Num hotel de serviço completo, o resultado operacional costuma ficar entre 25 % e 35 % da receita e o pessoal perto de um terço.</p>
      </>}
      <Card title="Banco"><div className="stack">
        <p>Dívida atual: <strong>{eur(g.loan)}</strong>. Limite: {eur(g.loanMax)}, que cresce com as estrelas. Juros de 7 % ao ano, cobrados todas as noites.</p>
        <Space wrap><InputNumber aria-label="Valor em euros" min={1000} step={5000} value={amount} onChange={(v) => setAmount(v ?? 0)} suffix="€" style={{ width: 200 }} />
          <Button type="primary" onClick={() => run('borrow', { value: amount })}>Pedir emprestado</Button>
          <Button disabled={!g.loan} onClick={() => run('repay', { value: amount })}>Pagar dívida</Button></Space>
      </div></Card>
    </>
  );
}
