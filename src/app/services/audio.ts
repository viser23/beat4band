import { signal } from '@preact/signals';
import { CaptureError, checkSupport, startFile, startMicrophone, type CaptureDiagnostics, type CaptureSession } from '../../audio/capture';
import { BpmEngine, SessionStats, type TempoEstimate } from '../../engine';
import { ScreenWakeLock } from './wake-lock';

export type EstimateListener = (estimates: TempoEstimate[]) => void;
export type RunningListener = (running: boolean) => void;

export interface TakeAverage {
  mean: number | null;
  std: number | null;
  count: number;
}

/** Global listening state: survives navigation between views. */
export const audio = {
  running: signal(false),
  busy: signal(false),
  error: signal<string | null>(null),
  diagnostics: signal<CaptureDiagnostics | null>(null),
  latest: signal<TempoEstimate | null>(null),
  wakeLock: signal<'active' | 'inactive' | 'unsupported'>('inactive'),
  /** Provisional average of the current take (since start or last reset). */
  average: signal<TakeAverage>({ mean: null, std: null, count: 0 }),
};

/** Non-null when the browser cannot capture audio here (insecure context, missing APIs). */
export const supportError: string | null = typeof window === 'undefined' ? null : (checkSupport()?.message ?? null);

const wakeLock = typeof document === 'undefined' ? null : new ScreenWakeLock();
const estimateListeners = new Set<EstimateListener>();
const runningListeners = new Set<RunningListener>();
const takeStats = new SessionStats();
let session: CaptureSession | null = null;
let engine: BpmEngine | null = null;
let targetBpm: number | null = null;

export function onEstimates(listener: EstimateListener): () => void {
  estimateListeners.add(listener);
  return () => estimateListeners.delete(listener);
}

export function onRunningChange(listener: RunningListener): () => void {
  runningListeners.add(listener);
  return () => runningListeners.delete(listener);
}

/** Sets the tempo the engine uses for octave disambiguation. */
export function setEngineTarget(bpm: number | null): void {
  targetBpm = bpm;
  engine?.setTargetBpm(bpm);
}

export function resetAverage(): void {
  takeStats.reset();
  publishAverage();
}

function publishAverage(): void {
  audio.average.value = { mean: takeStats.mean, std: takeStats.std, count: takeStats.count };
}

function createHandler(sampleRate: number) {
  engine = new BpmEngine({ sampleRate, targetBpm });
  audio.latest.value = null;
  takeStats.reset();
  publishAverage();
  return (samples: Float32Array) => {
    if (!engine) return;
    const estimates = engine.process(samples);
    if (!estimates.length) return;
    for (const e of estimates) if (e.status === 'tracking') takeStats.add(e.bpm, e.level);
    audio.latest.value = estimates[estimates.length - 1];
    publishAverage();
    for (const listener of estimateListeners) listener(estimates);
  };
}

function setRunning(running: boolean): void {
  audio.running.value = running;
  for (const listener of runningListeners) listener(running);
}

async function begin(starter: () => Promise<CaptureSession>): Promise<boolean> {
  if (audio.busy.value) return false;
  audio.busy.value = true;
  audio.error.value = null;
  try {
    if (session) await stopAudio();
    session = await starter();
    audio.diagnostics.value = session.diagnostics;
    setRunning(true);
    if (wakeLock?.supported) {
      await wakeLock.enable();
      audio.wakeLock.value = wakeLock.active ? 'active' : 'inactive';
    } else {
      audio.wakeLock.value = 'unsupported';
    }
    return true;
  } catch (err) {
    session = null;
    engine = null;
    audio.error.value = err instanceof CaptureError ? err.message : `Errore inatteso: ${String(err)}`;
    return false;
  } finally {
    audio.busy.value = false;
  }
}

/** Must be called from a user gesture. */
export function startMicrophoneListening(): Promise<boolean> {
  return begin(() => startMicrophone(createHandler));
}

export function startFileListening(file: File): Promise<boolean> {
  return begin(() => startFile(file, createHandler, () => void stopAudio()));
}

export async function stopAudio(): Promise<void> {
  const s = session;
  session = null;
  engine = null;
  if (s || audio.running.value) setRunning(false);
  await wakeLock?.disable();
  if (wakeLock?.supported) audio.wakeLock.value = 'inactive';
  if (s) await s.stop();
}
