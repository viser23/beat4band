import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { Download, FileSpreadsheet, FileUp, Upload } from 'lucide-preact';
import { BackupError, backupFileName, createBackup, describeImport, importBackup, parseBackup } from '../../portability/backup';
import { parseSongsCsv, performancesCsv, samplesCsv, songsCsv, type SongImport } from '../../portability/tables';
import { plural } from '../format';
import { withFreshStats } from '../../stats/performance';
import { data } from '../services/data';
import { CSV_TYPE, JSON_TYPE, shareFile } from '../services/share';
import { showToast } from '../services/toast';

type Message = { kind: 'ok' | 'error'; text: string; details?: string[] };

function FileRow({ icon, title, sub, accept, onFile }: { icon: ComponentChildren; title: string; sub: string; accept: string; onFile: (file: File) => void }) {
  return (
    <label class="item file-button" style={{ cursor: 'pointer' }}>
      <span class="lead lead-icon" aria-hidden="true">
        {icon}
      </span>
      <span class="item-main">
        <span class="item-title">{title}</span>
        <span class="item-sub">{sub}</span>
      </span>
      <input
        type="file"
        accept={accept}
        aria-label={title}
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = '';
          if (file) onFile(file);
        }}
      />
    </label>
  );
}

function ActionRow({ icon, title, sub, disabled, onClick }: { icon: ComponentChildren; title: string; sub: string; disabled: boolean; onClick: () => void }) {
  return (
    <button type="button" class="item" disabled={disabled} onClick={onClick}>
      <span class="lead lead-icon" aria-hidden="true">
        {icon}
      </span>
      <span class="item-main">
        <span class="item-title">{title}</span>
        <span class="item-sub">{sub}</span>
      </span>
    </button>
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
      const perfs = (await d.performances.list()).map(withFreshStats);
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
    <section class="section" aria-busy={busy}>
      <h2 class="section-title">Dati</h2>
      <ul class="list">
        <li>
          <ActionRow icon={<Download size={22} />} title="Esporta backup" sub="Tutti i dati in un file, da conservare o passare a un altro telefono" disabled={busy} onClick={() => void exportBackup()} />
        </li>
        <li>
          <FileRow icon={<Upload size={22} />} title="Importa backup" sub="Unisce i dati: per ogni elemento vince la modifica più recente" accept=".json,application/json" onFile={(f) => void importJson(f)} />
        </li>
      </ul>
      {message && (
        <div class={`result${message.kind === 'error' ? ' bad' : ''}`} role="status">
          <div>{message.text}</div>
          {message.details && message.details.length > 0 && (
            <ul>
              {message.details.slice(0, 20).map((d) => (
                <li key={d}>{d}</li>
              ))}
              {message.details.length > 20 && <li>…e altre {message.details.length - 20}</li>}
            </ul>
          )}
        </div>
      )}
      <h3 class="section-title" style={{ marginTop: '0.75rem' }}>
        Fogli di calcolo (CSV)
      </h3>
      <ul class="list">
        <li>
          <ActionRow icon={<FileSpreadsheet size={22} />} title="Esporta il repertorio" sub="Titolo, artista, BPM, metro, sezioni" disabled={busy} onClick={() => void exportCsv('songs')} />
        </li>
        <li>
          <ActionRow icon={<FileSpreadsheet size={22} />} title="Esporta le esecuzioni" sub="Una riga per brano suonato, con le metriche" disabled={busy} onClick={() => void exportCsv('performances')} />
        </li>
        <li>
          <ActionRow icon={<FileSpreadsheet size={22} />} title="Esporta i campioni" sub="Un valore al secondo, per analisi dettagliate" disabled={busy} onClick={() => void exportCsv('samples')} />
        </li>
        <li>
          <FileRow icon={<FileUp size={22} />} title="Importa il repertorio" sub="CSV con colonne «titolo» e «bpm» (artista, metro, tonalita, note facoltative)" accept=".csv,text/csv" onFile={(f) => void importSongs(f)} />
        </li>
      </ul>
      <p class="section-note">I CSV usano il punto e virgola e la virgola decimale, e si aprono correttamente in Excel in italiano.</p>
    </section>
  );
}
