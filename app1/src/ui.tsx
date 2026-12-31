import { useEffect, useRef, type ReactNode } from 'react';
import { BedDouble, Brush, DoorOpen, Sparkles, Star, Volume2, Wrench } from 'lucide-react';
import type { RoomStatus } from '../../shared/types.ts';
import { STATUS } from '../../shared/labels.ts';
import { hush, speak } from '../../shared/client.ts';

export const STATUS_ICON: Record<RoomStatus, typeof Star> = { livre: DoorOpen, ocupado: BedDouble, sujo: Brush, limpeza: Sparkles, fora: Wrench };
export const StatusTag = ({ s }: { s: RoomStatus }) => { const I = STATUS_ICON[s]; return <span className={`tag st-${s}`}><I aria-hidden />{STATUS[s]}</span>; };
export const Stars = ({ n }: { n: number }) => <span className="stars" role="img" aria-label={`${n} estrelas`}>{Array.from({ length: n }, (_, i) => <Star key={i} fill="currentColor" aria-hidden />)}</span>;
export const Listen = ({ text }: { text: string }) => { useEffect(() => hush, []); return <button type="button" className="btn quiet" onClick={() => speak(text)}><Volume2 aria-hidden />Ouvir</button>; };

export function Dialog({ children, onClose, label, wide }: { children: ReactNode; onClose?: () => void; label: string; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return <dialog ref={ref} aria-label={label} className={wide ? 'wide' : ''} onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); onClose?.(); } }} onCancel={(e) => { e.preventDefault(); onClose?.(); }}>{children}</dialog>;
}
export const Meter = ({ v, label }: { v: number; label: string }) => <span className="meter" role="img" aria-label={`${label}: ${Math.round(v)} em 100`}><i style={{ width: `${Math.max(3, v)}%` }} /></span>;

let ctx: AudioContext | null = null;
/** Campainha de receção, sintetizada. */
export function bell(kind: 'chegada' | 'decisao') {
  ctx ??= new AudioContext();
  const t = ctx.currentTime;
  (kind === 'chegada' ? [2093, 4186, 5587] : [523, 784, 1046]).forEach((f, i) => {
    const o = ctx!.createOscillator(), g = ctx!.createGain();
    o.frequency.value = f; o.connect(g).connect(ctx!.destination);
    const at = kind === 'decisao' ? t + i * 0.13 : t;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.07 / (i + 1), at + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, at + 1.1);
    o.start(at); o.stop(at + 1.2);
  });
}
