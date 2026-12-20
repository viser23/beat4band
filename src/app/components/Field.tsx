import type { ComponentChildren } from 'preact';

export function Field({ label, error, children }: { label: string; error?: string; children: ComponentChildren }) {
  return (
    <label class={`field${error ? ' invalid' : ''}`}>
      <span>{label}</span>
      {children}
      {error && <span class="field-error">{error}</span>}
    </label>
  );
}
