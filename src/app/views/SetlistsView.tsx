import { ChevronRight, ListMusic, Play, Plus } from 'lucide-preact';
import type { Setlist } from '../../domain/types';
import { plural } from '../format';
import { useQuery } from '../hooks';
import { AppBar } from '../ui/AppBar';
import { EmptyState } from '../ui/EmptyState';

const MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

/** Today as ISO date (local time). */
export function todayIso(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

function DateTile({ date, upcoming }: { date: string | null; upcoming: boolean }) {
  if (!date) {
    return (
      <span class="lead lead-icon" aria-hidden="true">
        <ListMusic size={22} />
      </span>
    );
  }
  const [, m, d] = date.split('-').map(Number);
  return (
    <span class={`lead lead-date${upcoming ? ' upcoming' : ''}`} aria-hidden="true">
      <b>{d}</b>
      <small>{MONTHS[m - 1]}</small>
    </span>
  );
}

function SetlistRow({ s, upcoming }: { s: Setlist; upcoming: boolean }) {
  return (
    <li style={{ display: 'flex', alignItems: 'center' }}>
      <a class="item" href={`#/setlists/${s.id}`} style={{ flex: 1, minWidth: 0 }}>
        <DateTile date={s.date} upcoming={upcoming} />
        <div class="item-main">
          <div class="item-title">{s.name}</div>
          <div class="item-sub">{[plural(s.items.length, 'brano', 'brani'), s.venue, s.date ? new Date(`${s.date}T12:00`).getFullYear() : ''].filter(Boolean).join(' · ')}</div>
        </div>
        <ChevronRight size={20} class="chev" />
      </a>
      {s.items.length > 0 && (
        <a class="btn btn-icon" href={`#/live/setlist/${s.id}`} aria-label={`Suona ${s.name}`} style={{ marginRight: '0.5rem', color: 'var(--accent-strong)' }}>
          <Play size={20} fill="currentColor" />
        </a>
      )}
    </li>
  );
}

export function SetlistsView() {
  const setlists = useQuery((d) => d.setlists.list(), ['setlists']);
  const today = todayIso();
  const upcoming = (setlists ?? []).filter((s) => s.date && s.date >= today).sort((a, b) => a.date!.localeCompare(b.date!));
  const others = (setlists ?? []).filter((s) => !(s.date && s.date >= today)).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.updatedAt - a.updatedAt);
  return (
    <div class="view">
      <AppBar title="Scalette">
        <a class="btn btn-accent btn-pill btn-sm" href="#/setlists/new">
          <Plus size={18} /> Nuova
        </a>
      </AppBar>
      {setlists && setlists.length === 0 && (
        <EmptyState
          icon={<ListMusic size={30} />}
          title="Nessuna scaletta"
          actions={
            <a class="btn btn-accent btn-pill" href="#/setlists/new">
              <Plus size={18} /> Crea una scaletta
            </a>
          }
        >
          Metti in ordine i brani di una prova o di un concerto: durante il live l'app passa da sola al brano successivo.
        </EmptyState>
      )}
      {upcoming.length > 0 && (
        <section class="section">
          <h2 class="section-title">In programma</h2>
          <ul class="list">
            {upcoming.map((s) => (
              <SetlistRow key={s.id} s={s} upcoming />
            ))}
          </ul>
        </section>
      )}
      {others.length > 0 && (
        <section class="section">
          {upcoming.length > 0 && <h2 class="section-title">Altre scalette</h2>}
          <ul class="list">
            {others.map((s) => (
              <SetlistRow key={s.id} s={s} upcoming={false} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
