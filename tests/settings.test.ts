import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, loadSettings, normalizeTarget, normalizeTolerance, saveSettings } from '../src/ui/settings';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

describe('tempo-feedback: BPM target', () => {
  it('limita a 30–300 e arrotonda a un decimale', () => {
    expect(normalizeTarget(12)).toBe(30);
    expect(normalizeTarget(999)).toBe(300);
    expect(normalizeTarget(128.46)).toBe(128.5);
    expect(normalizeTarget(Number.NaN)).toBeNull();
  });

  it('tolleranza non valida → default', () => {
    expect(normalizeTolerance(3)).toBe(3);
    expect(normalizeTolerance(7)).toBe(DEFAULT_SETTINGS.toleranceBpm);
  });

  it('persistenza: il target 96 sopravvive al ricaricamento', () => {
    const storage = memoryStorage();
    saveSettings({ targetBpm: 96, toleranceBpm: 3 }, storage);
    expect(loadSettings(storage)).toEqual({ targetBpm: 96, toleranceBpm: 3 });
  });

  it('dati salvati corrotti → default', () => {
    const storage = memoryStorage();
    storage.setItem('beat4band.settings.v1', '{not json');
    expect(loadSettings(storage)).toEqual(DEFAULT_SETTINGS);
  });
});
