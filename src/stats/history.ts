import type { Performance, PerformanceSample, Session, Song } from '../domain/types';
import { isValidSample } from './performance';

/** Performances considered for song statistics and trend. */
export const SONG_WINDOW = 10;
/** Minimum performances for a trend. */
export const TREND_MIN = 3;
/** Minimum performances for a song to enter the overview ranking. */
export const RANKING_MIN = 2;
export const RANKING_SIZE = 5;
export const OVERVIEW_DAYS = 30;

export type Trend = 'faster' | 'slower' | 'stable' | 'insufficient';
export const TREND_LABEL: Record<Trend, string> = {
  faster: 'tende ad accelerare',
  slower: 'tende a rallentare',
  stable: 'stabile',
  insufficient: 'dati insufficienti',
};

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Complete performances with usable metrics, oldest first. */
export function measuredPerformances(perfs: readonly Performance[]): Performance[] {
  return perfs.filter((p) => p.status === 'complete' && p.stats?.meanDeviation != null).sort((a, b) => a.startedAt - b.startedAt);
}

export interface SongStats {
  /** All complete performances of the song with metrics. */
  count: number;
  /** The last (up to) 10, oldest first: one trend chart point each. */
  recent: Performance[];
  /** Mean of the per-performance signed deviations over `recent`. */
  meanDeviation: number | null;
  meanAbsDeviation: number | null;
  /** Mean of the per-performance shares in tolerance over `recent`. */
  inTolerance: number | null;
  trend: Trend;
}

/** Statistics of one song over its last performances; `toleranceBpm` = effective tolerance T. */
export function songStats(perfs: readonly Performance[], toleranceBpm: number): SongStats {
  const measured = measuredPerformances(perfs);
  const recent = measured.slice(-SONG_WINDOW);
  if (!recent.length) return { count: 0, recent, meanDeviation: null, meanAbsDeviation: null, inTolerance: null, trend: 'insufficient' };
  const meanDeviation = mean(recent.map((p) => p.stats!.meanDeviation!));
  const half = toleranceBpm / 2;
  const trend: Trend = recent.length < TREND_MIN ? 'insufficient' : meanDeviation > half ? 'faster' : meanDeviation < -half ? 'slower' : 'stable';
  return {
    count: measured.length,
    recent,
    meanDeviation,
    meanAbsDeviation: mean(recent.map((p) => p.stats!.meanAbsDeviation!)),
    inTolerance: mean(recent.map((p) => p.stats!.inTolerance ?? 0)),
    trend,
  };
}

/** Share of valid samples in tolerance across several performances (weighted by valid samples). */
export function pooledInTolerance(perfs: readonly Performance[]): number | null {
  let valid = 0;
  let inside = 0;
  for (const p of perfs) {
    const st = p.stats;
    if (!st || st.inTolerance === null || !st.validSamples) continue;
    valid += st.validSamples;
    inside += st.inTolerance * st.validSamples;
  }
  return valid ? inside / valid : null;
}

/** Signed mean deviation across several performances (weighted by valid samples). */
export function pooledDeviation(perfs: readonly Performance[]): number | null {
  let valid = 0;
  let sum = 0;
  for (const p of perfs) {
    const st = p.stats;
    if (!st || st.meanDeviation === null || !st.validSamples) continue;
    valid += st.validSamples;
    sum += st.meanDeviation * st.validSamples;
  }
  return valid ? sum / valid : null;
}

export interface RankedSong {
  songId: string;
  title: string;
  count: number;
  meanAbsDeviation: number;
  meanDeviation: number;
}

export interface Overview {
  sessions: number;
  /** Seconds of recorded performances in the period. */
  playedSeconds: number;
  meanDeviation: number | null;
  inTolerance: number | null;
  /** Songs with the highest mean absolute deviation (≥ 2 performances), descending. */
  ranking: RankedSong[];
}

/** Band overview: last 30 days activity and the songs that drift the most. */
export function overview(sessions: readonly Session[], perfs: readonly Performance[], songs: readonly Song[], now: number): Overview {
  const since = now - OVERVIEW_DAYS * 86_400_000;
  const recentPerfs = perfs.filter((p) => p.status === 'complete' && p.startedAt >= since);
  const bySong = new Map<string, Performance[]>();
  for (const p of perfs) {
    if (!p.songId) continue;
    const list = bySong.get(p.songId) ?? [];
    list.push(p);
    bySong.set(p.songId, list);
  }
  const titles = new Map(songs.map((s) => [s.id, s.title]));
  const ranking: RankedSong[] = [];
  for (const [songId, list] of bySong) {
    const st = songStats(list, 0);
    if (st.count < RANKING_MIN || st.meanAbsDeviation === null) continue;
    const last = st.recent[st.recent.length - 1];
    ranking.push({ songId, title: titles.get(songId) ?? last.songTitle, count: st.count, meanAbsDeviation: st.meanAbsDeviation, meanDeviation: st.meanDeviation! });
  }
  ranking.sort((a, b) => b.meanAbsDeviation - a.meanAbsDeviation);
  return {
    sessions: sessions.filter((s) => s.startedAt >= since).length,
    playedSeconds: recentPerfs.reduce((sum, p) => sum + (p.stats?.durationSec ?? (p.endedAt - p.startedAt) / 1000), 0),
    meanDeviation: pooledDeviation(recentPerfs),
    inTolerance: pooledInTolerance(recentPerfs),
    ranking: ranking.slice(0, RANKING_SIZE),
  };
}

const num1 = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 1 });
const signed = (n: number) => {
  const r = Math.round(n * 10) / 10;
  return (r > 0 ? '+' : '') + num1.format(r === 0 ? 0 : r);
};

/** Text alternative of the BPM-over-time chart. */
export function bpmChartSummary(samples: readonly PerformanceSample[]): string {
  const valid = samples.filter(isValidSample);
  const targets: number[] = [];
  for (const s of samples) if (targets[targets.length - 1] !== s.target) targets.push(s.target);
  const target = `target ${targets.map((t) => num1.format(t)).join(' → ')}`;
  if (!valid.length) return `Nessuna stima affidabile, ${target}`;
  const bpms = valid.map((s) => s.bpm!);
  return `BPM da ${num1.format(Math.min(...bpms))} a ${num1.format(Math.max(...bpms))}, media ${num1.format(mean(bpms))}, ${target}`;
}

/** Text alternative of the per-song trend chart. */
export function trendChartSummary(perfs: readonly Performance[]): string {
  const devs = perfs.map((p) => p.stats?.meanDeviation).filter((d): d is number => d != null);
  if (!devs.length) return 'Nessuna esecuzione misurata';
  return `${devs.length} esecuzioni, scarto medio da ${signed(Math.min(...devs))} a ${signed(Math.max(...devs))} BPM, ultima ${signed(devs[devs.length - 1])}`;
}
