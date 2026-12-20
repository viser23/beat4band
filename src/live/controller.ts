import type { PerformanceSample } from '../domain/types';
import type { TempoEstimate } from '../engine/types';

export type LiveMode = 'free' | 'song' | 'setlist';
export type LivePhase = 'waiting' | 'playing' | 'completed';

/** A song as seen by the live logic (a setlist entry, a single song, or free mode). */
export interface LiveSong {
  songId: string | null;
  title: string;
  bpm: number;
  sections: { name: string; bpm: number }[];
  /** Song-specific tolerance; null = default. */
  toleranceBpm: number | null;
}

export interface LiveOptions {
  /** Seconds without reliable estimates that end a performance. */
  gapSeconds: number;
  autoAdvance: boolean;
  defaultToleranceBpm: number;
  /** Performances with fewer reliable seconds are discarded. */
  minPerformanceSeconds: number;
  /** Song suggestions are only made this long into a performance. */
  suggestionWindowSeconds: number;
  /** Seconds the tempo must stay closer to the next section to advance. */
  sectionHoldSeconds: number;
  /** Max seconds of pre-start signal included in a performance. */
  preRollSeconds: number;
}

export const DEFAULT_LIVE_OPTIONS: LiveOptions = {
  gapSeconds: 6,
  autoAdvance: true,
  defaultToleranceBpm: 2,
  minPerformanceSeconds: 15,
  suggestionWindowSeconds: 20,
  sectionHoldSeconds: 4,
  preRollSeconds: 10,
};

/** Relative deviation from the expected song above which a suggestion is considered. */
export const SUGGEST_OFF_RATIO = 0.08;
/** Relative distance to another song's tempo within which it is suggested. */
export const SUGGEST_MATCH_RATIO = 0.03;
/** Consecutive sections closer than this (BPM) are not auto-advanced. */
export const SECTION_MIN_GAP_BPM = 3;
/** Margin (BPM) by which the next section must be closer. */
const SECTION_MARGIN_BPM = 1;

export interface ActivePerformance {
  /** Local sequence number, unique within the controller. */
  seq: number;
  song: LiveSong;
  queueIndex: number;
  /** Engine time (s) of the performance start. */
  startTime: number;
  lastReliableTime: number;
  samples: PerformanceSample[];
  /** Reached the minimum duration (it will be kept). */
  confirmed: boolean;
}

export interface Suggestion {
  queueIndex: number;
  title: string;
  bpm: number;
}

export type LiveEvent =
  | { type: 'start'; perf: ActivePerformance }
  | { type: 'sample'; perf: ActivePerformance; sample: PerformanceSample }
  | { type: 'confirmed'; perf: ActivePerformance }
  | { type: 'reassigned'; perf: ActivePerformance }
  | { type: 'end'; perf: ActivePerformance; discarded: boolean };

export interface LiveSnapshot {
  mode: LiveMode;
  phase: LivePhase;
  queue: (LiveSong | null)[];
  index: number;
  current: LiveSong | null;
  next: LiveSong | null;
  sectionIndex: number;
  targetBpm: number;
  /** Target without the temporary ±1 override. */
  baseTargetBpm: number;
  overridden: boolean;
  toleranceBpm: number;
  suggestion: Suggestion | null;
  played: number[];
  /** Seconds since the current performance started (null when waiting). */
  elapsed: number | null;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * Distance (BPM) between a reading and a section tempo, allowing the section
 * at half or double speed. The engine folds its reading towards the current
 * target, so a section twice as fast (63 → 150) is read at half speed (75)
 * until it becomes the target.
 */
const octaveDistance = (bpm: number, section: number) =>
  Math.min(Math.abs(bpm - section), Math.abs(bpm - section / 2), Math.abs(bpm - section * 2));

const isReliable = (e: TempoEstimate) => e.status === 'tracking' && e.bpm !== null && e.level !== 'low';

/**
 * Pure live-performance state machine. Feed it engine estimates and user
 * commands; it tracks the current song/section and emits performance events.
 * No DOM, storage or clock dependency: time comes from the estimates.
 */
export class LiveController {
  private index: number;
  private phase: LivePhase = 'waiting';
  private sectionIndex = 0;
  private override: number | null = null;
  private suggestion: Suggestion | null = null;
  private readonly played = new Set<number>();
  private perf: ActivePerformance | null = null;
  private seq = 0;
  private lastTime = 0;
  private preRoll: TempoEstimate[] = [];
  private lastSampleSecond = -1;
  private closerSince: number | null = null;

  constructor(
    readonly mode: LiveMode,
    private readonly queue: (LiveSong | null)[],
    private options: LiveOptions,
    private readonly emit: (event: LiveEvent) => void = () => {},
  ) {
    const first = this.findAvailable(0, 1);
    this.index = first ?? 0;
    if (first === null) this.phase = 'completed';
  }

  setOptions(patch: Partial<LiveOptions>): void {
    this.options = { ...this.options, ...patch };
  }

  /** Free mode: the manual target changed. */
  setFreeTarget(bpm: number): void {
    if (this.mode === 'free' && this.queue[0]) this.queue[0] = { ...this.queue[0], bpm };
  }

  snapshot(): LiveSnapshot {
    const current = this.phase === 'completed' ? null : this.queue[this.index];
    const nextIndex = this.findAvailable(this.index + 1, 1);
    const base = this.baseTarget();
    return {
      mode: this.mode,
      phase: this.phase,
      queue: this.queue,
      index: this.index,
      current,
      next: this.mode === 'setlist' && nextIndex !== null && this.phase !== 'completed' ? this.queue[nextIndex] : null,
      sectionIndex: this.sectionIndex,
      targetBpm: this.override ?? base,
      baseTargetBpm: base,
      overridden: this.override !== null,
      toleranceBpm: current?.toleranceBpm ?? this.options.defaultToleranceBpm,
      suggestion: this.suggestion,
      played: [...this.played].sort((a, b) => a - b),
      elapsed: this.perf ? this.lastTime - this.perf.startTime : null,
    };
  }

  // ---------- estimates ----------

  handle(e: TempoEstimate): void {
    this.lastTime = e.time;
    if (this.phase === 'completed') return;
    const reliable = isReliable(e);

    if (this.phase === 'waiting') {
      if (!reliable) {
        if (e.status === 'weak-signal') this.preRoll = [];
        else this.preRoll.push(e);
        this.preRoll = this.preRoll.filter((x) => x.time >= e.time - this.options.preRollSeconds);
        return;
      }
      this.startPerformance(e);
      return;
    }

    const perf = this.perf!;
    this.sample(e);
    if (reliable) {
      perf.lastReliableTime = e.time;
      this.trackSection(e.bpm!, e.time);
    } else {
      this.closerSince = null;
    }
    if (!perf.confirmed && this.reliableSeconds(perf) >= this.options.minPerformanceSeconds) {
      perf.confirmed = true;
      this.emit({ type: 'confirmed', perf });
    }
    if (this.mode === 'setlist' && e.time - perf.startTime <= this.options.suggestionWindowSeconds) this.updateSuggestion();
    if (e.time - perf.lastReliableTime >= this.options.gapSeconds) this.endPerformance(true);
  }

  /** The audio stopped: close the running performance. */
  audioStopped(): void {
    if (this.phase === 'playing') this.endPerformance(true);
    this.preRoll = [];
  }

  // ---------- commands ----------

  next(): void {
    this.endIfPlaying();
    const i = this.findAvailable(this.index + 1, 1);
    if (i === null) this.phase = this.mode === 'setlist' ? 'completed' : this.phase;
    else this.moveTo(i);
  }

  previous(): void {
    this.endIfPlaying();
    const from = this.phase === 'completed' ? this.queue.length - 1 : this.index - 1;
    const i = this.findAvailable(from, -1);
    if (i !== null) this.moveTo(i);
  }

  select(queueIndex: number): void {
    if (!this.queue[queueIndex]) return;
    this.endIfPlaying();
    this.moveTo(queueIndex);
  }

  selectSection(sectionIndex: number): void {
    const song = this.queue[this.index];
    if (!song || sectionIndex < 0 || sectionIndex >= song.sections.length) return;
    this.sectionIndex = sectionIndex;
    this.closerSince = null;
    this.override = null;
  }

  /** Temporary target change for the current performance (±1 buttons). */
  adjustTarget(delta: number): void {
    this.override = Math.round(((this.override ?? this.baseTarget()) + delta) * 10) / 10;
  }

  clearOverride(): void {
    this.override = null;
  }

  acceptSuggestion(): void {
    const s = this.suggestion;
    if (!s) return;
    this.suggestion = null;
    this.index = s.queueIndex;
    this.sectionIndex = 0;
    this.override = null;
    const perf = this.perf;
    if (perf) {
      perf.song = this.queue[s.queueIndex]!;
      perf.queueIndex = s.queueIndex;
      const target = this.baseTarget();
      for (const sample of perf.samples) {
        sample.target = target;
        sample.section = 0;
      }
      this.emit({ type: 'reassigned', perf });
    }
  }

  dismissSuggestion(): void {
    this.suggestion = null;
  }

  // ---------- internals ----------

  private baseTarget(): number {
    const song = this.queue[this.index];
    if (!song) return 0;
    return song.sections.length ? song.sections[Math.min(this.sectionIndex, song.sections.length - 1)].bpm : song.bpm;
  }

  private findAvailable(from: number, step: 1 | -1): number | null {
    for (let i = from; i >= 0 && i < this.queue.length; i += step) if (this.queue[i]) return i;
    return null;
  }

  private moveTo(i: number): void {
    this.index = i;
    this.phase = 'waiting';
    this.sectionIndex = 0;
    this.override = null;
    this.suggestion = null;
    this.closerSince = null;
    this.preRoll = [];
  }

  private endIfPlaying(): void {
    if (this.phase === 'playing') this.endPerformance(false);
  }

  private startPerformance(e: TempoEstimate): void {
    const song = this.queue[this.index]!;
    const earliest = this.preRoll.length ? this.preRoll[0].time : e.time;
    const startTime = Math.max(earliest, e.time - this.options.preRollSeconds);
    this.perf = { seq: ++this.seq, song, queueIndex: this.index, startTime, lastReliableTime: e.time, samples: [], confirmed: false };
    this.phase = 'playing';
    this.sectionIndex = 0;
    this.lastSampleSecond = -1;
    this.suggestion = null;
    this.emit({ type: 'start', perf: this.perf });
    for (const x of this.preRoll) if (x.time >= startTime) this.sample(x);
    this.preRoll = [];
    this.handle(e);
  }

  private sample(e: TempoEstimate): void {
    const perf = this.perf!;
    const second = Math.floor(e.time - perf.startTime);
    if (second <= this.lastSampleSecond) return;
    this.lastSampleSecond = second;
    const sample: PerformanceSample = {
      t: second,
      bpm: e.status === 'tracking' ? e.bpm : null,
      level: e.status === 'tracking' ? e.level : 'low',
      target: this.override ?? this.baseTarget(),
      section: this.sectionIndex,
    };
    perf.samples.push(sample);
    this.emit({ type: 'sample', perf, sample });
  }

  private reliableSeconds(perf: ActivePerformance): number {
    return perf.samples.filter((s) => s.bpm !== null && s.level !== 'low').length;
  }

  private trackSection(bpm: number, time: number): void {
    const song = this.queue[this.index];
    if (!song || this.sectionIndex >= song.sections.length - 1) return;
    const cur = song.sections[this.sectionIndex].bpm;
    const nxt = song.sections[this.sectionIndex + 1].bpm;
    if (octaveDistance(nxt, cur) < SECTION_MIN_GAP_BPM || this.override !== null) return;
    if (octaveDistance(bpm, nxt) + SECTION_MARGIN_BPM < octaveDistance(bpm, cur)) {
      this.closerSince ??= time;
      if (time - this.closerSince >= this.options.sectionHoldSeconds) {
        this.sectionIndex++;
        this.closerSince = null;
      }
    } else {
      this.closerSince = null;
    }
  }

  private updateSuggestion(): void {
    const perf = this.perf!;
    const bpms = perf.samples.filter((s) => s.bpm !== null && s.level !== 'low').map((s) => s.bpm!);
    if (bpms.length < 3) return;
    const m = median(bpms);
    const expected = perf.song.sections.length ? perf.song.sections[0].bpm : perf.song.bpm;
    if (Math.abs(m - expected) / expected <= SUGGEST_OFF_RATIO) {
      this.suggestion = null;
      return;
    }
    let best: Suggestion | null = null;
    let bestDistance = Infinity;
    this.queue.forEach((song, i) => {
      if (!song || i === perf.queueIndex || this.played.has(i)) return;
      for (const bpm of [song.bpm, ...song.sections.map((s) => s.bpm)]) {
        const d = Math.abs(m - bpm) / bpm;
        if (d <= SUGGEST_MATCH_RATIO && d < bestDistance) {
          bestDistance = d;
          best = { queueIndex: i, title: song.title, bpm };
        }
      }
    });
    this.suggestion = best;
  }

  private endPerformance(allowAdvance: boolean): void {
    const perf = this.perf!;
    this.perf = null;
    const endOffset = perf.lastReliableTime - perf.startTime;
    perf.samples = perf.samples.filter((s) => s.t <= endOffset);
    const discarded = this.reliableSeconds(perf) < this.options.minPerformanceSeconds;
    this.phase = 'waiting';
    this.sectionIndex = 0;
    this.override = null;
    this.suggestion = null;
    this.closerSince = null;
    this.emit({ type: 'end', perf, discarded });
    if (discarded) return;
    this.played.add(perf.queueIndex);
    if (allowAdvance && this.mode === 'setlist' && this.options.autoAdvance) {
      const i = this.findAvailable(perf.queueIndex + 1, 1);
      if (i === null) this.phase = 'completed';
      else this.moveTo(i);
    }
  }
}
