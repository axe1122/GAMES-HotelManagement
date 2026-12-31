import { App as AntApp, Button, Card, Space, Table, Tag } from 'antd';
import type { GameView, Role, Staff } from '../../shared/types.ts';
import { ROLE, eur, plural } from '../../shared/labels.ts';
import type { Run } from './App.tsx';

const mood = (m: number) => (m >= 80 ? 'Ótimo' : m >= 62 ? 'Bom' : m >= 42 ? 'Cansado' : 'Prestes a sair');
const ROLES = Object.keys(ROLE) as Role[];
const n1 = (v: number) => v.toFixed(1).replace('.', ',');

export function Team({ g, run }: { g: GameView; run: Run }) {
  const { modal } = AntApp.useApp();
  const base = [
    { title: 'Nome', dataIndex: 'name', render: (v: string) => <strong>{v}</strong> },
    { title: 'Função', dataIndex: 'role', render: (r: Role) => ROLE[r] },
    { title: 'Competência', dataIndex: 'skill', render: (v: number) => `${v} em 5` },
  ];
  return (
    <>
      <h2>Equipa</h2>
      <div className="grid">{ROLES.map((r) => { const { have, need } = g.staffNeed[r]; const ratio = have / need; return (
        <Card key={r} title={ROLE[r]}><strong>{ratio >= 1.35 ? 'Gente a mais' : ratio >= 0.88 ? 'Equipa certa' : ratio >= 0.7 ? 'À justa' : 'Falta gente'}</strong>
          <p>Rende como {n1(have)} {have === 1 ? 'pessoa' : 'pessoas'}; o hotel pede {need}.</p></Card>); })}</div>
      <p className="muted">O rendimento depende da competência e do ânimo. Salários baixos e excesso de trabalho desgastam a equipa.</p>
      <Table rowKey="id" pagination={false} dataSource={[...g.staff].sort((a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role))} scroll={{ x: 'max-content' }} columns={[...base,
        { title: 'Ânimo', dataIndex: 'morale', render: (m: number, s: Staff) => <Tag>{s.trainingUntil !== null ? `Em formação, ${plural(s.trainingUntil - g.day, 'dia', 'dias')}` : `${mood(m)} (${Math.round(m)})`}</Tag> },
        { title: 'Custo por dia', dataIndex: 'wage', align: 'right' as const, render: eur },
        { title: '', key: 'a', render: (_: unknown, s: Staff) => <Space>
          <Button size="small" onClick={() => run('wage', { staffId: s.id, value: s.wage + 5 })}>+5 €</Button>
          <Button size="small" disabled={s.skill >= 5 || s.trainingUntil !== null} onClick={() => run('train', { staffId: s.id })}>Formar, 400 €</Button>
          <Button size="small" danger onClick={() => modal.confirm({ title: `Despedir ${s.name}?`, content: `A indemnização é de ${eur(s.wage * 10)}. Os colegas não vão gostar.`, okText: 'Despedir', cancelText: 'Manter', onOk: async () => { await run('fire', { staffId: s.id }); } })}>Despedir</Button></Space> },
      ]} />
      <h3>Candidatos</h3>
      <Table rowKey="id" pagination={false} dataSource={g.candidates} scroll={{ x: 'max-content' }} locale={{ emptyText: 'Sem candidatos. Chegam novos a cada cinco dias.' }} columns={[...base,
        { title: 'Pede por dia', dataIndex: 'wage', align: 'right' as const, render: eur },
        { title: '', key: 'a', render: (_: unknown, s: Staff) => <Button size="small" type="primary" onClick={() => run('hire', { staffId: s.id })}>Contratar</Button> },
      ]} />
    </>
  );
}
