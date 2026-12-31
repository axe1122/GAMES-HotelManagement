import type { Difficulty, FacilityId, HotelConfig, Role, RoomType } from '../../shared/types.ts';
import { FACILITY, LIMITS, PER_FLOOR, ROLE, ROOM_TYPE, adviseStaff, defaultConfig, plural, roomTotal, startCash } from '../../shared/labels.ts';

/** O que a pessoa mexeu. O resto (equipa, dinheiro) acompanha o tamanho do hotel. */
export type Draft = Partial<HotelConfig>;
export function resolve(d: Draft, diff: Difficulty): HotelConfig {
  const c = { ...defaultConfig(diff), ...d };
  return { ...c, staff: d.staff ?? adviseStaff(c), cash: d.cash ?? startCash(diff, roomTotal(c.rooms)) };
}

function Step({ label, v, min, max, by = 1, set }: { label: string; v: number; min: number; max: number; by?: number; set: (v: number) => void }) {
  const put = (x: number) => set(Math.min(max, Math.max(min, Math.round(x) || 0)));
  return (
    <div className="step"><span>{label}</span><div>
      <button type="button" aria-label={`${label}: menos`} disabled={v <= min} onClick={() => put(v - by)}>−</button>
      <input className={max > 999 ? 'wide' : ''} type="number" aria-label={label} min={min} max={max} value={v} onChange={(e) => put(Number(e.target.value))} />
      <button type="button" aria-label={`${label}: mais`} disabled={v >= max} onClick={() => put(v + by)}>+</button>
    </div></div>
  );
}

export function Customize({ draft, set, diff }: { draft: Draft; set: (d: Draft) => void; diff: Difficulty }) {
  const c = resolve(draft, diff);
  const total = roomTotal(c.rooms), max = c.perFloor * LIMITS.floors, people = Object.values(c.staff).reduce((a, b) => a + b, 0);
  const seg = <T extends number>(vals: readonly (readonly [T, string])[], v: number, on: (x: T) => void) =>
    <div className="seg">{vals.map(([x, l]) => <button key={x} type="button" aria-pressed={v === x} onClick={() => on(x)}>{l}</button>)}</div>;
  return (
    <details className="custom">
      <summary>Personalizar o hotel<span>{plural(total, 'quarto', 'quartos')}, {c.rooms.suite} VIP, em {plural(Math.ceil(total / c.perFloor), 'piso', 'pisos')}. {plural(people, 'pessoa', 'pessoas')} na equipa.</span></summary>
      <div>
        <fieldset><legend>Quartos</legend>
          <div className="steps">{(Object.keys(ROOM_TYPE) as RoomType[]).map((t) => <Step key={t} label={ROOM_TYPE[t]} v={c.rooms[t]} min={0} max={96} set={(v) => set({ ...draft, rooms: { ...c.rooms, [t]: v } })} />)}</div>
          {(total > max || total < LIMITS.minRooms) && <p className="alert" role="alert">{total > max ? `São ${total} quartos, mas com ${c.perFloor} por piso cabem ${max}.` : `O hotel precisa de pelo menos ${LIMITS.minRooms} quartos.`}</p>}
        </fieldset>
        <fieldset><legend>Quartos por piso</legend>{seg(PER_FLOOR.map((n) => [n, String(n)] as const), c.perFloor, (perFloor) => set({ ...draft, perFloor }))}</fieldset>
        <fieldset><legend>Conforto dos quartos</legend>{seg([[0, 'Misto (1 e 2)'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']] as const, c.comfort, (comfort) => set({ ...draft, comfort }))}</fieldset>
        <fieldset><legend>Equipa</legend>
          <div className="steps">{(Object.keys(ROLE) as Role[]).map((r) => <Step key={r} label={ROLE[r]} v={c.staff[r]} min={1} max={LIMITS.staff} set={(v) => set({ ...draft, staff: { ...c.staff, [r]: v } })} />)}</div>
          {draft.staff ? <p><button type="button" className="link" onClick={() => { const { staff: _s, ...d } = draft; set(d); }}>Voltar à equipa aconselhada</button></p> : <p className="hint">A equipa ajusta-se sozinha ao tamanho do hotel, até lhe mexer.</p>}
        </fieldset>
        <fieldset><legend>Ponto de partida</legend><div className="steps">
          <Step label="Dinheiro em caixa (€)" v={c.cash} min={0} max={LIMITS.cash} by={5000} set={(cash) => set({ ...draft, cash })} />
          <Step label="Reputação (1 a 99)" v={c.reputation} min={1} max={99} by={5} set={(reputation) => set({ ...draft, reputation })} />
          <Step label="Estrelas" v={c.stars} min={2} max={5} set={(stars) => set({ ...draft, stars })} />
        </div></fieldset>
        <fieldset><legend>Já construído</legend><div className="steps">{(Object.keys(FACILITY) as FacilityId[]).map((f) =>
          <label className="check" key={f}><input type="checkbox" checked={c.facilities[f]} onChange={(e) => set({ ...draft, facilities: { ...c.facilities, [f]: e.target.checked } })} />{FACILITY[f]}</label>)}</div></fieldset>
      </div>
    </details>
  );
}
