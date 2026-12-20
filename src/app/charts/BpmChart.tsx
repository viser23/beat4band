import type { Performance, PerformanceSample } from '../../domain/types';
import { bpmChartSummary, trendChartSummary } from '../../stats/history';
import { isValidSample } from '../../stats/performance';
import { fmtDate, fmtDuration } from '../format';

const W = 360;
const H = 190;
const PAD = { left: 34, right: 8, top: 8, bottom: 20 };

/** Tick step from a list of "nice" steps giving at most `maxTicks` ticks. */
function tickStep(span: number, steps: number[], maxTicks: number): number {
  return steps.find((s) => span / s <= maxTicks) ?? steps[steps.length - 1];
}

function ticks(min: number, max: number, step: number): number[] {
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}

function scale(d0: number, d1: number, r0: number, r1: number) {
  const k = d1 === d0 ? 0 : (r1 - r0) / (d1 - d0);
  return (v: number) => r0 + (v - d0) * k;
}

const f = (n: number) => n.toFixed(1);

interface Segment {
  t0: number;
  t1: number;
  target: number;
}

function segments(samples: readonly PerformanceSample[]): Segment[] {
  const out: Segment[] = [];
  for (const s of samples) {
    const last = out[out.length - 1];
    if (last && last.target === s.target && last.t1 === s.t) last.t1 = s.t + 1;
    else out.push({ t0: s.t, t1: s.t + 1, target: s.target });
  }
  return out;
}

/** BPM over time with the target and the (section-stepped) tolerance band. */
export function BpmChart({ samples, toleranceBpm }: { samples: readonly PerformanceSample[]; toleranceBpm: number }) {
  const summary = bpmChartSummary(samples);
  if (!samples.length) return <p class="muted">Nessun campione registrato.</p>;
  const valid = samples.filter(isValidSample);
  const values = [...valid.map((s) => s.bpm!), ...samples.flatMap((s) => [s.target - toleranceBpm, s.target + toleranceBpm])];
  let yMin = Math.min(...values);
  let yMax = Math.max(...values);
  const pad = Math.max(1, (yMax - yMin) * 0.1);
  yMin -= pad;
  yMax += pad;
  const tEnd = samples[samples.length - 1].t + 1;
  const x = scale(0, tEnd, PAD.left, W - PAD.right);
  const y = scale(yMin, yMax, H - PAD.bottom, PAD.top);
  const segs = segments(samples);

  const upper = segs.flatMap((s) => [`${f(x(s.t0))},${f(y(s.target + toleranceBpm))}`, `${f(x(s.t1))},${f(y(s.target + toleranceBpm))}`]);
  const lower = segs.flatMap((s) => [`${f(x(s.t0))},${f(y(s.target - toleranceBpm))}`, `${f(x(s.t1))},${f(y(s.target - toleranceBpm))}`]).reverse();
  const targetPath = segs.map((s) => `M${f(x(s.t0))},${f(y(s.target))}H${f(x(s.t1))}`).join('');

  let line = '';
  let prevValid = false;
  for (const s of samples) {
    const ok = isValidSample(s);
    if (ok) line += `${prevValid ? 'L' : 'M'}${f(x(s.t + 0.5))},${f(y(s.bpm!))}`;
    prevValid = ok;
  }
  const outside = valid.filter((s) => Math.abs(s.bpm! - s.target) > toleranceBpm + 1e-9);

  const yTicks = ticks(yMin, yMax, tickStep(yMax - yMin, [1, 2, 5, 10, 20, 50], 5));
  const xTicks = ticks(0, tEnd, tickStep(tEnd, [15, 30, 60, 120, 300, 600], 6));

  return (
    <svg class="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary}>
      <title>{summary}</title>
      {yTicks.map((v) => (
        <g key={`y${v}`}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} stroke="var(--border)" stroke-width="1" />
          <text x={PAD.left - 4} y={y(v) + 3} text-anchor="end">
            {v}
          </text>
        </g>
      ))}
      {xTicks.map((v) => (
        <text key={`x${v}`} x={x(v)} y={H - 6} text-anchor="middle">
          {fmtDuration(v)}
        </text>
      ))}
      <polygon points={[...upper, ...lower].join(' ')} fill="var(--green)" fill-opacity="0.18" />
      <path d={targetPath} stroke="var(--green)" stroke-width="1.5" stroke-dasharray="4 3" fill="none" />
      <path d={line} stroke="var(--blue)" stroke-width="2" fill="none" stroke-linejoin="round" />
      {outside.map((s) => (
        <circle key={s.t} cx={x(s.t + 0.5)} cy={y(s.bpm!)} r="1.8" fill="var(--red)" />
      ))}
    </svg>
  );
}

/** Mean deviation per performance (one point each), with the ±T/2 "stable" band. */
export function TrendChart({ perfs, toleranceBpm }: { perfs: readonly Performance[]; toleranceBpm: number }) {
  const summary = trendChartSummary(perfs);
  const points = perfs.filter((p) => p.stats?.meanDeviation != null);
  if (!points.length) return <p class="muted">Nessuna esecuzione misurata.</p>;
  const devs = points.map((p) => p.stats!.meanDeviation!);
  const lim = Math.max(toleranceBpm, ...devs.map(Math.abs)) * 1.15;
  const x = points.length === 1 ? () => (PAD.left + W - PAD.right) / 2 : (i: number) => scale(0, points.length - 1, PAD.left + 6, W - PAD.right - 6)(i);
  const y = scale(-lim, lim, H - PAD.bottom, PAD.top);
  const half = toleranceBpm / 2;
  const yTicks = ticks(-lim, lim, tickStep(2 * lim, [0.5, 1, 2, 5, 10, 20], 6));
  const colour = (d: number) => (Math.abs(d) <= half ? 'var(--green)' : Math.abs(d) <= toleranceBpm ? 'var(--yellow)' : 'var(--red)');
  return (
    <svg class="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary}>
      <title>{summary}</title>
      {yTicks.map((v) => (
        <g key={`y${v}`}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} stroke="var(--border)" stroke-width="1" />
          <text x={PAD.left - 4} y={y(v) + 3} text-anchor="end">
            {v > 0 ? `+${v}` : v}
          </text>
        </g>
      ))}
      <rect x={PAD.left} width={W - PAD.left - PAD.right} y={y(half)} height={y(-half) - y(half)} fill="var(--green)" fill-opacity="0.15" />
      <line x1={PAD.left} x2={W - PAD.right} y1={y(0)} y2={y(0)} stroke="var(--green)" stroke-dasharray="4 3" />
      <polyline points={devs.map((d, i) => `${f(x(i))},${f(y(d))}`).join(' ')} stroke="var(--blue)" stroke-width="2" fill="none" />
      {devs.map((d, i) => (
        <circle key={points[i].id} cx={x(i)} cy={y(d)} r="3.5" fill={colour(d)} />
      ))}
      <text x={PAD.left} y={H - 6}>
        {fmtDate(points[0].startedAt)}
      </text>
      {points.length > 1 && (
        <text x={W - PAD.right} y={H - 6} text-anchor="end">
          {fmtDate(points[points.length - 1].startedAt)}
        </text>
      )}
    </svg>
  );
}
