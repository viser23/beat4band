import { useEffect, useRef, useState } from 'preact/hooks';
import { Music, Play, Plus, Timer, Trash2, X } from 'lucide-preact';
import type { Draft } from '../../data/repository';
import { cleanSong, emptySong, moveItem, newSection, SECTION_NAME_SUGGESTIONS, validateSong, type SongErrors } from '../../domain/song';
import { TapTempo } from '../../domain/tap-tempo';
import { TIME_SIGNATURES, TOLERANCE_OPTIONS, type Song, type TimeSignature } from '../../domain/types';
import { parseDecimal } from '../../domain/values';
import { Field } from '../components/Field';
import { AppBar } from '../ui/AppBar';
import { EmptyState } from '../ui/EmptyState';
import { Menu } from '../ui/Menu';
import { SortableList } from '../ui/Sortable';
import { fmtBpm } from '../format';
import { navigate } from '../router';
import { data, settings } from '../services/data';
import { showToast, showUndo } from '../services/toast';

interface SectionForm {
  id: string;
  name: string;
  bpm: string;
}

interface SongForm {
  title: string;
  artist: string;
  bpm: string;
  timeSignature: TimeSignature;
  key: string;
  tolerance: string;
  notes: string;
  sections: SectionForm[];
}

function toForm(s: Draft<Song>): SongForm {
  return {
    title: s.title,
    artist: s.artist,
    bpm: fmtBpm(s.bpm),
    timeSignature: s.timeSignature,
    key: s.key,
    tolerance: s.toleranceBpm === null ? '' : String(s.toleranceBpm),
    notes: s.notes,
    sections: s.sections.map((x) => ({ id: x.id, name: x.name, bpm: fmtBpm(x.bpm) })),
  };
}

function fromForm(f: SongForm, base: Draft<Song>): Draft<Song> {
  return {
    ...base,
    title: f.title,
    artist: f.artist,
    bpm: parseDecimal(f.bpm),
    timeSignature: f.timeSignature,
    key: f.key,
    toleranceBpm: f.tolerance === '' ? null : Number(f.tolerance),
    notes: f.notes,
    sections: f.sections.map((x) => ({ id: x.id, name: x.name, bpm: parseDecimal(x.bpm) })),
  };
}

function TapButton({ onBpm }: { onBpm: (bpm: number) => void }) {
  const tap = useRef(new TapTempo());
  const [label, setLabel] = useState('Tap tempo');
  return (
    <button
      type="button"
      aria-label="Tap tempo: tocca a tempo almeno 4 volte"
      style={{ minHeight: '3rem' }}
      onPointerDown={(e) => {
        e.preventDefault();
        const bpm = tap.current.tap(performance.now());
        if (bpm !== null) {
          onBpm(bpm);
          setLabel(`Tap · ${fmtBpm(bpm)}`);
        } else setLabel(`Tap… ${tap.current.count}/4`);
      }}
    >
      <Timer size={18} /> {label}
    </button>
  );
}

export function SongEditor({ id }: { id: string }) {
  const isNew = id === 'new';
  const [base, setBase] = useState<Draft<Song> | null>(isNew ? emptySong() : null);
  const [form, setForm] = useState<SongForm | null>(isNew ? toForm(emptySong()) : null);
  const [errors, setErrors] = useState<SongErrors>({});
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (isNew) return;
    void data()
      .songs.get(id)
      .then((s) => {
        if (!s || s.deletedAt !== null) return setMissing(true);
        setBase(s);
        setForm(toForm(s));
      });
  }, [id]);

  if (missing) {
    return (
      <div class="view">
        <AppBar title="Brano" back="#/songs" />
        <EmptyState
          icon={<Music size={30} />}
          title="Brano non trovato"
          actions={
            <a class="btn btn-pill" href="#/songs">
              Torna al repertorio
            </a>
          }
        >
          Potrebbe essere stato eliminato.
        </EmptyState>
      </div>
    );
  }
  if (!form || !base) return <div class="view" />;

  const set = (patch: Partial<SongForm>) => setForm({ ...form, ...patch });
  const setSection = (i: number, patch: Partial<SectionForm>) => set({ sections: form.sections.map((s, j) => (j === i ? { ...s, ...patch } : s)) });

  const save = async () => {
    const draft = fromForm(form, base);
    const errs = validateSong(draft);
    setErrors(errs);
    if (Object.keys(errs).length) {
      document.querySelector<HTMLElement>('.field.invalid input, .section-row .field-error')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    await data().songs.save(cleanSong(draft));
    showToast(isNew ? 'Brano aggiunto' : 'Brano salvato');
    navigate('/songs');
  };

  const remove = async () => {
    if (!base.id) return;
    const songId = base.id;
    await data().songs.remove(songId);
    navigate('/songs');
    showUndo(`«${base.title}» eliminato`, () => void data().songs.restore(songId));
  };

  const addSection = () => {
    const used = new Set(form.sections.map((s) => s.name));
    const name = SECTION_NAME_SUGGESTIONS.find((n) => !used.has(n)) ?? 'Sezione';
    const s = newSection(name, Number.isFinite(parseDecimal(form.bpm)) ? parseDecimal(form.bpm) : 120);
    set({ sections: [...form.sections, { id: s.id, name: s.name, bpm: fmtBpm(s.bpm) }] });
  };

  const sectionError = (i: number) => errors[`sections.${i}.name`] ?? errors[`sections.${i}.bpm`];

  return (
    <div class="view has-bar">
      <AppBar title={isNew ? 'Nuovo brano' : form.title || 'Brano'} back="#/songs">
        {!isNew && (
          <>
            <a class="btn btn-quiet btn-pill btn-sm" href={`#/live/song/${id}`}>
              <Play size={16} fill="currentColor" /> Suona
            </a>
            <Menu label="Altre azioni" items={[{ label: 'Elimina brano', icon: <Trash2 size={18} />, danger: true, onSelect: () => void remove() }]} />
          </>
        )}
      </AppBar>

      <form
        id="song-form"
        class="stack"
        style={{ gap: '1.25rem' }}
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
        noValidate
      >
        <section class="surface stack">
          <Field label="Titolo *" error={errors.title}>
            <input value={form.title} maxLength={120} placeholder="es. Strade di notte" onInput={(e) => set({ title: e.currentTarget.value })} />
          </Field>
          <Field label="Artista">
            <input value={form.artist} onInput={(e) => set({ artist: e.currentTarget.value })} />
          </Field>
        </section>

        <section class="section">
          <h2 class="section-title">Tempo</h2>
          <div class="surface stack">
            <div class="grid-2" style={{ alignItems: 'end' }}>
              <Field label="BPM *" error={errors.bpm}>
                <input
                  inputMode="decimal"
                  value={form.bpm}
                  class="display"
                  style={{ fontSize: '1.375rem', fontWeight: 700 }}
                  onInput={(e) => set({ bpm: e.currentTarget.value })}
                />
              </Field>
              <TapButton onBpm={(bpm) => set({ bpm: fmtBpm(bpm) })} />
            </div>
            <div class="grid-2">
              <Field label="Metro" error={errors.timeSignature}>
                <select value={form.timeSignature} onChange={(e) => set({ timeSignature: e.currentTarget.value as TimeSignature })}>
                  {TIME_SIGNATURES.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </Field>
              <Field label="Tolleranza" error={errors.toleranceBpm}>
                <select value={form.tolerance} onChange={(e) => set({ tolerance: e.currentTarget.value })}>
                  <option value="">Predef. ±{settings.value.toleranceBpm}</option>
                  {TOLERANCE_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      ±{t} BPM
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </div>
        </section>

        <section class="section">
          <h2 class="section-title">Sezioni a tempo diverso</h2>
          <datalist id="section-names">
            {SECTION_NAME_SUGGESTIONS.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
          {form.sections.length > 0 && (
            <SortableList
              items={form.sections}
              keyOf={(s) => s.id}
              labelOf={(s) => s.name || 'sezione'}
              onMove={(from, to) => set({ sections: moveItem(form.sections, from, to - from) })}
              render={(s, i, handle) => (
                <>
                  <div class="section-row">
                    {handle}
                    <input aria-label={`Nome sezione ${i + 1}`} list="section-names" value={s.name} onInput={(e) => setSection(i, { name: e.currentTarget.value })} />
                    <input
                      aria-label={`BPM sezione ${i + 1}`}
                      inputMode="decimal"
                      value={s.bpm}
                      class="display"
                      style={{ fontWeight: 700, textAlign: 'center' }}
                      onInput={(e) => setSection(i, { bpm: e.currentTarget.value })}
                    />
                    <button type="button" class="btn-icon" aria-label={`Elimina sezione ${s.name}`} onClick={() => set({ sections: form.sections.filter((_, j) => j !== i) })}>
                      <X size={20} />
                    </button>
                  </div>
                  {sectionError(i) && (
                    <p class="field-error" style={{ padding: '0 0.75rem 0.5rem 3.25rem' }}>
                      {sectionError(i)}
                    </p>
                  )}
                </>
              )}
            />
          )}
          <button type="button" class="btn-block" onClick={addSection}>
            <Plus size={18} /> Aggiungi sezione
          </button>
          <p class="section-note">
            {form.sections.length
              ? 'Durante il live la sezione avanza da sola quando cambiate tempo. Trascina la maniglia per riordinare.'
              : 'Ad esempio strofa a 92 e ritornello a 100: durante il live il target segue la sezione.'}
          </p>
        </section>

        <section class="section">
          <h2 class="section-title">Altro</h2>
          <div class="surface stack">
            <Field label="Tonalità">
              <input value={form.key} placeholder="es. La minore" onInput={(e) => set({ key: e.currentTarget.value })} />
            </Field>
            <Field label="Note">
              <textarea value={form.notes} placeholder="Attacco, cambi, indicazioni per la band…" onInput={(e) => set({ notes: e.currentTarget.value })} />
            </Field>
          </div>
        </section>
      </form>

      <div class="action-bar">
        <div class="stack-sm">
          {Object.keys(errors).length > 0 && (
            <p class="field-error center" role="alert">
              Correggi i campi evidenziati.
            </p>
          )}
          <button type="submit" form="song-form" class="btn-accent btn-lg btn-block">
            {isNew ? 'Aggiungi brano' : 'Salva'}
          </button>
        </div>
      </div>
    </div>
  );
}
