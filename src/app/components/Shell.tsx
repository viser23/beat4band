import type { ComponentChildren } from 'preact';
import { AudioLines, ChevronRight, History, ListMusic, Music, Settings, TriangleAlert } from 'lucide-preact';
import { audio } from '../services/audio';
import { storageVolatile } from '../services/data';
import { liveSnapshot } from '../services/live';
import { applyUpdate, needRefresh } from '../services/pwa';
import { effectiveTarget } from '../services/target';
import { dismissToast, toast } from '../services/toast';
import { route } from '../router';
import { readoutState } from './Readout';

const TABS: [string, string, ComponentChildren][] = [
  ['live', 'Live', <AudioLines size={22} />],
  ['songs', 'Repertorio', <Music size={22} />],
  ['setlists', 'Scalette', <ListMusic size={22} />],
  ['history', 'Storico', <History size={22} />],
  ['settings', 'Impostazioni', <Settings size={22} />],
];

/** Tab owning a route (stats pages live under the History tab). */
export function tabOf(segment: string): string {
  return segment === 'stats' ? 'history' : segment;
}

export function NavBar() {
  const current = tabOf(route.value.segments[0]);
  return (
    <nav class="nav" aria-label="Navigazione principale">
      {TABS.map(([id, label, icon]) => (
        <a key={id} href={`#/${id}`} aria-current={current === id ? 'page' : undefined}>
          <span class="nav-ico" aria-hidden="true">
            {icon}
          </span>
          {id === 'live' && audio.running.value && <span class="dot" role="img" aria-label="ascolto attivo" />}
          {label}
        </a>
      ))}
    </nav>
  );
}

/** Compact listening bar shown outside the Live view. */
export function MiniBar() {
  if (!audio.running.value || route.value.segments[0] === 'live') return null;
  const t = effectiveTarget.value;
  const s = readoutState({ estimate: audio.latest.value, running: true, targetBpm: t.bpm, toleranceBpm: t.toleranceBpm });
  const song = liveSnapshot.value?.mode !== 'free' ? liveSnapshot.value?.current?.title : null;
  return (
    <a class="minibar" data-color={s.color} href="#/live" aria-label={`Torna al Live: ${s.bpmText} BPM, ${s.verdict}`}>
      <span class="bpm-small">{s.bpmText}</span>
      <div class="item-main">
        <div class="item-sub" style={{ color: 'var(--text)', fontWeight: 600 }}>
          {s.verdict}
        </div>
        <div class="item-sub">
          {song ? `${song} · ` : ''}target {t.bpm}
        </div>
      </div>
      <ChevronRight size={22} class="chev" />
    </a>
  );
}

export function Banners() {
  if (!storageVolatile.value && !(needRefresh.value && !audio.running.value)) return null;
  return (
    <div class="stack-sm" style={{ paddingTop: '0.75rem' }}>
      {storageVolatile.value && (
        <div class="banner warn" role="alert">
          <TriangleAlert size={20} />
          <span class="spacer">Archivio non disponibile su questo browser: i dati andranno persi alla chiusura.</span>
        </div>
      )}
      {needRefresh.value && !audio.running.value && (
        <div class="banner" role="status">
          <span class="spacer">È disponibile una nuova versione.</span>
          <button type="button" class="btn-accent btn-sm btn-pill" onClick={applyUpdate}>
            Aggiorna
          </button>
        </div>
      )}
    </div>
  );
}

export function ToastView() {
  const t = toast.value;
  if (!t) return null;
  return (
    <div class="toast" role="status" aria-live="polite">
      <span class="spacer">{t.message}</span>
      {t.action && (
        <button
          type="button"
          onClick={() => {
            t.action?.();
            dismissToast();
          }}
        >
          {t.actionLabel}
        </button>
      )}
    </div>
  );
}
