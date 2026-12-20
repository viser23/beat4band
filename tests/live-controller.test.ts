import { describe, expect, it } from 'vitest';
import type { ConfidenceLevel, EngineStatus, TempoEstimate } from '../src/engine';
import { DEFAULT_LIVE_OPTIONS, LiveController, type LiveEvent, type LiveMode, type LiveSong } from '../src/live/controller';

const song = (title: string, bpm: number, sections: number[] = [], toleranceBpm: number | null = null): LiveSong => ({
  songId: title,
  title,
  bpm,
  sections: sections.map((b, i) => ({ name: `S${i + 1}`, bpm: b })),
  toleranceBpm,
});

function est(time: number, bpm: number | null, level: ConfidenceLevel = 'high', status: EngineStatus = 'tracking'): TempoEstimate {
  return { time, status, bpm, rawBpm: bpm, confidence: level === 'high' ? 0.9 : level === 'medium' ? 0.5 : 0.1, level, salience: 0.5, stability: 1, rmsDb: -20 };
}

class Harness {
  events: LiveEvent[] = [];
  t = 0;
  ctrl: LiveController;
  constructor(mode: LiveMode, queue: (LiveSong | null)[], opts = {}) {
    this.ctrl = new LiveController(mode, queue, { ...DEFAULT_LIVE_OPTIONS, ...opts }, (e) => this.events.push(e));
  }
  /** Feeds estimates at 2 Hz for `seconds`. */
  feed(seconds: number, bpm: number | null, level: ConfidenceLevel = 'high', status: EngineStatus = 'tracking') {
    for (let i = 0; i < seconds * 2; i++) {
      this.t += 0.5;
      this.ctrl.handle(est(this.t, bpm, level, status));
    }
  }
  silence(seconds: number) {
    this.feed(seconds, null, 'low', 'weak-signal');
  }
  talk(seconds: number) {
    this.feed(seconds, 97, 'low');
  }
  ends() {
    return this.events.filter((e) => e.type === 'end') as Extract<LiveEvent, { type: 'end' }>[];
  }
  get s() {
    return this.ctrl.snapshot();
  }
}

describe('live-performance: target dal brano corrente', () => {
  it('scaletta [A 120, B 96]: A corrente con target 120, B successivo', () => {
    const h = new Harness('setlist', [song('A', 120), song('B', 96)]);
    expect(h.s.current?.title).toBe('A');
    expect(h.s.targetBpm).toBe(120);
    expect(h.s.next?.title).toBe('B');
  });

  it('tolleranza del brano o predefinita', () => {
    expect(new Harness('song', [song('A', 120, [], 3)], { defaultToleranceBpm: 2 }).s.toleranceBpm).toBe(3);
    expect(new Harness('song', [song('A', 120)], { defaultToleranceBpm: 2 }).s.toleranceBpm).toBe(2);
  });

  it('±1 temporaneo, azzerato al brano successivo', () => {
    const h = new Harness('setlist', [song('A', 120), song('B', 96)]);
    h.ctrl.adjustTarget(+1);
    expect(h.s.targetBpm).toBe(121);
    expect(h.s.overridden).toBe(true);
    h.ctrl.next();
    expect(h.s.targetBpm).toBe(96);
    expect(h.s.overridden).toBe(false);
  });
});

describe('live-performance: inizio e fine automatici', () => {
  it('brano di 3 minuti seguito da 8 s di parlato → esecuzione di circa 3 minuti', () => {
    const h = new Harness('setlist', [song('A', 120), song('B', 96)]);
    h.silence(3);
    h.feed(180, 120);
    h.talk(8);
    const [end] = h.ends();
    expect(end.discarded).toBe(false);
    const duration = end.perf.samples.at(-1)!.t + 1;
    expect(duration).toBeGreaterThanOrEqual(175);
    expect(duration).toBeLessThanOrEqual(185);
  });

  it('campioni a 1 Hz con target e livello', () => {
    const h = new Harness('song', [song('A', 120)]);
    h.feed(60, 121);
    h.talk(7);
    const [end] = h.ends();
    expect(end.perf.samples.length).toBeGreaterThanOrEqual(58);
    expect(end.perf.samples.length).toBeLessThanOrEqual(61);
    expect(end.perf.samples.every((s, i, a) => i === 0 || s.t === a[i - 1].t + 1)).toBe(true);
    expect(end.perf.samples[5]).toMatchObject({ bpm: 121, level: 'high', target: 120, section: 0 });
  });

  it('falso inizio: 8 s, pausa 10 s, ripartenza → frammento scartato, stesso brano', () => {
    const h = new Harness('setlist', [song('A', 120), song('B', 96)]);
    h.feed(8, 120);
    h.silence(10);
    expect(h.ends()).toHaveLength(1);
    expect(h.ends()[0].discarded).toBe(true);
    expect(h.s.current?.title).toBe('A');
    h.feed(30, 120);
    expect(h.s.phase).toBe('playing');
    expect(h.s.current?.title).toBe('A');
  });

  it('pausa tra brani configurabile (3 s)', () => {
    const h = new Harness('song', [song('A', 120)], { gapSeconds: 3 });
    h.feed(30, 120);
    h.talk(3.5);
    expect(h.ends()).toHaveLength(1);
  });

  it("include l'attacco (pre-roll) prima della prima stima affidabile", () => {
    const h = new Harness('song', [song('A', 120)]);
    h.silence(2);
    h.feed(4, null, 'low', 'warming-up');
    h.feed(30, 120);
    const start = h.events.find((e) => e.type === 'start')!;
    expect(start.perf.startTime).toBeCloseTo(2.5, 5);
  });

  it("l'arresto dell'audio chiude l'esecuzione in corso", () => {
    const h = new Harness('song', [song('A', 120)]);
    h.feed(40, 120);
    h.ctrl.audioStopped();
    expect(h.ends()).toHaveLength(1);
    expect(h.ends()[0].discarded).toBe(false);
    expect(h.s.phase).toBe('waiting');
  });

  it('evento "confirmed" una volta raggiunti 15 s affidabili', () => {
    const h = new Harness('song', [song('A', 120)]);
    h.feed(14, 120);
    expect(h.events.some((e) => e.type === 'confirmed')).toBe(false);
    h.feed(3, 120);
    expect(h.events.filter((e) => e.type === 'confirmed')).toHaveLength(1);
  });
});

describe('live-performance: passaggio al brano successivo', () => {
  it('fine di A → corrente B con target 96', () => {
    const h = new Harness('setlist', [song('A', 120), song('B', 96), song('C', 142)]);
    h.feed(60, 120);
    h.talk(8);
    expect(h.s.current?.title).toBe('B');
    expect(h.s.targetBpm).toBe(96);
    expect(h.s.played).toEqual([0]);
  });

  it('brano non disponibile saltato', () => {
    const h = new Harness('setlist', [song('A', 120), null, song('C', 142)]);
    h.feed(60, 120);
    h.talk(8);
    expect(h.s.current?.title).toBe('C');
  });

  it('avanzamento automatico disattivato: resta su A', () => {
    const h = new Harness('setlist', [song('A', 120), song('B', 96)], { autoAdvance: false });
    h.feed(60, 120);
    h.talk(8);
    expect(h.s.current?.title).toBe('A');
  });

  it('dopo l\'ultimo brano: scaletta completata', () => {
    const h = new Harness('setlist', [song('A', 120)]);
    h.feed(60, 120);
    h.talk(8);
    expect(h.s.phase).toBe('completed');
    expect(h.s.current).toBeNull();
  });

  it('Successivo durante l\'esecuzione chiude il brano e passa oltre', () => {
    const h = new Harness('setlist', [song('A', 120), song('B', 96)]);
    h.feed(40, 120);
    h.ctrl.next();
    expect(h.ends()).toHaveLength(1);
    expect(h.ends()[0].discarded).toBe(false);
    expect(h.s.current?.title).toBe('B');
    expect(h.s.phase).toBe('waiting');
    h.ctrl.previous();
    expect(h.s.current?.title).toBe('A');
  });
});

describe('live-performance: suggerimento del brano', () => {
  it('atteso B (96) ma si suona 140: suggerisce C (142); alla conferma riassegna', () => {
    const h = new Harness('setlist', [song('A', 120), song('B', 96), song('C', 142)]);
    h.ctrl.select(1);
    h.feed(10, 140);
    expect(h.s.suggestion).toMatchObject({ title: 'C', queueIndex: 2 });
    expect(h.s.current?.title).toBe('B');
    h.ctrl.acceptSuggestion();
    expect(h.s.current?.title).toBe('C');
    expect(h.s.targetBpm).toBe(142);
    const reassigned = h.events.find((e) => e.type === 'reassigned')!;
    expect(reassigned.perf.song.title).toBe('C');
    expect(reassigned.perf.samples.every((s) => s.target === 142)).toBe(true);
  });

  it('nessun suggerimento se il tempo è entro l\'8% dal brano atteso', () => {
    const h = new Harness('setlist', [song('A', 120), song('B', 128)]);
    h.feed(10, 128);
    expect(h.s.suggestion).toBeNull();
  });

  it('nessun suggerimento per brani già suonati', () => {
    const h = new Harness('setlist', [song('A', 120), song('B', 96)]);
    h.feed(60, 120);
    h.talk(8);
    h.feed(10, 120);
    expect(h.s.suggestion).toBeNull();
  });

  it('mai cambio automatico senza conferma', () => {
    const h = new Harness('setlist', [song('A', 120), song('B', 96), song('C', 142)]);
    h.ctrl.select(1);
    h.feed(40, 140);
    expect(h.s.current?.title).toBe('B');
  });
});

describe('live-performance: sezioni', () => {
  it('90 → 120: dopo 5 s a 120 la sezione diventa la seconda', () => {
    const h = new Harness('song', [song('A', 90, [90, 120])]);
    h.feed(20, 90);
    expect(h.s.sectionIndex).toBe(0);
    h.feed(5, 120);
    expect(h.s.sectionIndex).toBe(1);
    expect(h.s.targetBpm).toBe(120);
  });

  it('63 → 150: la sezione veloce letta a metà (75) fa avanzare', () => {
    // Con target 63 il motore riporta la parte a 150 come ~75 (stessa ottava del target).
    const h = new Harness('song', [song('A', 63, [63, 150])]);
    h.feed(20, 63);
    expect(h.s.sectionIndex).toBe(0);
    h.feed(5, 74.5);
    expect(h.s.sectionIndex).toBe(1);
    expect(h.s.targetBpm).toBe(150);
  });

  it('100 → 220: il finale letto a 110 fa avanzare', () => {
    const h = new Harness('song', [song('A', 100, [100, 220])]);
    h.feed(20, 100);
    expect(h.s.sectionIndex).toBe(0);
    h.feed(5, 110);
    expect(h.s.sectionIndex).toBe(1);
  });

  it('150 → 63: la sezione lenta letta al doppio (128) fa avanzare', () => {
    const h = new Harness('song', [song('A', 150, [150, 63])]);
    h.feed(20, 150);
    h.feed(5, 128);
    expect(h.s.sectionIndex).toBe(1);
  });

  it('niente avanzamento automatico tra sezioni a distanza di ottava (63 → 126)', () => {
    const h = new Harness('song', [song('A', 63, [63, 126])]);
    h.feed(20, 63);
    h.feed(10, 126);
    expect(h.s.sectionIndex).toBe(0);
  });

  it('niente avanzamento automatico se le sezioni differiscono meno di 3 BPM', () => {
    const h = new Harness('song', [song('A', 120, [120, 122])]);
    h.feed(20, 122);
    expect(h.s.sectionIndex).toBe(0);
  });

  it('selezione manuale della sezione', () => {
    const h = new Harness('song', [song('A', 90, [90, 120, 110])]);
    h.ctrl.selectSection(2);
    expect(h.s.targetBpm).toBe(110);
  });

  it('i campioni registrano target e sezione in vigore', () => {
    const h = new Harness('song', [song('A', 90, [90, 120])]);
    h.feed(20, 90);
    h.feed(20, 120);
    h.talk(8);
    const samples = h.ends()[0].perf.samples;
    expect(samples[3]).toMatchObject({ target: 90, section: 0 });
    expect(samples.at(-1)).toMatchObject({ target: 120, section: 1 });
  });
});

describe('live-performance: modalità libera', () => {
  it('il target segue quello manuale', () => {
    const h = new Harness('free', [{ songId: null, title: 'Ascolto libero', bpm: 100, sections: [], toleranceBpm: null }]);
    h.ctrl.setFreeTarget(104);
    expect(h.s.targetBpm).toBe(104);
    h.feed(30, 104);
    h.talk(8);
    expect(h.s.current?.title).toBe('Ascolto libero');
    expect(h.s.phase).toBe('waiting');
  });
});
