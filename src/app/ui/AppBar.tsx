import type { ComponentChildren } from 'preact';
import { ArrowLeft } from 'lucide-preact';

/** Sticky top bar: optional back link, title, trailing actions. */
export function AppBar({ title, back, children }: { title: ComponentChildren; back?: string; children?: ComponentChildren }) {
  return (
    <header class={`appbar${back ? ' has-back' : ''}`}>
      {back && (
        <a class="btn btn-icon" href={back} aria-label="Indietro">
          <ArrowLeft size={22} />
        </a>
      )}
      <h1>{title}</h1>
      {children && <div class="actions">{children}</div>}
    </header>
  );
}
