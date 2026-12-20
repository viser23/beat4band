export function Placeholder({ title }: { title: string }) {
  return (
    <div class="view">
      <header class="page-header">
        <h1>{title}</h1>
      </header>
      <p class="empty">In arrivo.</p>
    </div>
  );
}
