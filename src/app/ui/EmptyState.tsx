import type { ComponentChildren } from 'preact';

/** Explains what a section is for and offers the next action. */
export function EmptyState({ icon, title, children, actions }: { icon: ComponentChildren; title: string; children: ComponentChildren; actions?: ComponentChildren }) {
  return (
    <div class="empty-state">
      <div class="empty-icon" aria-hidden="true">
        {icon}
      </div>
      <h2>{title}</h2>
      <p>{children}</p>
      {actions && <div class="actions">{actions}</div>}
    </div>
  );
}
