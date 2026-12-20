import { fmtDate } from '../format';
import { useQuery } from '../hooks';

export function SetlistsView() {
  const setlists = useQuery(async (d) => {
    const all = await d.setlists.list();
    return all.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.updatedAt - a.updatedAt);
  }, ['setlists']);
  return (
    <div class="view">
      <header class="page-header">
        <h1>Scalette</h1>
        <a class="btn btn-primary" href="#/setlists/new">
          + Nuova scaletta
        </a>
      </header>
      {setlists && setlists.length === 0 && <p class="empty">Nessuna scaletta. Creane una e aggiungi i brani dal repertorio.</p>}
      <ul class="list">
        {setlists?.map((s) => (
          <li key={s.id}>
            <a class="item" href={`#/setlists/${s.id}`}>
              <div class="item-main">
                <div class="item-title">{s.name}</div>
                <div class="item-sub">
                  {[s.date ? fmtDate(Date.parse(s.date)) : '', s.venue, `${s.items.length} brani`].filter(Boolean).join(' · ')}
                </div>
              </div>
              <span aria-hidden="true">›</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
