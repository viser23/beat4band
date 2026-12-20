import { useEffect } from 'preact/hooks';
import { SESSION_KIND_LABEL, TOLERANCE_OPTIONS, type SessionKind } from '../../domain/types';
import type { LiveMode } from '../../live/controller';
import { sortSongs } from '../../domain/song';
import { BpmStepper } from '../components/BpmStepper';
import { Diagnostics } from '../components/Diagnostics';
import { Readout } from '../components/Readout';
import { SessionSummary } from '../components/SessionSummary';
import { fmt1, fmtBpm, fmtDuration, fmtTime, plural } from '../format';
import { useQuery } from '../hooks';
import { navigate } from '../router';
import { audio, resetAverage, startFileListening, startMicrophoneListening, stopAudio, supportError } from '../services/audio';
import { settings, updateSettings } from '../services/data';
import {
  activeSession,
  configureLive,
  dismissSummary,
  endSession,
  liveCommand,
  liveConfig,
  liveSnapshot,
  saveTargetToSong,
  sessionKind,
  sessionPerformanceCount,
  summarySessionId,
} from '../services/live';
import { effectiveTarget } from '../services/target';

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

function AverageCard() {
  const avg = audio.average.value;
  return (
    <section class="card row">
      <div class="spacer">
        <div class="muted">Media provvisoria</div>
        <div>
          <span class="stat-big">{avg.mean === null ? '—' : `${fmt1(avg.mean)} BPM`}</span>{' '}
          {avg.std !== null && (
            <span class="muted">
              ± {fmt1(avg.std)} · {avg.count} stime
            </span>
          )}
        </div>
      </div>
      <button type="button" onClick={resetAverage}>
        Azzera
      </button>
    </section>
  );
}

function ListenControls() {
  const running = audio.running.value;
  const disabled = audio.busy.value || (!running && supportError !== null);
  const error = audio.error.value ?? (!running ? supportError : null);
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
      {error && (
        <p class="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

const MODES: [LiveMode, string][] = [
  ['free', 'Libera'],
  ['song', 'Brano'],
  ['setlist', 'Scaletta'],
];

function ModePicker() {
  const cfg = liveConfig.value;
  const locked = liveSnapshot.value?.phase === 'playing';
  const songs = useQuery((d) => d.songs.list().then((s) => sortSongs(s, 'title')), ['songs']);
  const setlists = useQuery((d) => d.setlists.list(), ['setlists']);
  const choose = (mode: LiveMode, refId: string | null) => {
    if (mode === 'free') navigate('/live');
    else if (refId) navigate(`/live/${mode}/${refId}`);
    else void configureLive({ mode, refId: null });
  };
  const pending = cfg.mode;
  return (
    <section class="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <div class="segmented" role="group" aria-label="Modalità di ascolto">
        {MODES.map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            disabled={locked}
            aria-pressed={pending === mode}
            onClick={() => {
              if (mode === 'free') choose('free', null);
              else if (mode === 'song' && songs?.length) choose('song', songs[0].id);
              else if (mode === 'setlist' && setlists?.length) choose('setlist', setlists[0].id);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {cfg.mode === 'song' && songs && (
        <select aria-label="Brano" disabled={locked} value={cfg.refId ?? ''} onChange={(e) => choose('song', e.currentTarget.value)}>
          {songs.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title} ({fmtBpm(s.bpm)})
            </option>
          ))}
        </select>
      )}
      {cfg.mode === 'setlist' && setlists && (
        <select aria-label="Scaletta" disabled={locked} value={cfg.refId ?? ''} onChange={(e) => choose('setlist', e.currentTarget.value)}>
          {setlists.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.items.length} brani)
            </option>
          ))}
        </select>
      )}
      {((cfg.mode === 'free' && songs?.length === 0) || false) && <span class="muted small">Aggiungi brani al repertorio per usare le modalità Brano e Scaletta.</span>}
    </section>
  );
}

function SessionBar() {
  const s = activeSession.value;
  if (!s) {
    return (
      <label class="row muted small">
        <span>Tipo di sessione</span>
        <select style={{ width: 'auto' }} value={sessionKind.value} onChange={(e) => (sessionKind.value = e.currentTarget.value as SessionKind)}>
          {Object.entries(SESSION_KIND_LABEL).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <section class="row card" style={{ padding: '0.4rem 0.75rem' }}>
      <div class="spacer small">
        <strong>{SESSION_KIND_LABEL[s.kind]}</strong> dalle {fmtTime(s.startedAt)} · {plural(sessionPerformanceCount.value, 'esecuzione', 'esecuzioni')}
      </div>
      <button type="button" onClick={() => void endSession()}>
        Termina sessione
      </button>
    </section>
  );
}

function SongPanel() {
  const snap = liveSnapshot.value;
  if (!snap || snap.mode === 'free') return null;
  if (snap.phase === 'completed') {
    return (
      <section class="card">
        <h2>Scaletta completata</h2>
        <div class="row">
          <button type="button" onClick={() => liveCommand((c) => c.previous())}>
            ← Ultimo brano
          </button>
          <button type="button" class="btn-primary" onClick={() => void endSession()}>
            Termina sessione
          </button>
        </div>
      </section>
    );
  }
  const song = snap.current!;
  const phase = snap.phase === 'playing' ? `In esecuzione · ${fmtDuration(snap.elapsed ?? 0)}` : audio.running.value ? 'In attesa dell\'attacco…' : 'Pronto';
  return (
    <section class="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <div class="row">
        <div class="item-main">
          {snap.mode === 'setlist' && (
            <div class="muted small">
              Brano {snap.index + 1} di {snap.queue.length} · {phase}
            </div>
          )}
          {snap.mode === 'song' && <div class="muted small">{phase}</div>}
          <div class="stat-big" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {song.title}
          </div>
          {snap.next && (
            <div class="muted small">
              Poi: {snap.next.title} ({fmtBpm(snap.next.bpm)})
            </div>
          )}
        </div>
      </div>
      {song.sections.length > 0 && (
        <div class="chips" role="group" aria-label="Sezioni">
          {song.sections.map((s, i) => (
            <button key={i} type="button" class="chip" aria-pressed={snap.sectionIndex === i} onClick={() => liveCommand((c) => c.selectSection(i))}>
              {s.name} {fmtBpm(s.bpm)}
            </button>
          ))}
        </div>
      )}
      {snap.mode === 'setlist' && (
        <div class="grid-2">
          <button type="button" disabled={snap.index === 0} onClick={() => liveCommand((c) => c.previous())}>
            ← Precedente
          </button>
          <button type="button" onClick={() => liveCommand((c) => c.next())}>
            Successivo →
          </button>
        </div>
      )}
      {snap.mode === 'setlist' && (
        <details>
          <summary>Scaletta</summary>
          <ol class="list">
            {snap.queue.map((q, i) => (
              <li key={i}>
                <button
                  type="button"
                  class={`item${q ? '' : ' unavailable'}`}
                  style={{ width: '100%', textAlign: 'left' }}
                  disabled={!q}
                  aria-current={i === snap.index ? 'true' : undefined}
                  onClick={() => liveCommand((c) => c.select(i))}
                >
                  <span class="muted num">{i + 1}</span>
                  <span class="item-main item-title">
                    {q ? q.title : 'Brano non disponibile'} {i === snap.index ? '◀' : ''}
                  </span>
                  {snap.played.includes(i) && <span class="badge green">suonato</span>}
                  {q && <span class="item-bpm">{fmtBpm(q.bpm)}</span>}
                </button>
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}

function SuggestionBanner() {
  const s = liveSnapshot.value?.suggestion;
  if (!s) return null;
  return (
    <div class="banner" role="alert">
      <span class="spacer">
        Sembra «{s.title}» ({fmtBpm(s.bpm)} BPM)
      </span>
      <button type="button" class="btn-primary" onClick={() => liveCommand((c) => c.acceptSuggestion())}>
        Passa
      </button>
      <button type="button" class="btn-ghost" onClick={() => liveCommand((c) => c.dismissSuggestion())}>
        No
      </button>
    </div>
  );
}

function TargetPanel() {
  const snap = liveSnapshot.value;
  if (!snap || snap.mode === 'free') {
    return (
      <section class="card grid-2" style={{ gridTemplateColumns: '2fr 1fr', alignItems: 'end' }}>
        <BpmStepper label="Target BPM" value={settings.value.freeTargetBpm} onChange={(bpm) => void updateSettings({ freeTargetBpm: bpm })} />
        <label class="field">
          <span>Tolleranza ±</span>
          <select value={String(settings.value.toleranceBpm)} onChange={(e) => void updateSettings({ toleranceBpm: Number(e.currentTarget.value) })}>
            {TOLERANCE_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t} BPM
              </option>
            ))}
          </select>
        </label>
      </section>
    );
  }
  if (!snap.current) return null;
  return (
    <section class="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <div class="row">
        <button type="button" aria-label="Target: diminuisci di 1" onClick={() => liveCommand((c) => c.adjustTarget(-1))}>
          −1
        </button>
        <div class="spacer" style={{ textAlign: 'center' }}>
          <div class="muted small">Target{snap.overridden ? ' (modificato)' : ''}</div>
          <div class="stat-big">{fmtBpm(snap.targetBpm)}</div>
          <div class="muted small">tolleranza ±{snap.toleranceBpm}</div>
        </div>
        <button type="button" aria-label="Target: aumenta di 1" onClick={() => liveCommand((c) => c.adjustTarget(1))}>
          +1
        </button>
      </div>
      {snap.overridden && (
        <div class="grid-2">
          <button type="button" onClick={() => liveCommand((c) => c.clearOverride())}>
            Ripristina {fmtBpm(snap.baseTargetBpm)}
          </button>
          <button type="button" onClick={() => void saveTargetToSong()}>
            Salva nel brano
          </button>
        </div>
      )}
    </section>
  );
}

export function LiveView({ segments }: { segments: string[] }) {
  const [, mode, refId] = segments;
  useEffect(() => {
    const cfg = liveConfig.peek();
    if ((mode === 'song' || mode === 'setlist') && refId) {
      if (cfg.mode !== mode || cfg.refId !== refId) void configureLive({ mode, refId });
    } else if (!mode && cfg.mode !== 'free' && !audio.running.peek()) {
      void configureLive({ mode: 'free', refId: null });
    }
  }, [mode, refId]);

  const target = effectiveTarget.value;
  if (summarySessionId.value) {
    return (
      <div class="view">
        <header class="page-header">
          <h1>Riepilogo sessione</h1>
        </header>
        <SessionSummary sessionId={summarySessionId.value} />
        <button type="button" class="btn-primary btn-big" onClick={dismissSummary}>
          Nuova sessione
        </button>
      </div>
    );
  }
  return (
    <div class="view">
      <header class="page-header">
        <h1>Live</h1>
        <StatusPill />
      </header>
      {!audio.running.value && <ModePicker />}
      <SessionBar />
      <SongPanel />
      <SuggestionBanner />
      <Readout estimate={audio.latest.value} running={audio.running.value} targetBpm={target.bpm} toleranceBpm={target.toleranceBpm} />
      <TargetPanel />
      <ListenControls />
      <AverageCard />
      <Diagnostics />
      <p class="muted small" style={{ textAlign: 'center' }}>
        L'audio viene analizzato solo su questo dispositivo e non viene inviato né salvato. La stima si basa sugli ultimi 8 secondi.
      </p>
    </div>
  );
}
