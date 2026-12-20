import { describe, expect, it } from 'vitest';
import { initAppData } from '../src/data/app-data';
import { MemoryDatabase } from '../src/data/db';
import { emptySong } from '../src/domain/song';
import type { PerformanceSample } from '../src/domain/types';
import { backupFileName, BackupError, createBackup, describeImport, importBackup, parseBackup } from '../src/portability/backup';
import { BOM, csvNumber, detectSeparator, parseCsv, toCsv } from '../src/portability/csv';
import { parseSongsCsv, performancesCsv, samplesCsv, songsCsv } from '../src/portability/tables';
import { performanceStats } from '../src/stats/performance';

const newData = () => initAppData(new MemoryDatabase(), undefined, undefined);

describe('data-portability: CSV', () => {
  it('separatore ;, virgola decimale, BOM, CRLF, escaping RFC 4180', () => {
    const csv = toCsv([
      ['a', 'b', 'c'],
      [120.25, 'Rock; "duro"', null],
      ['riga\nnuova', -0.004, '=1+1'],
    ]);
    expect(csv.startsWith(BOM)).toBe(true);
    expect(csv).toBe(BOM + 'a;b;c\r\n120,25;"Rock; ""duro""";\r\n"riga\nnuova";0;\'=1+1\r\n');
  });

  it('lettura con separatore automatico, campi tra virgolette su più righe e numeri di riga', () => {
    expect(detectSeparator('titolo;bpm\nA;120')).toBe(';');
    expect(detectSeparator('titolo,bpm\nA,120')).toBe(',');
    const rows = parseCsv('\uFEFFtitolo;note\r\n"A; B";"x\ny"\r\n\r\nC;""""\r\n');
    expect(rows).toEqual([
      { line: 1, cells: ['titolo', 'note'] },
      { line: 2, cells: ['A; B', 'x\ny'] },
      { line: 5, cells: ['C', '"'] },
    ]);
  });

  it('andata e ritorno del repertorio', async () => {
    const d = await newData();
    await d.songs.save({ ...emptySong(), title: 'Bella; "ciao"', artist: 'Trad', bpm: 128.5, sections: [{ id: 'x', name: 'Strofa', bpm: 90 }] });
    const csv = songsCsv(await d.songs.list());
    expect(csv).toContain('"Bella; ""ciao""";Trad;128,5;4/4;;;Strofa 90;');
    const back = parseSongsCsv(csv, []);
    expect(back.errors).toEqual([]);
    expect(back.songs[0]).toMatchObject({ title: 'Bella; "ciao"', artist: 'Trad', bpm: 128.5 });
  });

  it('esecuzioni e campioni: una colonna per metrica, decimali con la virgola', async () => {
    const d = await newData();
    const ses = await d.sessions.save({ kind: 'gig', title: 'Live; Roma', setlistId: null, startedAt: 0, endedAt: 1, notes: '' });
    const samples: PerformanceSample[] = [99, 101, 103, 105].map((bpm, t) => ({ t, bpm, level: 'high', target: 100, section: 0 }));
    await d.performances.save({ sessionId: ses.id, songId: null, songTitle: 'A', toleranceBpm: 2, startedAt: Date.UTC(2026, 11, 20, 20), endedAt: 0, status: 'complete', samples, stats: performanceStats(samples, 2) });
    const csv = performancesCsv(await d.performances.list(), await d.sessions.list());
    const rows = parseCsv(csv);
    expect(rows[0].cells).toHaveLength(14);
    const row = Object.fromEntries(rows[0].cells.map((h, i) => [h, rows[1].cells[i]]));
    expect(row).toMatchObject({ tipo_sessione: 'Concerto', sessione: 'Live; Roma', brano: 'A', target: '100', bpm_medio: '102', scarto_medio: '2', scarto_medio_assoluto: '2,5', in_tolleranza_pct: '50', campioni_validi_pct: '100' });
    expect(row.dev_std).toBe(csvNumber(Math.sqrt(5)));
    const s = parseCsv(samplesCsv(await d.performances.list()));
    expect(s).toHaveLength(5);
    expect(s[1].cells.slice(1)).toEqual(['A', '0', '99', 'alta', '100', '1']);
  });
});

describe('data-portability: importazione del repertorio', () => {
  it('10 righe, una con BPM non numerico e una già presente → 8 aggiunti', () => {
    const lines = ['titolo,artista,bpm,metro,tonalità'];
    for (let i = 1; i <= 8; i++) lines.push(`Brano ${i},Band,${100 + i},4/4,Do`);
    lines.push('Rotto,Band,veloce,4/4,');
    lines.push('esistente,BAND,120,,');
    const r = parseSongsCsv(lines.join('\n'), [{ title: 'Esistente', artist: 'Band' }]);
    expect(r.songs).toHaveLength(8);
    expect(r.songs[0]).toMatchObject({ title: 'Brano 1', artist: 'Band', bpm: 101, key: 'Do' });
    expect(r.errors).toEqual([{ line: 10, message: 'BPM non valido ("veloce")' }]);
    expect(r.duplicates).toEqual([{ line: 11, title: 'esistente' }]);
  });

  it('BPM con la virgola, metro non valido, intestazione mancante', () => {
    const r = parseSongsCsv('titolo;bpm;metro\nA;128,5;\nB;120;9/9\n;100;', []);
    expect(r.songs.map((s) => s.bpm)).toEqual([128.5]);
    expect(r.errors.map((e) => e.line)).toEqual([3, 4]);
    expect(parseSongsCsv('nome;velocita\nA;1', []).errors[0].message).toContain('titolo');
  });
});

describe('data-portability: backup JSON', () => {
  it('esportazione: formato, versione, 12 brani e 3 sessioni, nome file datato', async () => {
    const d = await newData();
    for (let i = 0; i < 12; i++) await d.songs.save({ ...emptySong(), title: `S${i}` });
    for (let i = 0; i < 3; i++) await d.sessions.save({ kind: 'rehearsal', title: '', setlistId: null, startedAt: i, endedAt: null, notes: '' });
    const b = await createBackup(d);
    expect(b.format).toBe('beat4band-backup');
    expect(b.version).toBe(1);
    expect(b.songs).toHaveLength(12);
    expect(b.sessions).toHaveLength(3);
    expect(backupFileName(new Date(2026, 11, 20).getTime())).toBe('beat4band-backup-2026-12-20.json');
  });

  it('andata e ritorno su un dispositivo vuoto', async () => {
    const a = await newData();
    const song = await a.songs.save({ ...emptySong(), title: 'A' });
    await a.setlists.save({ name: 'L', date: null, venue: '', notes: '', items: [{ id: 'i', songId: song.id }] });
    const b = await newData();
    const report = await importBackup(b, parseBackup(JSON.stringify(await createBackup(a))));
    expect(report.songs).toEqual({ added: 1, updated: 0, unchanged: 0 });
    expect((await b.setlists.list())[0].items[0].songId).toBe(song.id);
    expect(describeImport(report)).toBe('Brani: 1 aggiunto, 0 aggiornati, 0 invariati. Scalette: 1 aggiunta, 0 aggiornate, 0 invariate.');
  });

  it('unione: un brano aggiornato e uno nuovo → 1 aggiunto e 1 aggiornato', async () => {
    const phone = await newData();
    const shared = await phone.songs.save({ ...emptySong(), title: 'Vecchio' });
    await phone.songs.save({ ...emptySong(), title: 'Solo qui' });
    const backup = await createBackup(phone);
    backup.songs = [
      { ...shared, title: 'Nuovo titolo', updatedAt: shared.updatedAt + 1000 },
      { ...shared, id: 'other', title: 'Nuovo brano' },
    ];
    const report = await importBackup(phone, parseBackup(JSON.stringify(backup)));
    expect(report.songs).toEqual({ added: 1, updated: 1, unchanged: 0 });
    expect((await phone.songs.get(shared.id))?.title).toBe('Nuovo titolo');
    expect(await phone.songs.list()).toHaveLength(3);
  });

  it('eliminazione propagata', async () => {
    const d = await newData();
    const song = await d.songs.save({ ...emptySong(), title: 'Da eliminare' });
    const backup = await createBackup(d);
    backup.songs = [{ ...song, deletedAt: song.updatedAt + 5, updatedAt: song.updatedAt + 5 }];
    await importBackup(d, parseBackup(JSON.stringify(backup)));
    expect(await d.songs.list()).toHaveLength(0);
  });

  it('file non valido: errore e nessuna modifica', async () => {
    const d = await newData();
    await d.songs.save({ ...emptySong(), title: 'Intatto' });
    const good = await createBackup(d);
    const bad = [
      'non json',
      JSON.stringify({ format: 'altra-app', version: 1 }),
      JSON.stringify({ ...good, version: 2 }),
      JSON.stringify({ ...good, songs: [{ ...good.songs[0], bpm: 'veloce' }] }),
      JSON.stringify({ ...good, sessions: undefined }),
      JSON.stringify({ ...good, songs: [good.songs[0], good.songs[0]] }),
    ];
    for (const text of bad) expect(() => parseBackup(text)).toThrow(BackupError);
    expect(() => parseBackup(JSON.stringify({ ...good, version: 2 }))).toThrow(/più recente/);
    expect((await d.songs.list()).map((s) => s.title)).toEqual(['Intatto']);
  });
});
