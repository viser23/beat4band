import { useEffect, useState } from 'preact/hooks';
import { addSongs, duplicateSetlist, emptySetlist, resolveItems, validateSetlistName } from '../../domain/setlist';
import { moveItem, searchSongs, sortSongs } from '../../domain/song';
import type { Setlist } from '../../domain/types';
import { Field } from '../components/Field';
import { fmtBpm } from '../format';
import { useQuery } from '../hooks';
import { navigate } from '../router';
import { data } from '../services/data';
import { showToast, showUndo } from '../services/toast';

function SongPicker({ onAdd, onClose }: { onAdd: (ids: string[]) => void; onClose: () => void }) {
  const songs = useQuery((d) => d.songs.list(), ['songs']);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const visible = songs ? sortSongs(searchSongs(songs, query), 'title') : [];
  const toggle = (id: string) => setSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  return (
    <section class="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <div class="row">
        <h2 class="spacer" style={{ margin: 0 }}>
          Aggiungi brani
        </h2>
        <button type="button" class="btn-ghost" onClick={onClose}>
          Chiudi
        </button>
      </div>
      <input type="search" placeholder="Cerca" aria-label="Cerca brani da aggiungere" value={query} onInput={(e) => setQuery(e.currentTarget.value)} />
      {songs?.length === 0 && (
        <p class="muted">
          Il repertorio è vuoto. <a href="#/songs/new">Crea un brano</a>.
        </p>
      )}
      <ul class="list" style={{ maxHeight: '45vh', overflowY: 'auto' }}>
        {visible.map((s) => (
          <li key={s.id}>
            <label class="item check">
              <input type="checkbox" checked={selected.includes(s.id)} onChange={() => toggle(s.id)} />
              <span class="item-main item-title">{s.title}</span>
              <span class="item-bpm">{fmtBpm(s.bpm)}</span>
            </label>
          </li>
        ))}
      </ul>
      <button type="button" class="btn-primary" disabled={!selected.length} onClick={() => onAdd(selected)}>
        Aggiungi {selected.length ? `(${selected.length})` : ''}
      </button>
    </section>
  );
}

export function SetlistEditor({ id }: { id: string }) {
  const isNew = id === 'new';
  const [setlist, setSetlist] = useState<Setlist | null>(null);
  const [form, setForm] = useState({ ...emptySetlist() });
  const [nameError, setNameError] = useState<string>();
  const [picking, setPicking] = useState(false);
  const [missing, setMissing] = useState(false);
  const songs = useQuery((d) => d.songs.list(true), ['songs']);

  useEffect(() => {
    if (isNew) return;
    void data()
      .setlists.get(id)
      .then((s) => {
        if (!s || s.deletedAt !== null) return setMissing(true);
        setSetlist(s);
        setForm(s);
      });
  }, [id]);

  if (missing) {
    return (
      <div class="view">
        <p class="empty">Scaletta non trovata.</p>
        <a class="btn" href="#/setlists">
          Torna alle scalette
        </a>
      </div>
    );
  }
  if (!isNew && !setlist) return <div class="view" />;

  /** Saves metadata/items immediately (existing setlists auto-save). */
  const persist = async (patch: Partial<Setlist>) => {
    const next = { ...form, ...patch };
    setForm(next);
    const err = validateSetlistName(next.name);
    setNameError(err);
    if (err || isNew || !setlist) return;
    setSetlist(await data().setlists.save({ ...setlist, ...next, name: next.name.trim() }));
  };

  const create = async () => {
    const err = validateSetlistName(form.name);
    setNameError(err);
    if (err) return;
    const created = await data().setlists.save({ ...form, name: form.name.trim() });
    navigate(`/setlists/${created.id}`, { replace: true });
  };

  const resolved = setlist && songs ? resolveItems(form.items, songs) : [];

  return (
    <div class="view">
      <header class="page-header">
        <a class="btn btn-ghost icon-btn" href="#/setlists" aria-label="Indietro">
          ←
        </a>
        <h1>{isNew ? 'Nuova scaletta' : form.name || 'Scaletta'}</h1>
        {setlist && setlist.items.length > 0 && (
          <a class="btn btn-primary" href={`#/live/setlist/${setlist.id}`}>
            ▶ Suona
          </a>
        )}
      </header>

      <section class="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <Field label="Nome *" error={nameError}>
          <input value={form.name} maxLength={120} onInput={(e) => setForm({ ...form, name: e.currentTarget.value })} onChange={(e) => void persist({ name: e.currentTarget.value })} />
        </Field>
        <div class="grid-2">
          <Field label="Data">
            <input type="date" value={form.date ?? ''} onChange={(e) => void persist({ date: e.currentTarget.value || null })} />
          </Field>
          <Field label="Luogo">
            <input value={form.venue} onInput={(e) => setForm({ ...form, venue: e.currentTarget.value })} onChange={(e) => void persist({ venue: e.currentTarget.value })} />
          </Field>
        </div>
        <Field label="Note">
          <textarea value={form.notes} onInput={(e) => setForm({ ...form, notes: e.currentTarget.value })} onChange={(e) => void persist({ notes: e.currentTarget.value })} />
        </Field>
        {isNew && (
          <button type="button" class="btn-primary btn-big" onClick={() => void create()}>
            Crea scaletta
          </button>
        )}
      </section>

      {setlist && (
        <>
          <div class="row">
            <h2 class="spacer" style={{ fontSize: '1rem' }}>
              {form.items.length} brani
            </h2>
            {!picking && (
              <button type="button" onClick={() => setPicking(true)}>
                + Aggiungi brani
              </button>
            )}
          </div>
          {picking && (
            <SongPicker
              onClose={() => setPicking(false)}
              onAdd={(ids) => {
                setPicking(false);
                void persist({ items: addSongs(form.items, ids) });
              }}
            />
          )}
          <ol class="list">
            {resolved.map(({ item, song }, i) => (
              <li key={item.id} class={`item${song ? '' : ' unavailable'}`}>
                <span class="muted num" style={{ width: '1.5rem' }}>
                  {i + 1}
                </span>
                <div class="item-main">
                  <div class="item-title">{song ? song.title : 'Brano non disponibile'}</div>
                  {song?.sections.length ? <div class="item-sub">{song.sections.map((s) => `${s.name} ${fmtBpm(s.bpm)}`).join(' · ')}</div> : null}
                </div>
                {song && <span class="item-bpm">{fmtBpm(song.bpm)}</span>}
                <button type="button" class="icon-btn" aria-label="Sposta su" disabled={i === 0} onClick={() => void persist({ items: moveItem(form.items, i, -1) })}>
                  ↑
                </button>
                <button type="button" class="icon-btn" aria-label="Sposta giù" disabled={i === form.items.length - 1} onClick={() => void persist({ items: moveItem(form.items, i, 1) })}>
                  ↓
                </button>
                <button type="button" class="icon-btn" aria-label="Rimuovi dalla scaletta" onClick={() => void persist({ items: form.items.filter((x) => x.id !== item.id) })}>
                  ✕
                </button>
              </li>
            ))}
          </ol>
          <div class="grid-2">
            <button
              type="button"
              onClick={async () => {
                const copy = await data().setlists.save(duplicateSetlist(setlist));
                showToast('Scaletta duplicata');
                navigate(`/setlists/${copy.id}`);
              }}
            >
              Duplica
            </button>
            <button
              type="button"
              style={{ color: 'var(--red)' }}
              onClick={async () => {
                await data().setlists.remove(setlist.id);
                navigate('/setlists');
                showUndo(`«${setlist.name}» eliminata`, () => void data().setlists.restore(setlist.id));
              }}
            >
              Elimina
            </button>
          </div>
        </>
      )}
    </div>
  );
}
