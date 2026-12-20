import './styles.css';
import { registerSW } from 'virtual:pwa-register';
import { CaptureError, checkSupport, startFile, startMicrophone, type CaptureSession } from './audio/capture';
import {
  BpmEngine,
  classifyTempo,
  formatBpm,
  formatDelta,
  SessionStats,
  type ConfidenceLevel,
  type TempoEstimate,
} from './engine';
import { loadSettings, normalizeTarget, normalizeTolerance, saveSettings } from './ui/settings';
import { ScreenWakeLock } from './ui/wake-lock';

registerSW({ immediate: true });

const byId = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
};

const ui = {
  status: byId('status'),
  readout: byId('readout'),
  bpm: byId('bpm'),
  verdict: byId('verdict'),
  delta: byId('delta'),
  confBar: byId('conf-bar'),
  confLabel: byId('conf-label'),
  target: byId<HTMLInputElement>('target'),
  targetMinus: byId<HTMLButtonElement>('target-minus'),
  targetPlus: byId<HTMLButtonElement>('target-plus'),
  tolerance: byId<HTMLSelectElement>('tolerance'),
  avg: byId('avg'),
  avgDetail: byId('avg-detail'),
  resetAvg: byId<HTMLButtonElement>('reset-avg'),
  start: byId<HTMLButtonElement>('start'),
  file: byId<HTMLInputElement>('file'),
  fileLabel: byId<HTMLLabelElement>('file').parentElement as HTMLLabelElement,
  error: byId('error'),
  diag: byId('diag'),
};

const LEVEL_IT: Record<ConfidenceLevel, string> = { low: 'bassa', medium: 'media', high: 'alta' };
const decimal2 = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

let settings = loadSettings();
let session: CaptureSession | null = null;
let engine: BpmEngine | null = null;
let latest: TempoEstimate | null = null;
let busy = false;
const stats = new SessionStats();
const wakeLock = new ScreenWakeLock();

// ---------- rendering ----------

function setStatus(text: string, kind: 'idle' | 'live' | 'warn'): void {
  ui.status.textContent = text;
  ui.status.dataset.kind = kind;
}

function renderReadout(): void {
  const e = latest;
  let color = 'gray';
  let bpmText = '—';
  let verdict = session ? 'Sto ascoltando…' : 'Premi «Avvia» per ascoltare';
  let delta = '—';
  let confidence = 0;
  let confText = '—';

  if (session && e) {
    if (e.status === 'weak-signal') {
      verdict = 'Segnale debole';
    } else if (e.status === 'warming-up') {
      verdict = 'Sto ascoltando…';
    } else {
      const fb = classifyTempo({
        detectedBpm: e.bpm,
        level: e.level,
        targetBpm: settings.targetBpm,
        toleranceBpm: settings.toleranceBpm,
      });
      color = fb.color;
      verdict = fb.label;
      if (e.bpm !== null) bpmText = String(Math.round(e.bpm));
      if (fb.delta !== null) delta = `${formatDelta(fb.delta)} BPM`;
      confidence = e.confidence;
      confText = `${LEVEL_IT[e.level]} (${decimal2.format(e.confidence)})`;
    }
    const live = session.diagnostics.source === 'mic' ? 'In ascolto' : 'File';
    setStatus(e.status === 'weak-signal' ? 'Segnale debole' : live, e.status === 'weak-signal' ? 'warn' : 'live');
  }

  ui.readout.dataset.color = color;
  ui.bpm.textContent = bpmText;
  ui.verdict.textContent = verdict;
  ui.delta.textContent = delta;
  ui.confBar.style.width = `${Math.round(confidence * 100)}%`;
  ui.confLabel.textContent = confText;
}

function renderAverage(): void {
  if (stats.mean === null || stats.std === null) {
    ui.avg.textContent = '—';
    ui.avgDetail.textContent = '';
    return;
  }
  ui.avg.textContent = `${formatBpm(stats.mean)} BPM`;
  ui.avgDetail.textContent = `± ${formatBpm(stats.std)} · ${stats.count} stime`;
}

function renderDiagnostics(): void {
  const rows: [string, string][] = [];
  const onOff = (v: boolean | undefined) => (v === undefined ? 'n/d' : v ? 'attivo' : 'disattivo');
  if (session) {
    const d = session.diagnostics;
    rows.push(['Sorgente', d.source === 'mic' ? 'Microfono' : `File: ${d.fileName ?? ''}`]);
    rows.push(['Sample rate', `${d.sampleRate} Hz`]);
    if (d.baseLatency !== undefined) rows.push(['Latenza base', `${(d.baseLatency * 1000).toFixed(1)} ms`]);
    if (d.track) {
      rows.push(['Dispositivo', d.track.label || 'n/d']);
      rows.push(['Cancellazione eco', onOff(d.track.echoCancellation)]);
      rows.push(['Soppressione rumore', onOff(d.track.noiseSuppression)]);
      rows.push(['Guadagno automatico', onOff(d.track.autoGainControl)]);
    }
  }
  if (latest) {
    rows.push(['Tempo analizzato', `${latest.time.toFixed(1)} s`]);
    rows.push(['Livello', `${latest.rmsDb.toFixed(1)} dBFS`]);
    rows.push(['BPM grezzo', latest.rawBpm === null ? '—' : latest.rawBpm.toFixed(2)]);
    rows.push(['Salienza', latest.salience.toFixed(2)]);
    rows.push(['Stabilità', latest.stability.toFixed(2)]);
  }
  rows.push(['Schermo sempre acceso', wakeLock.supported ? (wakeLock.active ? 'attivo' : 'inattivo') : 'non supportato']);
  ui.diag.replaceChildren(
    ...rows.flatMap(([k, v]) => {
      const dt = document.createElement('dt');
      dt.textContent = k;
      const dd = document.createElement('dd');
      dd.textContent = v;
      return [dt, dd];
    }),
  );
}

function renderControls(): void {
  const running = session !== null;
  ui.start.textContent = running ? 'Ferma' : 'Avvia';
  ui.start.dataset.running = String(running);
  ui.start.disabled = busy || (!running && checkSupport() !== null);
  ui.file.disabled = busy;
  ui.target.value = String(settings.targetBpm);
  ui.tolerance.value = String(settings.toleranceBpm);
  if (!running) setStatus('Fermo', 'idle');
}

function renderAll(): void {
  renderControls();
  renderReadout();
  renderAverage();
  renderDiagnostics();
}

function showError(message: string | null): void {
  ui.error.hidden = !message;
  ui.error.textContent = message ?? '';
}

// ---------- audio session ----------

function createHandler(sampleRate: number) {
  engine = new BpmEngine({ sampleRate, targetBpm: settings.targetBpm });
  latest = null;
  stats.reset();
  return (samples: Float32Array) => {
    if (!engine) return;
    const estimates = engine.process(samples);
    if (!estimates.length) return;
    for (const e of estimates) if (e.status === 'tracking') stats.add(e.bpm, e.level);
    latest = estimates[estimates.length - 1];
    renderReadout();
    renderAverage();
    renderDiagnostics();
  };
}

async function stop(): Promise<void> {
  const s = session;
  session = null;
  engine = null;
  renderAll();
  await wakeLock.disable();
  if (s) await s.stop();
  renderDiagnostics();
}

async function begin(starter: () => Promise<CaptureSession>): Promise<void> {
  if (busy) return;
  busy = true;
  showError(null);
  renderControls();
  try {
    if (session) await stop();
    session = await starter();
    await wakeLock.enable();
  } catch (err) {
    session = null;
    engine = null;
    showError(err instanceof CaptureError ? err.message : `Errore inatteso: ${String(err)}`);
  } finally {
    busy = false;
    renderAll();
  }
}

// ---------- events ----------

ui.start.addEventListener('click', () => {
  if (session) void stop();
  else void begin(() => startMicrophone(createHandler));
});

ui.file.addEventListener('change', () => {
  const file = ui.file.files?.[0];
  ui.file.value = '';
  if (file) void begin(() => startFile(file, createHandler, () => void stop()));
});

function setTarget(value: number): void {
  const target = normalizeTarget(value);
  if (target === null) {
    ui.target.value = String(settings.targetBpm);
    return;
  }
  settings = { ...settings, targetBpm: target };
  saveSettings(settings);
  engine?.setTargetBpm(target);
  ui.target.value = String(target);
  renderReadout();
}

ui.target.addEventListener('change', () => setTarget(Number(ui.target.value.replace(',', '.'))));
ui.targetMinus.addEventListener('click', () => setTarget(settings.targetBpm - 1));
ui.targetPlus.addEventListener('click', () => setTarget(settings.targetBpm + 1));

ui.tolerance.addEventListener('change', () => {
  settings = { ...settings, toleranceBpm: normalizeTolerance(Number(ui.tolerance.value)) };
  saveSettings(settings);
  renderReadout();
});

ui.resetAvg.addEventListener('click', () => {
  stats.reset();
  renderAverage();
});

// ---------- init ----------

const unsupported = checkSupport();
if (unsupported) {
  showError(unsupported.message);
  ui.fileLabel.setAttribute('aria-disabled', 'true');
}
renderAll();
