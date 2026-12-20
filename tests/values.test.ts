import { describe, expect, it } from 'vitest';
import { normalizeBpm, parseDecimal } from '../src/domain/values';

describe('valori BPM', () => {
  it('limita a 30–300 e arrotonda a un decimale', () => {
    expect(normalizeBpm(12)).toBe(30);
    expect(normalizeBpm(999)).toBe(300);
    expect(normalizeBpm(128.46)).toBe(128.5);
    expect(normalizeBpm(Number.NaN)).toBeNull();
  });

  it('accetta virgola e punto decimali', () => {
    expect(parseDecimal('120,5')).toBe(120.5);
    expect(parseDecimal(' 96 ')).toBe(96);
    expect(parseDecimal('')).toBeNaN();
    expect(parseDecimal('abc')).toBeNaN();
  });
});
