import { useState } from 'preact/hooks';
import { BackupError, backupFileName, createBackup, describeImport, importBackup, parseBackup } from '../../portability/backup';
import { parseSongsCsv, performancesCsv, samplesCsv, songsCsv, type SongImport } from '../../portability/tables';
import { plural } from '../format';
import { data } from '../services/data';
import { CSV_TYPE, JSON_TYPE, shareFile } from '../services/share';
import { showToast } from '../services/toast';

type Message = { kind: 'ok' | 'error'; text: string; details?: string[] };

function FilePicker({ label, accept, onFile }: { label: string; accept: string; onFile: (file: File) => void }) {
  return (
    <label class="btn file-button">
      {label}
      <input
        type="file"
        accept={accept}
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = '';
          if (file) onFile(file);
        }}
      />
    </label>
  );
}

function importDetails(r: SongImport): string[] {
  return [...r.errors.map((e) => `Riga ${e.line}: ${e.message}`), ...r.duplicates.map((d) => `Riga ${d.line}: «${d.title}» è già nel repertorio, saltato`)];
}

/** "Dati" section of the settings: backup, CSV export and repertoire import. */
export function DataSection() {
  const [message, setMessage] = useState<Message | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (task: () => Promise<Message | null>) => {
    setBusy(true);
    try {
      setMessage(await task());
    } catch (e) {
      setMessage({ kind: 'error', text: e instanceof BackupError ? e.message : `Operazione non riuscita: ${(e as Error).message}` });
    } finally {
      setBusy(false);
    }
  };

  const share = async (name: string, content: string, type: string): Promise<Message | null> => {
    const outcome = await shareFile(name, content, type);
    if (outcome === 'downloaded') showToast(`File «${name}» scaricato`);
    return null;
  };

  const exportBackup = () =>
    run(async () => {
      const backup = await createBackup(data());
      return share(backupFileName(backup.exportedAt), JSON.stringify(backup), JSON_TYPE);
    });

  const exportCsv = (what: 'songs' | 'performances' | 'samples') =>
    run(async () => {
      const d = data();
      if (what === 'songs') return share('repertorio.csv', songsCsv(await d.songs.list()), CSV_TYPE);
      const perfs = await d.performances.list();
      if (what === 'performances') return share('esecuzioni.csv', performancesCsv(perfs, await d.sessions.list()), CSV_TYPE);
      return share('campioni.csv', samplesCsv(perfs), CSV_TYPE);
    });

  const importJson = (file: File) =>
    run(async () => {
      const backup = parseBackup(await file.text());
      const report = await importBackup(data(), backup);
      return { kind: 'ok', text: `Backup importato. ${describeImport(report)}` };
    });

  const importSongs = (file: File) =>
    run(async () => {
      const d = data();
      const result = parseSongsCsv(await file.text(), await d.songs.list());
      for (const song of result.songs) await d.songs.save(song);
      const added = result.songs.length;
      return {
        kind: added || !result.errors.length ? 'ok' : 'error',
        text: `${added === 1 ? '1 brano aggiunto' : `${added} brani aggiunti`}${result.errors.length ? `, ${plural(result.errors.length, 'riga non valida', 'righe non valide')}` : ''}${result.duplicates.length ? `, ${plural(result.duplicates.length, 'già presente', 'già presenti')}` : ''}.`,
        details: importDetails(result),
      };
    });

  return (
    <section class="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }} aria-busy={busy}>
      <h2>Dati</h2>
      <p class="muted small">Il backup contiene brani, scalette, sessioni ed esecuzioni. Importarlo unisce i dati: per ogni elemento vince la modifica più recente.</p>
      <div class="grid-2">
        <button type="button" disabled={busy} onClick={() => void exportBackup()}>
          Esporta backup
        </button>
        <FilePicker label="Importa backup" accept=".json,application/json" onFile={(f) => void importJson(f)} />
      </div>
      <h3 class="small muted">Esporta CSV (Excel)</h3>
      <div class="row wrap">
        <button type="button" disabled={busy} onClick={() => void exportCsv('songs')}>
          Repertorio
        </button>
        <button type="button" disabled={busy} onClick={() => void exportCsv('performances')}>
          Esecuzioni
        </button>
        <button type="button" disabled={busy} onClick={() => void exportCsv('samples')}>
          Campioni
        </button>
      </div>
      <FilePicker label="Importa repertorio da CSV" accept=".csv,text/csv" onFile={(f) => void importSongs(f)} />
      <p class="muted small">Il CSV deve avere un'intestazione con almeno le colonne «titolo» e «bpm» (facoltative: artista, metro, tonalita, note), separate da punto e virgola o virgola.</p>
      {message && (
        <div class={message.kind === 'error' ? 'error' : 'banner'} role="status" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
          <div>{message.text}</div>
          {message.details && message.details.length > 0 && (
            <ul class="small" style={{ margin: '0.25rem 0 0', paddingLeft: '1.1rem' }}>
              {message.details.slice(0, 20).map((d) => (
                <li key={d}>{d}</li>
              ))}
              {message.details.length > 20 && <li>…e altre {message.details.length - 20}</li>}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
