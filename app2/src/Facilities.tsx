import { Button, Card, Tag } from 'antd';
import type { GameView } from '../../shared/types.ts';
import { LIMITS, eur, plural } from '../../shared/labels.ts';
import type { Run } from './App.tsx';

export function Facilities({ g, run }: { g: GameView; run: Run }) {
  const needed = new Set(g.starNext?.reqs.filter((r) => !r.done).map((r) => r.label));
  const top = Math.max(...g.rooms.map((r) => r.floor));
  return (
    <>
      <h2>Instalações</h2>
      <div className="grid">
        <Card title={g.floorBuild ? `${g.floorBuild.floor}.º piso` : top >= LIMITS.floors ? 'Edifício completo' : `Construir o ${top + 1}.º piso`}><div className="fac">
          <p>Mais {g.perFloor} quartos, já com conforto 3. Vai precisar de mais equipa.</p>
          {g.floorBuild ? <Tag>Abre daqui a {plural(g.floorBuild.readyDay - g.day, 'dia', 'dias')}</Tag> : g.floorCost !== null && <Button type="primary" disabled={g.cash < g.floorCost} onClick={() => run('floor')}>Construir, {eur(g.floorCost)}</Button>}
        </div></Card>
        {g.catalogue.map((c) => { const f = g.facilities[c.id]; return (
          <Card key={c.id} title={c.name}><div className="fac">
            <p>{c.text}</p><p className="muted">{c.daily ? `Manter custa ${eur(c.daily)} por dia.` : 'Sem custos diários.'} Obras: {plural(c.days, 'dia', 'dias')}.</p>
            {needed.has(c.name) && <p><strong>Necessário para as {g.starNext!.stars} estrelas</strong></p>}
            {f.built ? <Tag>A funcionar</Tag> : f.readyDay !== null ? <Tag>Pronto daqui a {plural(f.readyDay - g.day, 'dia', 'dias')}</Tag>
              : <Button type="primary" disabled={g.cash < c.cost} onClick={() => run('build', { facility: c.id })}>Construir, {eur(c.cost)}</Button>}
          </div></Card>); })}
      </div>
    </>
  );
}
