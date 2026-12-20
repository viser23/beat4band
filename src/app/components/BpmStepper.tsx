import { useEffect, useState } from 'preact/hooks';
import { normalizeBpm, parseDecimal } from '../../domain/values';
import { fmtBpm } from '../format';

export interface BpmStepperProps {
  value: number;
  onChange: (bpm: number) => void;
  label: string;
  id?: string;
}

/** BPM input with −1 / +1 buttons; accepts "120,5" or "120.5". */
export function BpmStepper({ value, onChange, label, id = 'bpm-stepper' }: BpmStepperProps) {
  const [text, setText] = useState(fmtBpm(value));
  useEffect(() => setText(fmtBpm(value)), [value]);
  const commit = (raw: number) => {
    const bpm = normalizeBpm(raw);
    if (bpm === null) setText(fmtBpm(value));
    else onChange(bpm);
  };
  return (
    <div class="field">
      <span id={`${id}-label`}>{label}</span>
      <div class="stepper">
        <button type="button" aria-label={`${label}: diminuisci di 1`} onClick={() => commit(value - 1)}>
          −1
        </button>
        <input
          id={id}
          aria-labelledby={`${id}-label`}
          inputMode="decimal"
          value={text}
          onInput={(e) => setText(e.currentTarget.value)}
          onChange={(e) => commit(parseDecimal(e.currentTarget.value))}
        />
        <button type="button" aria-label={`${label}: aumenta di 1`} onClick={() => commit(value + 1)}>
          +1
        </button>
      </div>
    </div>
  );
}
