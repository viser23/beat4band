import { BpmStepper } from '../components/BpmStepper';
import { Diagnostics } from '../components/Diagnostics';
import { Readout } from '../components/Readout';
import { fmt1 } from '../format';
import { audio, resetAverage, startFileListening, startMicrophoneListening, stopAudio, supportError } from '../services/audio';
import { settings, updateSettings } from '../services/data';
import { effectiveTarget } from '../services/target';
import { TOLERANCE_OPTIONS } from '../../domain/types';

export function StatusPill() {
  const e = audio.latest.value;
  if (!audio.running.value) return <span class="pill">Fermo</span>;
  if (e?.status === 'weak-signal') return <span class="pill" data-kind="warn">Segnale debole</span>;
  return (
    <span class="pill" data-kind="live">
      {audio.diagnostics.value?.source === 'file' ? 'File' : 'In ascolto'}
    </span>
  );
}

export function AverageCard() {
  const avg = audio.average.value;
  return (
    <section class="card row">
      <div class="spacer">
        <div class="muted">Media provvisoria</div>
        <div>
          <span class="stat-big">{avg.mean === null ? '—' : `${fmt1(avg.mean)} BPM`}</span>{' '}
          {avg.std !== null && <span class="muted">± {fmt1(avg.std)} · {avg.count} stime</span>}
        </div>
      </div>
      <button type="button" onClick={resetAverage}>
        Azzera
      </button>
    </section>
  );
}

export function ListenControls() {
  const running = audio.running.value;
  const disabled = audio.busy.value || (!running && supportError !== null);
  return (
    <>
      <section class="grid-2" style={{ gridTemplateColumns: '2fr 1fr' }}>
        <button
          type="button"
          class={`btn-big ${running ? 'btn-danger' : 'btn-primary'}`}
          disabled={disabled}
          onClick={() => void (running ? stopAudio() : startMicrophoneListening())}
        >
          {running ? 'Ferma' : 'Avvia'}
        </button>
        <label class="btn file-button">
          Analizza file…
          <input
            type="file"
            accept="audio/*"
            disabled={audio.busy.value || supportError !== null}
            onChange={(e) => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.value = '';
              if (file) void startFileListening(file);
            }}
          />
        </label>
      </section>
      {(audio.error.value ?? (!running ? supportError : null)) && (
        <p class="error" role="alert">
          {audio.error.value ?? supportError}
        </p>
      )}
    </>
  );
}

export function ToleranceSelect() {
  return (
    <label class="field">
      <span>Tolleranza ±</span>
      <select
        value={String(settings.value.toleranceBpm)}
        onChange={(e) => void updateSettings({ toleranceBpm: Number(e.currentTarget.value) })}
      >
        {TOLERANCE_OPTIONS.map((t) => (
          <option key={t} value={t}>
            {t} BPM
          </option>
        ))}
      </select>
    </label>
  );
}

export function LiveView() {
  const target = effectiveTarget.value;
  return (
    <div class="view">
      <header class="page-header">
        <h1>beat4band</h1>
        <StatusPill />
      </header>
      <Readout estimate={audio.latest.value} running={audio.running.value} targetBpm={target.bpm} toleranceBpm={target.toleranceBpm} />
      <section class="card grid-2" style={{ gridTemplateColumns: '2fr 1fr', alignItems: 'end' }}>
        <BpmStepper label="Target BPM" value={settings.value.freeTargetBpm} onChange={(bpm) => void updateSettings({ freeTargetBpm: bpm })} />
        <ToleranceSelect />
      </section>
      <AverageCard />
      <ListenControls />
      <Diagnostics />
      <p class="muted small" style={{ textAlign: 'center' }}>
        L'audio viene analizzato solo su questo dispositivo e non viene inviato né salvato. La stima si basa sugli ultimi 8 secondi.
      </p>
    </div>
  );
}
