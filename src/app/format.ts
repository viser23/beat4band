const dateFmt = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });
const dateTimeFmt = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const timeFmt = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit' });
const num1 = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const num2 = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = new Intl.NumberFormat('it-IT', { style: 'percent', maximumFractionDigits: 0 });

export const fmtDate = (ms: number) => dateFmt.format(ms);
export const fmtDateTime = (ms: number) => dateTimeFmt.format(ms);
export const fmtTime = (ms: number) => timeFmt.format(ms);
export const fmt1 = (n: number) => num1.format(n);
export const fmt2 = (n: number) => num2.format(n);
export const fmtPct = (ratio: number) => pct.format(ratio);
/** BPM for lists: no decimals when integer ("120"), else one ("128,5"). */
export const fmtBpm = (n: number) => (Number.isInteger(n) ? String(n) : num1.format(n));
export const fmtSigned = (n: number) => {
  const r = Math.round(n * 10) / 10;
  return r === 0 ? '0,0' : (r > 0 ? '+' : '') + num1.format(r);
};

export function fmtDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}:${String(sec).padStart(2, '0')}`;
}

/** "1 esecuzione", "3 esecuzioni". */
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
