import { useEffect, useState } from 'preact/hooks';
import { ArrowDown, ArrowUp, Copy, ListMusic, Music, Play, Plus, Search, Trash2, X } from 'lucide-preact';
import { addSongs, duplicateSetlist, emptySetlist, resolveItems, validateSetlistName } from '../../domain/setlist';
import { moveItem, searchSongs, sortSongs } from '../../domain/song';
import type { Setlist } from '../../domain/types';
import { Field } from '../components/Field';
import { fmtBpm, fmtDate, plural } from '../format';
import { useQuery } from '../hooks';
import { navigate } from '../router';
import { data } from '../services/data';
import { showToast, showUndo } from '../services/toast';
import { AppBar } from '../ui/AppBar';
import { EmptyState } from '../ui/EmptyState';
import { Menu } from '../ui/Menu';
import { Sheet } from '../ui/Sheet';
import { SortableList } from '../ui/Sortable';

/** Set by «Crea e aggiungi i brani»: the editor of the new setlist opens the picker once loaded. */
let openPickerFor: string | null = null;

/** Multi-select song picker shown in a bottom sheet. */
function SongPicker({ open, onAdd, onClose }: { open: boolean; onAdd: (ids: string[]) => void; onClose: () => void }) {
  const songs = useQuery((d) => d.songs.list(), ['songs']);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  useEffect(() => {
    if (open) {
      setSelected([]);
      setQuery('');
    }
  }, [open]);
  const visible = songs ? sortSongs(searchSongs(songs, query), 'title') : [];
  const toggle = (id: string) => setSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  return (
    <Sheet open={open} onClose={onClose} title="Aggiungi brani">
      {songs?.length === 0 ? (
        <EmptyState
          icon={<Music size={30} />}
          title="Il repertorio è vuoto"
          actions={
            <a class="btn btn-accent btn-pill" href="#/songs/new">
              <Plus size={18} /> Nuovo brano
            </a>
          }
        >
          Crea prima i brani, poi aggiungili alla scaletta.
        </EmptyState>
      ) : (
        <div class="stack">
          <label class="row" style={{ position: 'relative' }}>
            <Search size={18} class="faint" style={{ position: 'absolute', left: '0.9rem', pointerEvents: 'none' }} />
            <input type="search" placeholder="Cerca" aria-label="Cerca brani da aggiungere" value={query} style={{ paddingLeft: '2.6rem' }} onInput={(e) => setQuery(e.currentTarget.value)} />
          </label>
          <ul class="list" style={{ maxHeight: '48dvh', overflowY: 'auto', background: 'var(--surface-2)' }}>
            {visible.map((s) => (
              <li key={s.id}>
                <label class="item" style={{ cursor: 'pointer' }}>
                  <input type="checkbox" class="tick" checked={selected.includes(s.id)} onChange={() => toggle(s.id)} />
                  <span class="item-main">
                    <span class="item-title">{s.title}</span>
                    {s.artist && <span class="item-sub">{s.artist}</span>}
                  </span>
                  <span class="item-value">{fmtBpm(s.bpm)}</span>
                </label>
              </li>
            ))}
          </ul>
          <button type="button" class="btn-accent btn-lg btn-block" disabled={!selected.length} onClick={() => onAdd(selected)}>
            {selected.length ? `Aggiungi ${plural(selected.length, 'brano', 'brani')}` : 'Seleziona i brani'}
          </button>
        </div>
      )}
    </Sheet>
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
        if (openPickerFor === s.id) {
          openPickerFor = null;
          setPicking(true);
        }
      });
  }, [id]);

  if (missing) {
    return (
      <div class="view">
        <AppBar title="Scaletta" back="#/setlists" />
        <EmptyState
          icon={<ListMusic size={30} />}
          title="Scaletta non trovata"
          actions={
            <a class="btn btn-pill" href="#/setlists">
              Torna alle scalette
            </a>
          }
        >
          Potrebbe essere stata eliminata.
        </EmptyState>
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
    openPickerFor = created.id;
    navigate(`/setlists/${created.id}`, { replace: true });
  };

  const duplicate = async () => {
    if (!setlist) return;
    const copy = await data().setlists.save(duplicateSetlist(setlist));
    showToast('Scaletta duplicata');
    navigate(`/setlists/${copy.id}`);
  };

  const remove = async () => {
    if (!setlist) return;
    await data().setlists.remove(setlist.id);
    navigate('/setlists');
    showUndo(`«${setlist.name}» eliminata`, () => void data().setlists.restore(setlist.id));
  };

  const resolved = setlist && songs ? resolveItems(form.items, songs) : [];
  const move = (from: number, to: number) => void persist({ items: moveItem(form.items, from, to - from) });

  const details = (
    <section class="surface stack">
      <Field label="Nome *" error={nameError}>
        <input
          value={form.name}
          maxLength={120}
          placeholder="es. Concerto al Circolo"
          onInput={(e) => setForm({ ...form, name: e.currentTarget.value })}
          onChange={(e) => void persist({ name: e.currentTarget.value })}
        />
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
    </section>
  );

  if (isNew) {
    return (
      <div class="view has-bar">
        <AppBar title="Nuova scaletta" back="#/setlists" />
        {details}
        <div class="action-bar">
          <div>
            <button type="button" class="btn-accent btn-lg btn-block" onClick={() => void create()}>
              Crea e aggiungi i brani
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div class="view">
      <AppBar title={form.name || 'Scaletta'} back="#/setlists">
        {form.items.length > 0 && (
          <a class="btn btn-accent btn-pill btn-sm" href={`#/live/setlist/${id}`}>
            <Play size={16} fill="currentColor" /> Suona
          </a>
        )}
        <Menu
          label="Altre azioni"
          items={[
            { label: 'Duplica', icon: <Copy size={18} />, onSelect: () => void duplicate() },
            { label: 'Elimina scaletta', icon: <Trash2 size={18} />, danger: true, onSelect: () => void remove() },
          ]}
        />
      </AppBar>
      {(form.date || form.venue) && <p class="subhead">{[form.date ? fmtDate(Date.parse(`${form.date}T12:00`)) : '', form.venue].filter(Boolean).join(' · ')}</p>}

      <section class="section">
        <div class="section-title">
          <span class="spacer">{plural(form.items.length, 'brano', 'brani')}</span>
          <button type="button" class="btn-quiet btn-sm btn-pill" style={{ color: 'var(--accent-strong)' }} onClick={() => setPicking(true)}>
            <Plus size={18} /> Aggiungi
          </button>
        </div>
        {form.items.length === 0 ? (
          <div class="surface">
            <EmptyState
              icon={<Music size={30} />}
              title="Scaletta vuota"
              actions={
                <button type="button" class="btn-accent btn-pill" onClick={() => setPicking(true)}>
                  <Plus size={18} /> Aggiungi brani
                </button>
              }
            >
              Scegli i brani dal repertorio; potrai riordinarli trascinandoli.
            </EmptyState>
          </div>
        ) : (
          <SortableList
            items={resolved}
            keyOf={(r) => r.item.id}
            labelOf={(r) => r.song?.title ?? 'brano non disponibile'}
            onMove={move}
            render={({ item, song }, i, handle) => (
              <div class={`item${song ? '' : ' unavailable'}`} style={{ paddingLeft: 0, paddingRight: 0, gap: '0.5rem' }}>
                {handle}
                <span class="lead lead-num" aria-hidden="true">
                  {i + 1}
                </span>
                <div class="item-main">
                  <div class="item-title">{song ? song.title : 'Brano non disponibile'}</div>
                  {song?.sections.length ? <div class="item-sub">{song.sections.map((s) => `${s.name} ${fmtBpm(s.bpm)}`).join(' · ')}</div> : null}
                </div>
                {song && <span class="item-value">{fmtBpm(song.bpm)}</span>}
                <Menu
                  label={`Azioni per ${song?.title ?? 'la voce'}`}
                  up={i > 2 && i >= resolved.length - 2}
                  items={[
                    { label: 'Sposta su', icon: <ArrowUp size={18} />, disabled: i === 0, onSelect: () => move(i, i - 1) },
                    { label: 'Sposta giù', icon: <ArrowDown size={18} />, disabled: i === resolved.length - 1, onSelect: () => move(i, i + 1) },
                    { label: 'Rimuovi dalla scaletta', icon: <X size={18} />, danger: true, onSelect: () => void persist({ items: form.items.filter((x) => x.id !== item.id) }) },
                  ]}
                />
              </div>
            )}
          />
        )}
        {form.items.length > 1 && <p class="section-note">Tieni premuta la maniglia a sinistra e trascina per cambiare l'ordine.</p>}
      </section>

      <section class="section">
        <h2 class="section-title">Dettagli</h2>
        {details}
      </section>

      <SongPicker
        open={picking}
        onClose={() => setPicking(false)}
        onAdd={(ids) => {
          setPicking(false);
          void persist({ items: addSongs(form.items, ids) });
          showToast(plural(ids.length, 'brano aggiunto', 'brani aggiunti'));
        }}
      />
    </div>
  );
}
