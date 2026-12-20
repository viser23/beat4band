import { effect, signal } from '@preact/signals';
import { resolveItems } from '../../domain/setlist';
import { SESSION_KIND_LABEL, type Session, type SessionKind, type Song } from '../../domain/types';
import { DEFAULT_LIVE_OPTIONS, LiveController, type LiveMode, type LiveSnapshot, type LiveSong } from '../../live/controller';
import { PerformanceRecorder, recoverPerformances } from '../../live/recorder';
import { fmtDate } from '../format';
import { audio, onEstimates, onRunningChange, stopAudio } from './audio';
import { data, settings } from './data';
import { songTarget } from './target';

export interface LiveConfig {
  mode: LiveMode;
  /** Song id (mode "song") or setlist id (mode "setlist"). */
  refId: string | null;
}

export const liveConfig = signal<LiveConfig>({ mode: 'free', refId: null });
export const liveSnapshot = signal<LiveSnapshot | null>(null);
export const activeSession = signal<Session | null>(null);
/** Session just ended, shown as summary in the Live view. */
export const summarySessionId = signal<string | null>(null);
export const sessionKind = signal<SessionKind>('rehearsal');
/** Valid performances recorded in the active session (this device). */
export const sessionPerformanceCount = signal(0);

const ACTIVE_SESSION_KEY = 'activeSessionId';
const FREE_TITLE = 'Ascolto libero';

let controller: LiveController | null = null;
let recorder: PerformanceRecorder | null = null;
let engineTime = 0;

export function toLiveSong(song: Song): LiveSong {
  return { songId: song.id, title: song.title, bpm: song.bpm, sections: song.sections.map((s) => ({ name: s.name, bpm: s.bpm })), toleranceBpm: song.toleranceBpm };
}

function publish(): void {
  const snap = controller?.snapshot() ?? null;
  liveSnapshot.value = snap;
  songTarget.value =
    snap && snap.current
      ? { bpm: snap.targetBpm, toleranceBpm: snap.toleranceBpm, source: snap.mode === 'free' ? 'free' : 'song' }
      : null;
}

async function buildQueue(config: LiveConfig): Promise<(LiveSong | null)[]> {
  const d = data();
  if (config.mode === 'song' && config.refId) {
    const song = await d.songs.get(config.refId);
    if (song && song.deletedAt === null) return [toLiveSong(song)];
  }
  if (config.mode === 'setlist' && config.refId) {
    const setlist = await d.setlists.get(config.refId);
    if (setlist && setlist.deletedAt === null) {
      const songs = await d.songs.list(true);
      return resolveItems(setlist.items, songs).map((r) => (r.song ? toLiveSong(r.song) : null));
    }
  }
  return [{ songId: null, title: FREE_TITLE, bpm: settings.value.freeTargetBpm, sections: [], toleranceBpm: null }];
}

function options() {
  const s = settings.value;
  return { ...DEFAULT_LIVE_OPTIONS, gapSeconds: s.songGapSeconds, autoAdvance: s.autoAdvance, defaultToleranceBpm: s.toleranceBpm };
}

/** Selects what to play. Ignored while a performance is being recorded. */
export async function configureLive(config: LiveConfig): Promise<void> {
  if (liveSnapshot.value?.phase === 'playing') return;
  const queue = await buildQueue(config);
  const mode: LiveMode = queue[0]?.songId === null && queue.length === 1 && config.mode !== 'free' ? 'free' : config.mode;
  liveConfig.value = { mode, refId: mode === 'free' ? null : config.refId };
  controller = new LiveController(mode, queue, options(), (event) => {
    recorder?.handle(event, engineTime);
    if (event.type === 'end' && !event.discarded) sessionPerformanceCount.value++;
  });
  publish();
}

async function ensureSession(): Promise<Session> {
  if (activeSession.value) return activeSession.value;
  const d = data();
  const snap = liveSnapshot.value;
  let title = FREE_TITLE;
  const cfg = liveConfig.value;
  if (cfg.mode === 'setlist' && cfg.refId) title = (await d.setlists.get(cfg.refId))?.name ?? title;
  else if (cfg.mode === 'song' && snap?.current) title = snap.current.title;
  const session = await d.sessions.save({
    kind: sessionKind.value,
    title: `${title} · ${fmtDate(Date.now())}`,
    setlistId: cfg.mode === 'setlist' ? cfg.refId : null,
    startedAt: Date.now(),
    endedAt: null,
    notes: '',
  });
  await d.setLocal(ACTIVE_SESSION_KEY, session.id);
  activeSession.value = session;
  sessionPerformanceCount.value = 0;
  summarySessionId.value = null;
  return session;
}

/** Closes the active session and shows its summary. */
export async function endSession(): Promise<void> {
  if (audio.running.value) await stopAudio();
  await recorder?.flush();
  const session = activeSession.value;
  if (!session) return;
  const d = data();
  const fresh = (await d.sessions.get(session.id)) ?? session;
  if (fresh.deletedAt === null) await d.sessions.save({ ...fresh, endedAt: Date.now() });
  await d.setLocal(ACTIVE_SESSION_KEY, undefined);
  activeSession.value = null;
  summarySessionId.value = session.id;
  await configureLive(liveConfig.value);
}

export function dismissSummary(): void {
  summarySessionId.value = null;
}

/** Applies a command to the controller and publishes the new state. */
export function liveCommand(fn: (c: LiveController) => void): void {
  if (!controller) return;
  fn(controller);
  publish();
}

/** Saves the current (overridden) target into the song or its current section. */
export async function saveTargetToSong(): Promise<void> {
  const snap = liveSnapshot.value;
  const songId = snap?.current?.songId;
  if (!snap || !songId) return;
  const d = data();
  const song = await d.songs.get(songId);
  if (!song) return;
  const bpm = snap.targetBpm;
  const updated = song.sections.length
    ? { ...song, sections: song.sections.map((s, i) => (i === snap.sectionIndex ? { ...s, bpm } : s)) }
    : { ...song, bpm };
  await d.songs.save(updated);
  await configureLive(liveConfig.value);
}

export async function initLive(): Promise<void> {
  const d = data();
  await recoverPerformances(d);
  const activeId = await d.getLocal<string>(ACTIVE_SESSION_KEY);
  if (activeId) {
    const s = await d.sessions.get(activeId);
    if (s && s.deletedAt === null && s.endedAt === null) {
      activeSession.value = s;
      sessionKind.value = s.kind;
      sessionPerformanceCount.value = (await d.performances.listByIndex('bySession', s.id)).length;
    } else await d.setLocal(ACTIVE_SESSION_KEY, undefined);
  }
  recorder = new PerformanceRecorder(
    d,
    () => activeSession.value?.id ?? null,
    () => settings.value.toleranceBpm,
  );
  await configureLive({ mode: 'free', refId: null });

  onEstimates((estimates) => {
    if (!controller) return;
    for (const e of estimates) {
      engineTime = e.time;
      controller.handle(e);
    }
    publish();
  });
  onRunningChange((running) => {
    if (running) {
      void ensureSession();
    } else {
      controller?.audioStopped();
      publish();
    }
  });
  effect(() => {
    const s = settings.value;
    controller?.setOptions({ gapSeconds: s.songGapSeconds, autoAdvance: s.autoAdvance, defaultToleranceBpm: s.toleranceBpm });
    if (liveConfig.peek().mode === 'free') controller?.setFreeTarget(s.freeTargetBpm);
    publish();
  });
}

export const kindLabel = (k: SessionKind) => SESSION_KIND_LABEL[k];
