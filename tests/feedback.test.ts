import { describe, expect, it } from 'vitest';
import { classifyTempo, formatBpm, formatDelta, SessionStats } from '../src/engine';

describe('tempo-feedback: scarto e colori', () => {
  const base = { targetBpm: 120, toleranceBpm: 2 };

  it('in tempo: 121,5 con confidenza media → verde', () => {
    const f = classifyTempo({ ...base, detectedBpm: 121.5, level: 'medium' });
    expect(f.color).toBe('green');
    expect(f.label).toBe('In tempo');
  });

  it('troppo veloce: 125 con confidenza alta → rosso, "+5,0"', () => {
    const f = classifyTempo({ ...base, detectedBpm: 125, level: 'high' });
    expect(f.color).toBe('red');
    expect(f.label).toBe('Troppo veloce');
    expect(formatDelta(f.delta!)).toBe('+5,0');
  });

  it('leggermente lento: 117 → giallo, "Troppo lento"', () => {
    const f = classifyTempo({ ...base, detectedBpm: 117, level: 'high' });
    expect(f.color).toBe('yellow');
    expect(f.label).toBe('Troppo lento');
  });

  it('confini: |scarto| = T è verde, |scarto| = 2T è giallo', () => {
    expect(classifyTempo({ ...base, detectedBpm: 122, level: 'high' }).color).toBe('green');
    expect(classifyTempo({ ...base, detectedBpm: 116, level: 'high' }).color).toBe('yellow');
    expect(classifyTempo({ ...base, detectedBpm: 115.9, level: 'high' }).color).toBe('red');
  });

  it('confidenza bassa → grigio, stima non affidabile', () => {
    const f = classifyTempo({ ...base, detectedBpm: 120, level: 'low' });
    expect(f.color).toBe('gray');
    expect(f.label).toBe('Stima non affidabile');
  });

  it('nessuna stima → grigio', () => {
    const f = classifyTempo({ ...base, detectedBpm: null, level: 'low' });
    expect(f.color).toBe('gray');
    expect(f.delta).toBeNull();
  });

  it('formattazione italiana', () => {
    expect(formatDelta(-2.04)).toBe('-2,0');
    expect(formatDelta(-0.01)).toBe('0,0');
    expect(formatBpm(128.46)).toBe('128,5');
  });
});

describe('tempo-feedback: media provvisoria', () => {
  it('119, 120, 121 → media 120,0, dev. std 0,8', () => {
    const s = new SessionStats();
    for (const bpm of [119, 120, 121]) s.add(bpm, 'high');
    expect(s.count).toBe(3);
    expect(s.mean).toBeCloseTo(120, 10);
    expect(formatBpm(s.std!)).toBe('0,8');
  });

  it('esclude le stime a confidenza bassa', () => {
    const s = new SessionStats();
    s.add(120, 'medium');
    expect(s.add(150, 'low')).toBe(false);
    expect(s.add(null, 'high')).toBe(false);
    expect(s.count).toBe(1);
    expect(s.mean).toBe(120);
  });

  it('azzeramento', () => {
    const s = new SessionStats();
    s.add(120, 'high');
    s.reset();
    expect(s.count).toBe(0);
    expect(s.mean).toBeNull();
    expect(s.std).toBeNull();
  });
});
