import { Mic } from 'lucide-preact';
import { classifyTempo, formatDelta, type ConfidenceLevel, type TempoEstimate } from '../../engine';
import { fmtBpm } from '../format';

const LEVEL_IT: Record<ConfidenceLevel, string> = { low: 'bassa', medium: 'media', high: 'alta' };
const LEVEL_BARS: Record<ConfidenceLevel, number> = { low: 1, medium: 2, high: 3 };

export interface ReadoutProps {
  estimate: TempoEstimate | null;
  running: boolean;
  targetBpm: number;
  toleranceBpm: number;
}

export interface ReadoutState {
  color: 'green' | 'yellow' | 'red' | 'gray';
  bpmText: string;
  verdict: string;
  delta: string;
  /** Waiting for the first estimate (or no signal yet). */
  listening: boolean;
  level: ConfidenceLevel | null;
  confidenceText: string;
}

export function readoutState({ estimate: e, running, targetBpm, toleranceBpm }: ReadoutProps): ReadoutState {
  const state: ReadoutState = {
    color: 'gray',
    bpmText: '—',
    verdict: running ? 'Sto ascoltando…' : 'Pronto',
    delta: '—',
    listening: running,
    level: null,
    confidenceText: '—',
  };
  if (!running || !e) return state;
  if (e.status === 'weak-signal') return { ...state, verdict: 'Segnale debole', listening: false };
  if (e.status === 'warming-up') return state;
  const fb = classifyTempo({ detectedBpm: e.bpm, level: e.level, targetBpm, toleranceBpm });
  return {
    color: fb.color,
    bpmText: e.bpm === null ? '—' : String(Math.round(e.bpm)),
    verdict: fb.label,
    delta: fb.delta === null ? '—' : formatDelta(fb.delta),
    listening: false,
    level: e.level,
    confidenceText: LEVEL_IT[e.level],
  };
}

function Confidence({ level }: { level: ConfidenceLevel | null }) {
  const on = level ? LEVEL_BARS[level] : 0;
  return (
    <span class="conf" role="img" aria-label={`Confidenza ${level ? LEVEL_IT[level] : 'non disponibile'}`} title="Indicatore euristico della qualità della stima, non una probabilità">
      {[1, 2, 3].map((n) => (
        <i key={n} class={n <= on ? 'on' : ''} />
      ))}
    </span>
  );
}

/** Large tempo display; when stopped shows a calm "ready" state instead of placeholders. */
export function Readout(props: ReadoutProps) {
  const s = readoutState(props);
  if (!props.running) {
    return (
      <section class="readout" data-color="gray">
        <div class="empty-state" style={{ padding: '1.25rem 0.5rem' }}>
          <div class="empty-icon" aria-hidden="true">
            <Mic size={30} />
          </div>
          <h2>Pronto ad ascoltare</h2>
          <p class="small">
            Appoggia il telefono vicino alla band e premi <b>Avvia</b>. Target {fmtBpm(props.targetBpm)} BPM, tolleranza ±{props.toleranceBpm}.
          </p>
        </div>
      </section>
    );
  }
  return (
    <section class="readout" data-color={s.color} aria-live="polite" aria-atomic="true">
      <div class="bpm-line">
        {s.listening ? (
          <span class="listening-dots" role="img" aria-label="In ascolto">
            <i />
            <i />
            <i />
          </span>
        ) : (
          <>
            <span class="bpm">{s.bpmText}</span>
            <span class="bpm-unit">BPM</span>
          </>
        )}
      </div>
      <div class="verdict">{s.verdict}</div>
      <div class="readout-meta">
        <div>
          <span class="k">Scarto</span>
          <span class="v">{s.delta}</span>
        </div>
        <div>
          <span class="k">Target</span>
          <span class="v">
            {fmtBpm(props.targetBpm)}
            <span class="faint" style={{ fontSize: '0.8125rem' }}>
              {' '}
              ±{props.toleranceBpm}
            </span>
          </span>
        </div>
        <div>
          <span class="k">Confidenza</span>
          <span class="v">
            <Confidence level={s.level} />
          </span>
        </div>
      </div>
    </section>
  );
}
