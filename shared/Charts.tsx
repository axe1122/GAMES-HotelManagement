import { useLayoutEffect, useRef, useState } from 'react';

function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [s, set] = useState({ w: 600, rem: 18 });
  useLayoutEffect(() => {
    const m = () => ref.current && set({ w: ref.current.clientWidth, rem: parseFloat(getComputedStyle(document.documentElement).fontSize) });
    m();
    const o = new ResizeObserver(m);
    if (ref.current) o.observe(ref.current);
    return () => o.disconnect();
  }, []);
  return [ref, s] as const;
}
function ticks(min: number, max: number): number[] {
  const raw = (max - min) / 3 || 1, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((x) => x * mag).find((x) => x >= raw)!;
  const out: number[] = [];
  for (let v = Math.floor(min / step) * step; v < max + step * 0.999; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}

export interface Series { name: string; color: string; values: number[] }
interface Props {
  title: string; labels: string[]; series: Series[]; kind: 'colunas' | 'linhas';
  format: (v: number) => string; height?: number; max?: number;
  /** Colunas a partir deste índice são previsão: desenham-se só com contorno. */ futureFrom?: number;
}

export function Chart({ title, labels, series, kind, format, height = 230, max, futureFrom }: Props) {
  const [ref, { w, rem }] = useSize();
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const all = series.flatMap((s) => s.values);
  const n = labels.length;
  const fs = rem * 0.86;
  const ts = max !== undefined ? [0, max / 2, max] : ticks(Math.min(0, ...all), Math.max(1, ...all));
  const lo = ts[0], hi = ts[ts.length - 1];
  const left = Math.max(...ts.map((t) => format(t).length)) * fs * 0.58 + 10, top = fs * 0.7, bottom = fs * 1.9;
  const H = Math.max(height, rem * 11), ph = H - top - bottom, band = (w - left) / Math.max(1, n);
  const y = (v: number) => top + ph * (1 - (v - lo) / (hi - lo));
  const x = (i: number) => left + band * (i + 0.5);
  const every = Math.ceil((Math.max(...labels.map((l) => l.length)) * fs * 0.6 + 14) / band);
  const bw = Math.min(24, band - 2);
  const isFuture = (i: number) => futureFrom !== undefined && i >= futureFrom;
  const bar = (v: number, i: number) => {
    const y0 = y(0), y1 = y(v), h = Math.abs(y1 - y0), r = Math.min(4, h, bw / 2), X = x(i) - bw / 2, up = v >= 0 ? 1 : -1;
    return `M${X},${y0}V${y1 + up * r}Q${X},${y1} ${X + r},${y1}H${X + bw - r}Q${X + bw},${y1} ${X + bw},${y1 + up * r}V${y0}Z`;
  };
  return (
    <figure className="chart">
      <figcaption>
        <strong>{title}</strong>
        <button type="button" className="toggle" onClick={() => setTable(!table)}>{table ? 'Ver gráfico' : 'Ver em tabela'}</button>
      </figcaption>
      {(series.length > 1 || futureFrom !== undefined) && !table && (
        <div className="legend">
          {futureFrom !== undefined
            ? <><span><i style={{ background: series[0].color }} />Realizado</span><span><i style={{ border: `2px solid ${series[0].color}` }} />Já reservado</span></>
            : series.map((s) => <span key={s.name}><i style={{ background: s.color }} />{s.name}</span>)}
        </div>
      )}
      {table ? (
        <div className="tbl" tabIndex={0}><table>
          <thead><tr><th>Dia</th>{series.map((s) => <th key={s.name}>{s.name}</th>)}</tr></thead>
          <tbody>{labels.map((l, i) => <tr key={i}><td>{l}{isFuture(i) ? ' (reservado)' : ''}</td>{series.map((s) => <td key={s.name}>{format(s.values[i])}</td>)}</tr>)}</tbody>
        </table></div>
      ) : (
        <div className="plot" ref={ref} onPointerLeave={() => setHover(null)}>
          <svg height={H} role="img" aria-label={`${title}. Use "Ver em tabela" para os valores.`}
            onPointerMove={(e) => { const i = Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - left) / band); setHover(i >= 0 && i < n ? i : null); }}>
            {ts.map((t) => <g key={t}><line x1={left} x2={w} y1={y(t)} y2={y(t)} stroke={t === 0 ? 'var(--line)' : 'var(--hair)'} /><text x={left - 8} y={y(t) + fs * 0.35} textAnchor="end" fontSize={fs}>{format(t)}</text></g>)}
            {labels.map((l, i) => i % every === 0 && x(i) + l.length * fs * 0.28 <= w + 4 && <text key={i} x={x(i)} y={H - fs * 0.4} textAnchor="middle" fontSize={fs}>{l}</text>)}
            {hover !== null && <rect x={left + band * hover} y={top} width={band} height={ph} fill="var(--ink)" opacity={0.12} />}
            {kind === 'colunas'
              ? series[0].values.map((v, i) => <path key={i} d={bar(v, i)} fill={isFuture(i) ? 'transparent' : series[0].color} stroke={isFuture(i) ? series[0].color : 'none'} strokeWidth={2} />)
              : series.map((s) => <g key={s.name}>
                <polyline points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={s.color} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
                {(hover !== null || n > 0) && <circle cx={x(hover ?? n - 1)} cy={y(s.values[hover ?? n - 1])} r={6} fill={s.color} stroke="var(--surface)" strokeWidth={2} />}
              </g>)}
          </svg>
          {hover !== null && hover < n && (
            <div className="tip" style={x(hover) > w / 2 ? { right: w - x(hover) + band / 2 + 6 } : { left: x(hover) + band / 2 + 6 }}>
              {labels[hover]}{isFuture(hover) ? ', já reservado' : ''}
              {series.map((s) => <span key={s.name}>{series.length > 1 ? `${s.name}: ` : ''}{format(s.values[hover])}</span>)}
            </div>
          )}
        </div>
      )}
    </figure>
  );
}

const D = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
/** Dia do jogo (0 = 1 de março de 2027) em formato curto. */
export const shortDay = (day: number) => { const d = new Date(Date.UTC(2027, 2, 1 + day)); return `${D[d.getUTCDay()]} ${d.getUTCDate()}`; };
export const dayMonth = (day: number) => new Date(Date.UTC(2027, 2, 1 + day)).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', timeZone: 'UTC' });
