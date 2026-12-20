import { useEffect } from 'preact/hooks';
import { ChevronRight, FileAudio, Flag, Info, ListMusic, Mic, Music, Play, RotateCcw, Save, SkipBack, SkipForward, Square, TriangleAlert, Wrench, X } from 'lucide-preact';
import { SESSION_KIND_LABEL, type SessionKind } from '../../domain/types';
import type { LiveMode } from '../../live/controller';
import { sortSongs } from '../../domain/song';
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
import { AppBar } from '../ui/AppBar';
import { Menu } from '../ui/Menu';
import { normalizeBpm, parseDecimal } from '../../domain/values';

function Status() {
  const e = audio.latest.value;
  if (!audio.running.value) return <span class="status">Fermo</span>;
  if (e?.status === 'weak-signal') return <span class="status" data-kind="warn">Segnale debole</span>;
  return (
    <span class="status" data-kind="live">
      {audio.diagnostics.value?.source === 'file' ? 'Da file' : 'In ascolto'}
    </span>
  );
}

const MODES: [LiveMode, string][] = [
  ['free', 'Libera'],
  ['song', 'Brano'],
  ['setlist', 'Scaletta'],
];

/** Mode, song/setlist and session type: shown only while not listening. */
function Setup() {
  const cfg = liveConfig.value;
  const songs = useQuery((d) => d.songs.list().then((s) => sortSongs(s, 'title')), ['songs']);
  const setlists = useQuery((d) => d.setlists.list(), ['setlists']);
  const choose = (mode: LiveMode, refId: string | null) => {
    if (mode === 'free') navigate('/live');
    else if (refId) navigate(`/live/${mode}/${refId}`);
  };
  const noSongs = songs?.length === 0;
  const noSetlists = setlists?.length === 0;
  return (
    <section class="stack-sm" aria-label="Preparazione">
      <span class="mini-label" aria-hidden="true">Cosa suonate</span>
      <div class="segmented" role="group" aria-label="Modalità di ascolto">
        {MODES.map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            aria-pressed={cfg.mode === mode}
            disabled={(mode === 'song' && noSongs) || (mode === 'setlist' && noSetlists)}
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
      {cfg.mode === 'song' && songs && songs.length > 0 && (
        <select aria-label="Brano da suonare" value={cfg.refId ?? ''} onChange={(e) => choose('song', e.currentTarget.value)}>
          {songs.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title} · {fmtBpm(s.bpm)} BPM
            </option>
          ))}
        </select>
      )}
      {cfg.mode === 'setlist' && setlists && setlists.length > 0 && (
        <select aria-label="Scaletta da suonare" value={cfg.refId ?? ''} onChange={(e) => choose('setlist', e.currentTarget.value)}>
          {setlists.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} · {plural(s.items.length, 'brano', 'brani')}
            </option>
          ))}
        </select>
      )}
      {!activeSession.value && <span class="mini-label" aria-hidden="true">Tipo di sessione</span>}
      {!activeSession.value && (
        <div class="segmented" role="group" aria-label="Tipo di sessione">
          {(Object.entries(SESSION_KIND_LABEL) as [SessionKind, string][]).map(([k, label]) => (
            <button key={k} type="button" aria-pressed={sessionKind.value === k} onClick={() => (sessionKind.value = k)}>
              {label}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function SessionLine() {
  const s = activeSession.value;
  if (!s) return null;
  return (
    <p class="subhead">
      {SESSION_KIND_LABEL[s.kind]} dalle {fmtTime(s.startedAt)} · {plural(sessionPerformanceCount.value, 'esecuzione registrata', 'esecuzioni registrate')}
    </p>
  );
}

function SongContext() {
  const snap = liveSnapshot.value;
  if (!snap || snap.mode === 'free') return null;
  if (snap.phase === 'completed') {
    return (
      <section class="surface stack-sm" aria-label="Scaletta">
        <div class="row">
          <Flag size={22} />
          <h2 class="spacer">Scaletta completata</h2>
        </div>
        <p class="muted small">Tutti i brani sono stati suonati. Termina la sessione per vedere il riepilogo.</p>
        <div class="grid-2">
          <button type="button" onClick={() => liveCommand((c) => c.previous())}>
            <SkipBack size={18} /> Ultimo brano
          </button>
          <button type="button" class="btn-accent" onClick={() => void endSession()}>
            Termina sessione
          </button>
        </div>
      </section>
    );
  }
  const song = snap.current!;
  const phase = snap.phase === 'playing' ? `in esecuzione · ${fmtDuration(snap.elapsed ?? 0)}` : audio.running.value ? 'in attesa dell\'attacco' : 'pronto';
  return (
    <section class="song-context" aria-label="Brano corrente">
      <div class="overline">
        {snap.mode === 'setlist' ? `Brano ${snap.index + 1} di ${snap.queue.length} · ` : ''}
        {phase}
      </div>
      <h2 class="song-title">{song.title}</h2>
      {song.sections.length > 0 && (
        <div class="chips" role="group" aria-label="Sezioni del brano">
          {song.sections.map((s, i) => (
            <button key={i} type="button" class="chip" aria-pressed={snap.sectionIndex === i} onClick={() => liveCommand((c) => c.selectSection(i))}>
              {s.name} <b>{fmtBpm(s.bpm)}</b>
            </button>
          ))}
        </div>
      )}
      {snap.next && (
        <div class="next-up">
          Poi: <b>{snap.next.title}</b> · {fmtBpm(snap.next.bpm)} BPM
        </div>
      )}
    </section>
  );
}

function SetlistQueue() {
  const snap = liveSnapshot.value;
  if (!snap || snap.mode !== 'setlist') return null;
  return (
    <details class="tools">
      <summary>
        <ListMusic size={20} /> Scaletta ({snap.queue.length})
        <ChevronRight size={20} class="chev" />
      </summary>
      <ol class="list" style={{ margin: '0 0.5rem 0.5rem', background: 'var(--surface-2)' }}>
        {snap.queue.map((q, i) => (
          <li key={i}>
            <button
              type="button"
              class={`item${q ? '' : ' unavailable'}`}
              disabled={!q}
              aria-current={i === snap.index ? 'true' : undefined}
              onClick={() => liveCommand((c) => c.select(i))}
              style={i === snap.index ? { background: 'var(--accent-soft)' } : undefined}
            >
              <span class="lead lead-num">{i + 1}</span>
              <span class="item-main">
                <span class="item-title">{q ? q.title : 'Brano non disponibile'}</span>
                {snap.played.includes(i) && <span class="item-sub">suonato</span>}
              </span>
              {q && <span class="item-value">{fmtBpm(q.bpm)}</span>}
            </button>
          </li>
        ))}
      </ol>
    </details>
  );
}

function Suggestion() {
  const s = liveSnapshot.value?.suggestion;
  if (!s) return null;
  return (
    <div class="suggestion" role="alert">
      <span class="spacer">
        Altro brano?
        <b>{s.title}</b>
      </span>
      <button type="button" class="btn-accent btn-pill" onClick={() => liveCommand((c) => c.acceptSuggestion())}>
        Passa a {fmtBpm(s.bpm)}
      </button>
      <button type="button" class="btn-icon" aria-label="No, resta su questo brano" onClick={() => liveCommand((c) => c.dismissSuggestion())}>
        <X size={20} />
      </button>
    </div>
  );
}

/** −1 / value / +1. Free mode: the value is editable and remembered; song mode: temporary override. */
function TargetRow() {
  const snap = liveSnapshot.value;
  if (!snap || snap.mode === 'free') {
    const value = settings.value.freeTargetBpm;
    const set = (bpm: number | null) => bpm !== null && void updateSettings({ freeTargetBpm: bpm });
    return (
      <div class="target-row">
        <button type="button" aria-label="Target: diminuisci di 1" onClick={() => set(normalizeBpm(value - 1))}>
          −1
        </button>
        <label class="target-value">
          <span class="k">Target BPM · tolleranza ±{settings.value.toleranceBpm}</span>
          <input
            key={value}
            inputMode="decimal"
            aria-label="Target BPM"
            defaultValue={fmtBpm(value)}
            onChange={(e) => {
              const bpm = normalizeBpm(parseDecimal(e.currentTarget.value));
              if (bpm === null) e.currentTarget.value = fmtBpm(value);
              else set(bpm);
            }}
            onFocus={(e) => e.currentTarget.select()}
          />
        </label>
        <button type="button" aria-label="Target: aumenta di 1" onClick={() => set(normalizeBpm(value + 1))}>
          +1
        </button>
      </div>
    );
  }
  if (!snap.current) return null;
  return (
    <div class="stack-sm">
      <div class="target-row">
        <button type="button" aria-label="Target: diminuisci di 1" onClick={() => liveCommand((c) => c.adjustTarget(-1))}>
          −1
        </button>
        <div class="target-value">
          <div class="k">{snap.overridden ? `Target modificato (era ${fmtBpm(snap.baseTargetBpm)})` : `Target · tolleranza ±${snap.toleranceBpm}`}</div>
          <div class="v">{fmtBpm(snap.targetBpm)}</div>
        </div>
        <button type="button" aria-label="Target: aumenta di 1" onClick={() => liveCommand((c) => c.adjustTarget(1))}>
          +1
        </button>
      </div>
      {snap.overridden && (
        <div class="target-extra">
          <button type="button" class="btn-quiet btn-sm" onClick={() => liveCommand((c) => c.clearOverride())}>
            <RotateCcw size={16} /> Ripristina {fmtBpm(snap.baseTargetBpm)}
          </button>
          <button type="button" class="btn-quiet btn-sm" onClick={() => void saveTargetToSong()}>
            <Save size={16} /> Salva nel brano
          </button>
        </div>
      )}
    </div>
  );
}

function Tools() {
  const avg = audio.average.value;
  return (
    <details class="tools">
      <summary>
        <Wrench size={20} /> Strumenti
        <ChevronRight size={20} class="chev" />
      </summary>
      <div class="tools-body">
        <div class="stack-sm">
          <div class="section-title" style={{ padding: 0 }}>
            Media della ripresa
          </div>
          <div class="row">
            <div class="spacer">
              <span class="display" style={{ fontSize: '1.375rem', fontWeight: 700 }}>
                {avg.mean === null ? '—' : `${fmt1(avg.mean)} BPM`}
              </span>
              {avg.std !== null && (
                <div class="muted small">
                  ± {fmt1(avg.std)} su {plural(avg.count, 'stima', 'stime')}
                </div>
              )}
            </div>
            <button type="button" class="btn-sm" onClick={resetAverage}>
              Azzera
            </button>
          </div>
        </div>
        <label class="btn file-button">
          <FileAudio size={18} /> Analizza un file audio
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
        <Diagnostics />
      </div>
    </details>
  );
}

function GettingStarted() {
  const counts = useQuery(async (d) => ({ songs: (await d.songs.list()).length, setlists: (await d.setlists.list()).length }), ['songs', 'setlists']);
  if (!counts || counts.songs > 0) return null;
  return (
    <section class="section">
      <h2 class="section-title">Per iniziare</h2>
      <ol class="steps">
        <li>
          <a href="#/songs/new">
            <span class="spacer">
              <b>Aggiungi i brani</b>
              <div class="muted small">Titolo e BPM, anche con il tap tempo</div>
            </span>
            <ChevronRight size={20} class="chev" />
          </a>
        </li>
        <li>
          <a href="#/setlists/new" class={counts.setlists > 0 ? 'done' : ''}>
            <span class="spacer">
              <b>Crea una scaletta</b>
              <div class="muted small">L'app passa da sola al brano successivo</div>
            </span>
            <ChevronRight size={20} class="chev" />
          </a>
        </li>
        <li>
          <div class="step">
            <span class="spacer">
              <b>Premi Avvia e suonate</b>
              <div class="muted small">Ogni brano viene salvato nello storico</div>
            </span>
          </div>
        </li>
      </ol>
      <p class="section-note">Puoi anche provare subito in modalità libera con un target qualsiasi.</p>
    </section>
  );
}

function Dock() {
  const snap = liveSnapshot.value;
  const running = audio.running.value;
  const disabled = audio.busy.value || (!running && supportError !== null);
  const setlist = snap?.mode === 'setlist' && snap.phase !== 'completed';
  const main = (
    <button
      type="button"
      class={`btn-main ${running ? 'btn-strong' : 'btn-accent'}`}
      disabled={disabled}
      onClick={() => void (running ? stopAudio() : startMicrophoneListening())}
    >
      {running ? <Square size={20} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
      {running ? 'Ferma' : 'Avvia'}
    </button>
  );
  return (
    <div class="dock">
      <div class={`dock-inner${setlist ? '' : ' single'}`}>
        {setlist && (
          <button type="button" class="btn-side" aria-label="Brano precedente" disabled={snap!.index === 0} onClick={() => liveCommand((c) => c.previous())}>
            <SkipBack size={22} />
          </button>
        )}
        {main}
        {setlist && (
          <button type="button" class="btn-side" aria-label="Brano successivo" onClick={() => liveCommand((c) => c.next())}>
            <SkipForward size={22} />
          </button>
        )}
      </div>
    </div>
  );
}

function Summary({ sessionId }: { sessionId: string }) {
  return (
    <div class="view has-dock">
      <AppBar title="Riepilogo della sessione" />
      <SessionSummary sessionId={sessionId} />
      <div class="dock">
        <div class="dock-inner single">
          <button type="button" class="btn-main btn-accent" onClick={dismissSummary}>
            <Mic size={20} /> Nuova sessione
          </button>
        </div>
      </div>
    </div>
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

  if (summarySessionId.value) return <Summary sessionId={summarySessionId.value} />;

  const running = audio.running.value;
  const target = effectiveTarget.value;
  const error = audio.error.value ?? (!running ? supportError : null);
  const free = !liveSnapshot.value || liveSnapshot.value.mode === 'free';
  return (
    <div class="view has-dock" style={{ gap: '1rem' }}>
      <AppBar title="Live">
        <Status />
        <Menu
          label="Altre azioni"
          items={[
            { label: 'Termina sessione', icon: <Flag size={18} />, onSelect: () => void endSession(), hidden: !activeSession.value },
            { label: 'Vai al repertorio', icon: <Music size={18} />, onSelect: () => navigate('/songs') },
          ]}
        />
      </AppBar>
      {!running && <SessionLine />}
      {!running && <Setup />}
      {error && (
        <p class="error" role="alert">
          <TriangleAlert size={20} />
          <span>{error}</span>
        </p>
      )}
      <SongContext />
      <Suggestion />
      <Readout estimate={audio.latest.value} running={running} targetBpm={target.bpm} toleranceBpm={target.toleranceBpm} />
      <TargetRow />
      {free && !running && <GettingStarted />}
      <SetlistQueue />
      <Tools />
      <p class="privacy-note">
        <Info size={16} style={{ marginTop: '0.1rem' }} />
        <span>L'audio viene analizzato solo su questo telefono e non viene registrato né inviato. La stima usa gli ultimi 8 secondi.</span>
      </p>
      <Dock />
    </div>
  );
}
