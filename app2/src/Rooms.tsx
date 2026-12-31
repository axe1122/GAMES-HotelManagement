import { useState } from 'react';
import { App as AntApp, Button, Card, Dropdown, Segmented, Space, Table, Tag } from 'antd';
import type { GameView, RoomType } from '../../shared/types.ts';
import { ROOM_TYPE, STATUS, eur } from '../../shared/labels.ts';
import type { Run } from './App.tsx';

const FACTOR: Record<RoomType, number> = { standard: 1, superior: 1.2, familiar: 1.3, suite: 1.8 };
const upgradeCost = (t: RoomType, level: number) => Math.round((900 * level * FACTOR[t]) / 50) * 50;

export function Rooms({ g, run }: { g: GameView; run: Run }) {
  const { modal } = AntApp.useApp();
  const [show, setShow] = useState<'todos' | 'vagos' | 'gastos'>('todos');
  const rows = g.rooms.filter((r) => show === 'todos' || (show === 'vagos' ? r.resId === null && r.oooUntil === null : r.condition < 60));
  const avg = g.rooms.reduce((a, r) => a + r.level, 0) / g.rooms.length;
  return (
    <>
      <div className="line"><h2>Quartos</h2><Segmented value={show} onChange={setShow} options={[{ value: 'todos', label: 'Todos' }, { value: 'vagos', label: 'Vagos agora' }, { value: 'gastos', label: 'Gastos' }]} /></div>
      <Card>Conforto médio: <strong>{avg.toFixed(1).replace('.', ',')} em 5</strong>. Remodelar sobe o conforto um nível e o preço que os hóspedes aceitam. As obras só começam com o quarto vazio.</Card>
      <Table rowKey="id" dataSource={rows} pagination={false} scroll={{ x: 'max-content' }} columns={[
        { title: 'Quarto', dataIndex: 'id', fixed: 'left', sorter: (a, b) => a.id - b.id, render: (v) => <strong>{v}</strong> },
        { title: 'Categoria', dataIndex: 'type', render: (t: RoomType) => ROOM_TYPE[t] },
        { title: 'Conforto', dataIndex: 'level', align: 'right', sorter: (a, b) => a.level - b.level, render: (v) => `${v} em 5` },
        { title: 'Conservação', dataIndex: 'condition', align: 'right', sorter: (a, b) => a.condition - b.condition, render: (v: number) => `${Math.round(v)} %` },
        { title: 'Estado', render: (_, r) => <Tag>{r.oooUntil ? `Em obras, ${r.freeDays} d` : STATUS[r.status]}</Tag> },
        { title: 'Obras', render: (_, r) => { const off = r.resId !== null || r.oooUntil !== null; const cost = upgradeCost(r.type, r.level); return <Space>
          <Button size="small" disabled={off} onClick={() => run('refresh', { roomId: r.id })}>Arranjos, 350 €</Button>
          <Button size="small" type="primary" disabled={off || r.level >= 5} onClick={() => run('upgrade', { roomId: r.id })}>{r.level >= 5 ? 'Conforto máximo' : `Remodelar, ${eur(cost)}`}</Button>
          <Dropdown disabled={off} trigger={['click']} menu={{ items: (Object.keys(ROOM_TYPE) as RoomType[]).filter((t) => t !== r.type).map((t) => ({ key: t, label: `Converter em ${ROOM_TYPE[t]}` })),
            onClick: ({ key }) => modal.confirm({ title: `Converter o ${r.id} em ${ROOM_TYPE[key as RoomType]}?`, content: 'Custa 6 000 € e o quarto fica fechado quatro dias.', okText: 'Converter', cancelText: 'Cancelar', onOk: async () => { await run('convert', { roomId: r.id, to: key }); } }) }}>
            <Button size="small">Converter</Button></Dropdown></Space>; } },
      ]} />
    </>
  );
}
