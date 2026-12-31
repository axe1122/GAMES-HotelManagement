import { useState } from 'react';
import { Alert, Button, Card, Input, InputNumber, Segmented, Space, Switch } from 'antd';
import type { ConfigChange, FacilityId, GameView, HotelConfig, Role, RoomType } from '../../shared/types.ts';
import { FACILITY, LIMITS, PER_FLOOR, ROLE, ROOM_TYPE, adviseStaff, plural, roomTotal } from '../../shared/labels.ts';
import type { Run } from './App.tsx';

type Form = Omit<HotelConfig, 'comfort'> & { name: string };
const TYPES = Object.keys(ROOM_TYPE) as RoomType[], ROLES = Object.keys(ROLE) as Role[], FACS = Object.keys(FACILITY) as FacilityId[];

const read = (g: GameView): Form => ({
  name: g.name, perFloor: g.perFloor, cash: Math.max(0, Math.round(g.cash)), reputation: Math.round(g.reputation), stars: g.stars,
  rooms: Object.fromEntries(TYPES.map((t) => [t, g.rooms.filter((r) => r.type === t).length])) as Form['rooms'],
  staff: Object.fromEntries(ROLES.map((r) => [r, g.staff.filter((s) => s.role === r).length])) as Form['staff'],
  facilities: Object.fromEntries(FACS.map((f) => [f, g.facilities[f].built])) as Form['facilities'],
});
/** Só segue o que mudou: o tempo não pára enquanto se preenche o formulário. */
function changes(a: Form, b: Form): ConfigChange {
  const diff = <K extends string, V>(x: Record<K, V>, y: Record<K, V>) => Object.fromEntries((Object.keys(y) as K[]).filter((k) => x[k] !== y[k]).map((k) => [k, y[k]])) as Partial<Record<K, V>>;
  const c: ConfigChange = {};
  if (a.name !== b.name) c.name = b.name;
  for (const k of ['perFloor', 'cash', 'reputation', 'stars'] as const) if (a[k] !== b[k]) c[k] = b[k];
  if (Object.keys(diff(a.rooms, b.rooms)).length) c.rooms = b.rooms;
  const staff = diff(a.staff, b.staff), facilities = diff(a.facilities, b.facilities);
  if (Object.keys(staff).length) c.staff = staff;
  if (Object.keys(facilities).length) c.facilities = facilities;
  return c;
}

export function Configure({ g, run }: { g: GameView; run: Run }) {
  const [base, setBase] = useState(() => read(g));
  const [f, setF] = useState(base);
  const [sent, setSent] = useState(false);
  // Depois de aplicar, o formulário volta a partir do estado novo do hotel.
  if (sent) { const now = read(g); setBase(now); setF(now); setSent(false); }
  const change = changes(base, f), dirty = Object.keys(change).length > 0;
  const total = roomTotal(f.rooms), max = f.perFloor * LIMITS.floors, bad = total > max || total < LIMITS.minRooms || !f.name.trim();
  const advice = adviseStaff(f);
  const busy = (t: RoomType) => g.rooms.filter((r) => r.type === t && r.resId !== null).length;
  const num = (label: string, v: number, min: number, hi: number, set: (v: number) => void, note?: string, step = 1) => (
    <label key={label} className="line"><span>{label}{note && <><br /><span className="muted">{note}</span></>}</span>
      <InputNumber aria-label={label} min={min} max={hi} step={step} precision={0} value={v} onChange={(x) => x !== null && set(x)} style={{ width: hi > 999 ? '9em' : '6em' }} /></label>);
  const apply = async () => { if (await run('configure', { config: change })) setTimeout(() => setSent(true), 150); };
  const buttons = <Space wrap><Button type="primary" disabled={!dirty || bad} onClick={apply}>Aplicar alterações</Button><Button disabled={!dirty} onClick={() => { const n = read(g); setBase(n); setF(n); }}>Desfazer</Button></Space>;
  return (
    <>
      <div className="line"><h2>Configurar hotel</h2>{buttons}</div>
      <p>Mude o hotel à sua vontade, sem custos nem obras. As alterações só valem depois de as aplicar.</p>
      {bad && <Alert type="error" showIcon title={!f.name.trim() ? 'Dê um nome ao hotel.' : total > max ? `São ${total} quartos, mas com ${f.perFloor} por piso cabem ${max}.` : `O hotel precisa de pelo menos ${LIMITS.minRooms} quartos.`} />}
      <div className="grid big">
        <Card title={`Quartos: ${total}, em ${plural(Math.ceil(total / f.perFloor), 'piso', 'pisos')}`}><div className="stack">
          {TYPES.map((t) => num(ROOM_TYPE[t], f.rooms[t], 0, 96, (v) => setF({ ...f, rooms: { ...f.rooms, [t]: v } }), busy(t) ? `${plural(busy(t), 'ocupado', 'ocupados')} agora` : undefined))}
          <div className="line"><span>Quartos por piso</span><Segmented value={f.perFloor} onChange={(perFloor) => setF({ ...f, perFloor })} options={PER_FLOOR} /></div>
          <p className="muted">Alguns quartos podem mudar de número. Reservas que deixem de caber são canceladas.</p>
        </div></Card>
        <Card title={`Equipa: ${plural(ROLES.reduce((a, r) => a + f.staff[r], 0), 'pessoa', 'pessoas')}`}><div className="stack">
          {ROLES.map((r) => num(ROLE[r], f.staff[r], 1, LIMITS.staff, (v) => setF({ ...f, staff: { ...f.staff, [r]: v } }), `Aconselhado: ${advice[r]}`))}
          <Button onClick={() => setF({ ...f, staff: advice })}>Usar a equipa aconselhada</Button>
        </div></Card>
        <Card title="Hotel"><div className="stack">
          <label className="line"><span>Nome</span><Input aria-label="Nome do hotel" maxLength={40} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} style={{ maxWidth: '16em' }} /></label>
          {num('Dinheiro em caixa (€)', f.cash, 0, LIMITS.cash, (cash) => setF({ ...f, cash }), undefined, 5000)}
          {num('Reputação', f.reputation, 1, 99, (reputation) => setF({ ...f, reputation }), 'De 1 a 99')}
          {num('Estrelas', f.stars, 2, 5, (stars) => setF({ ...f, stars }), 'De 2 a 5')}
        </div></Card>
        <Card title="Instalações"><div className="stack">
          {FACS.map((k) => <label key={k} className="line"><span>{FACILITY[k]}</span><Switch aria-label={FACILITY[k]} checked={f.facilities[k]} onChange={(v) => setF({ ...f, facilities: { ...f.facilities, [k]: v } })} /></label>)}
        </div></Card>
      </div>
      {buttons}
    </>
  );
}
