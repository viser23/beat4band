import type { ComponentChildren } from 'preact';
import { audio } from '../services/audio';
import { storageVolatile } from '../services/data';
import { applyUpdate, needRefresh } from '../services/pwa';
import { effectiveTarget } from '../services/target';
import { dismissToast, toast } from '../services/toast';
import { route } from '../router';
import { readoutState } from './Readout';

const ICONS: Record<string, ComponentChildren> = {
  live: <path d="M4 14v-4M8 18V6M12 21V3M16 17V7M20 13v-2" />,
  songs: <path d="M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm12-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />,
  setlists: <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />,
  history: <path d="M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5m4-1v5l3 3" />,
  settings: (
    <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.3l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2.2-1.3L14.3 3h-4l-.4 2.4a7.6 7.6 0 0 0-2.2 1.3l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.6l-2 1.6 2 3.4 2.4-1c.7.5 1.4 1 2.2 1.3l.4 2.4h4l.4-2.4c.8-.3 1.5-.8 2.2-1.3l2.4 1 2-3.4-2-1.6c.1-.4.1-.9.1-1.3Z" />
  ),
};

const TABS: [string, string][] = [
  ['live', 'Live'],
  ['songs', 'Repertorio'],
  ['setlists', 'Scalette'],
  ['history', 'Storico'],
  ['settings', 'Impostazioni'],
];

/** Tab owning a route (stats pages live under the History tab). */
export function tabOf(segment: string): string {
  return segment === 'stats' ? 'history' : segment;
}

export function NavBar() {
  const current = tabOf(route.value.segments[0]);
  return (
    <nav class="nav" aria-label="Navigazione principale">
      {TABS.map(([id, label]) => (
        <a key={id} href={`#/${id}`} aria-current={current === id ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            {ICONS[id]}
          </svg>
          {id === 'live' && audio.running.value && <span class="dot" aria-label="ascolto attivo" />}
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
  return (
    <div class="minibar" data-color={s.color} role="status">
      <span class="bpm-small">{s.bpmText}</span>
      <div class="item-main">
        <div class="item-title">{s.verdict}</div>
        <div class="item-sub">Target {t.bpm} · scarto {s.delta}</div>
      </div>
      <a class="btn" href="#/live">
        Apri Live
      </a>
    </div>
  );
}

export function Banners() {
  return (
    <>
      {storageVolatile.value && (
        <div class="banner warn" role="alert">
          Archivio non disponibile su questo browser: i dati andranno persi alla chiusura.
        </div>
      )}
      {needRefresh.value && !audio.running.value && (
        <div class="banner" role="status">
          <span class="spacer">Nuova versione disponibile.</span>
          <button type="button" class="btn-primary" onClick={applyUpdate}>
            Aggiorna
          </button>
        </div>
      )}
    </>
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
