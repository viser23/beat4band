import { classifyTempo, formatDelta, type ConfidenceLevel, type TempoEstimate } from '../../engine';
import { fmt2 } from '../format';

const LEVEL_IT: Record<ConfidenceLevel, string> = { low: 'bassa', medium: 'media', high: 'alta' };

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
  confidence: number;
  confidenceText: string;
}

export function readoutState({ estimate: e, running, targetBpm, toleranceBpm }: ReadoutProps): ReadoutState {
  const state: ReadoutState = {
    color: 'gray',
    bpmText: '—',
    verdict: running ? 'Sto ascoltando…' : 'Premi «Avvia» per ascoltare',
    delta: '—',
    confidence: 0,
    confidenceText: '—',
  };
  if (!running || !e) return state;
  if (e.status === 'weak-signal') return { ...state, verdict: 'Segnale debole' };
  if (e.status === 'warming-up') return state;
  const fb = classifyTempo({ detectedBpm: e.bpm, level: e.level, targetBpm, toleranceBpm });
  return {
    color: fb.color,
    bpmText: e.bpm === null ? '—' : String(Math.round(e.bpm)),
    verdict: fb.label,
    delta: fb.delta === null ? '—' : `${formatDelta(fb.delta)} BPM`,
    confidence: e.confidence,
    confidenceText: `${LEVEL_IT[e.level]} (${fmt2(e.confidence)})`,
  };
}

export function Readout(props: ReadoutProps) {
  const s = readoutState(props);
  return (
    <section class="readout" data-color={s.color} aria-live="polite">
      <div class="bpm-line">
        <span class="bpm">{s.bpmText}</span>
        <span class="bpm-unit">BPM</span>
      </div>
      <div class="verdict">{s.verdict}</div>
      <div class="delta-line">
        <span>Scarto</span>
        <strong>{s.delta}</strong>
      </div>
      <div class="confidence" title="Indicatore euristico, non una probabilità statistica">
        <span>Confidenza</span>
        <div class="meter">
          <div class="meter-fill" style={{ width: `${Math.round(s.confidence * 100)}%` }} />
        </div>
        <span>{s.confidenceText}</span>
      </div>
    </section>
  );
}
