import { signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import { AudioLines, BarChart3, BookOpen, Drum, FileDown, History, Mic2, Music, Pencil, Shuffle, Trash2 } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { deletePerformance, deleteSession, reassignPerformance, sessionTitle } from '../../domain/history';
import { sortSongs } from '../../domain/song';
import { SESSION_KIND_LABEL, type Performance, type Session, type SessionKind } from '../../domain/types';
import { csvDateTime } from '../../portability/csv';
import { performancesCsv, samplesCsv } from '../../portability/tables';
import { pooledInTolerance } from '../../stats/history';
import { withFreshStats } from '../../stats/performance';
import { BpmChart } from '../charts/BpmChart';
import { Field } from '../components/Field';
import { PerformanceRow, toleranceClass } from '../components/SessionSummary';
import { fmt1, fmtDateTime, fmtDuration, fmtPct, fmtSigned, fmtTime, plural } from '../format';
import { useQuery } from '../hooks';
import { navigate } from '../router';
import { data } from '../services/data';
import { activeSession } from '../services/live';
import { CSV_TYPE, shareFile } from '../services/share';
import { showToast, showUndo } from '../services/toast';
import { AppBar } from '../ui/AppBar';
import { EmptyState } from '../ui/EmptyState';
import { Menu } from '../ui/Menu';
import { Sheet } from '../ui/Sheet';

const KINDS = Object.entries(SESSION_KIND_LABEL) as [SessionKind, string][];
const KIND_ICON: Record<SessionKind, ComponentChildren> = {
  rehearsal: <Drum size={22} />,
  gig: <Mic2 size={22} />,
  practice: <BookOpen size={22} />,
};
/** Kind filter of the session list (kept while navigating). */
const kindFilter = signal<SessionKind | null>(null);
const monthFmt = new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric' });
const dayFmt = new Intl.DateTimeFormat('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });

/** "Sessioni | Statistiche" switch shared by the history and stats screens. */
export function HistoryTabs({ current }: { current: 'history' | 'stats' }) {
  return (
    <nav class="segmented" aria-label="Sezione dello storico">
      <a href="#/history" aria-current={current === 'history' ? 'page' : undefined}>
        <History size={18} /> Sessioni
      </a>
      <a href="#/stats" aria-current={current === 'stats' ? 'page' : undefined}>
        <BarChart3 size={18} /> Statistiche
      </a>
    </nav>
  );
}

function NotFound({ what, back }: { what: string; back: string }) {
  return (
    <div class="view">
      <AppBar title="Storico" back={back} />
      <EmptyState
        icon={<History size={30} />}
        title={`${what} non trovata`}
        actions={
          <a class="btn btn-pill" href={back}>
            Indietro
          </a>
        }
      >
        Potrebbe essere stata eliminata.
      </EmptyState>
    </div>
  );
}

async function exportCsv(what: string, csv: string, when: number) {
  const name = `${what}-${csvDateTime(when).slice(0, 10)}.csv`;
  if ((await shareFile(name, csv, CSV_TYPE)) === 'downloaded') showToast(`File «${name}» scaricato`);
}

export function HistoryView() {
  const result = useQuery(
    async (d) => {
      const [sessions, perfs] = await Promise.all([d.sessions.list(), d.performances.list()]);
      const bySession = new Map<string, Performance[]>();
      for (const p of perfs.map(withFreshStats)) bySession.set(p.sessionId, [...(bySession.get(p.sessionId) ?? []), p]);
      return { sessions: sessions.sort((a, b) => b.startedAt - a.startedAt), bySession };
    },
    ['sessions', 'performances'],
  );
  const filter = kindFilter.value;
  const visible = result?.sessions.filter((s) => !filter || s.kind === filter) ?? [];
  const groups: { month: string; sessions: Session[] }[] = [];
  for (const s of visible) {
    const month = monthFmt.format(s.startedAt);
    if (groups[groups.length - 1]?.month !== month) groups.push({ month, sessions: [] });
    groups[groups.length - 1].sessions.push(s);
  }
  return (
    <div class="view">
      <AppBar title="Storico" />
      <HistoryTabs current="history" />
      {result && result.sessions.length === 0 ? (
        <EmptyState
          icon={<History size={30} />}
          title="Ancora nessuna sessione"
          actions={
            <a class="btn btn-accent btn-pill" href="#/live">
              <AudioLines size={18} /> Vai al Live
            </a>
          }
        >
          Ogni prova, concerto o sessione di studio ascoltata dal Live finisce qui, brano per brano, con il grafico del tempo.
        </EmptyState>
      ) : (
        <>
          <div class="chips" role="group" aria-label="Filtra per tipo">
            <button type="button" class="chip" aria-pressed={filter === null} onClick={() => (kindFilter.value = null)}>
              Tutte
            </button>
            {KINDS.map(([kind, label]) => (
              <button key={kind} type="button" class="chip" aria-pressed={filter === kind} onClick={() => (kindFilter.value = kind)}>
                {label}
              </button>
            ))}
          </div>
          {result && visible.length === 0 && <p class="center muted" style={{ padding: '2rem 1rem' }}>Nessuna sessione di questo tipo.</p>}
          {groups.map((g) => (
            <section key={g.month} class="section">
              <h2 class="section-title">{g.month}</h2>
              <ul class="list">
                {g.sessions.map((s) => {
                  const perfs = result!.bySession.get(s.id) ?? [];
                  const ratio = pooledInTolerance(perfs);
                  const live = activeSession.value?.id === s.id;
                  return (
                    <li key={s.id}>
                      <a class="item" href={`#/history/${s.id}`}>
                        <span class="lead lead-icon" aria-label={SESSION_KIND_LABEL[s.kind]}>
                          {KIND_ICON[s.kind]}
                        </span>
                        <div class="item-main">
                          <div class="item-title">{sessionTitle(s, undefined, SESSION_KIND_LABEL[s.kind])}</div>
                          <div class="item-sub">
                            {dayFmt.format(s.startedAt)} · {fmtTime(s.startedAt)} · {plural(perfs.length, 'brano', 'brani')}
                          </div>
                        </div>
                        {live ? (
                          <span class="badge ok">in corso</span>
                        ) : (
                          ratio !== null && (
                            <span class={`badge ${toleranceClass(ratio)}`} title="Tempo in tolleranza">
                              {fmtPct(ratio)}
                            </span>
                          )
                        )}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {visible.length > 0 && <p class="section-note center">La percentuale indica il tempo suonato entro la tolleranza.</p>}
        </>
      )}
    </div>
  );
}

function EditSession({ session, open, onClose, onSave }: { session: Session; open: boolean; onClose: () => void; onSave: (patch: Partial<Session>) => void }) {
  const [form, setForm] = useState({ title: session.title, kind: session.kind, notes: session.notes });
  useEffect(() => {
    if (open) setForm({ title: session.title, kind: session.kind, notes: session.notes });
  }, [open]);
  return (
    <Sheet open={open} onClose={onClose} title="Modifica sessione">
      <form
        class="stack"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({ title: form.title.trim(), kind: form.kind, notes: form.notes });
        }}
      >
        <Field label="Titolo">
          <input value={form.title} maxLength={120} onInput={(e) => setForm({ ...form, title: e.currentTarget.value })} />
        </Field>
        <div class="field">
          <span>Tipo</span>
          <div class="segmented" role="group" aria-label="Tipo di sessione">
            {KINDS.map(([kind, label]) => (
              <button key={kind} type="button" aria-pressed={form.kind === kind} onClick={() => setForm({ ...form, kind })}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <Field label="Note">
          <textarea value={form.notes} placeholder="Com'è andata, cosa provare la prossima volta…" onInput={(e) => setForm({ ...form, notes: e.currentTarget.value })} />
        </Field>
        <button type="submit" class="btn-accent btn-lg btn-block">
          Salva
        </button>
      </form>
    </Sheet>
  );
}

export function SessionView({ id }: { id: string }) {
  const [session, setSession] = useState<Session | null>(null);
  const [missing, setMissing] = useState(false);
  const [editing, setEditing] = useState(false);
  const perfs = useQuery(
    (d) => d.performances.listByIndex('bySession', id).then((ps) => ps.map(withFreshStats).sort((a, b) => a.startedAt - b.startedAt)),
    ['performances'],
    [id],
  );

  useEffect(() => {
    void data()
      .sessions.get(id)
      .then((s) => (!s || s.deletedAt !== null ? setMissing(true) : setSession(s)));
  }, [id]);

  if (missing) return <NotFound what="Sessione" back="#/history" />;
  if (!session) return <div class="view" />;

  const live = activeSession.value?.id === session.id;
  const save = async (patch: Partial<Session>) => {
    setSession(await data().sessions.save({ ...session, ...patch }));
    setEditing(false);
    showToast('Sessione aggiornata');
  };
  const remove = async () => {
    const undo = await deleteSession(data(), session.id);
    navigate('/history', { replace: true });
    showUndo('Sessione eliminata', () => void undo());
  };
  const ratio = perfs ? pooledInTolerance(perfs) : null;
  const played = perfs?.reduce((s, p) => s + (p.stats?.durationSec ?? 0), 0) ?? 0;
  const hasPerfs = !!perfs && perfs.length > 0;

  return (
    <div class="view">
      <AppBar title={sessionTitle(session, undefined, SESSION_KIND_LABEL[session.kind])} back="#/history">
        <Menu
          label="Altre azioni"
          items={[
            { label: 'Modifica', icon: <Pencil size={18} />, onSelect: () => setEditing(true) },
            { label: 'Esporta esecuzioni (CSV)', icon: <FileDown size={18} />, hidden: !hasPerfs, onSelect: () => void exportCsv('esecuzioni', performancesCsv(perfs!, [session]), session.startedAt) },
            { label: 'Esporta campioni (CSV)', icon: <FileDown size={18} />, hidden: !hasPerfs, onSelect: () => void exportCsv('campioni', samplesCsv(perfs!), session.startedAt) },
            { label: 'Elimina sessione', icon: <Trash2 size={18} />, danger: true, disabled: live, onSelect: () => void remove() },
          ]}
        />
      </AppBar>
      <p class="subhead">
        {SESSION_KIND_LABEL[session.kind]} · {fmtDateTime(session.startedAt)}
        {session.endedAt ? `–${fmtTime(session.endedAt)}` : live ? ' · in corso' : ''}
      </p>

      {hasPerfs && (
        <div class="kpis three">
          <div class="kpi">
            <span class="k">Brani</span>
            <span class="v">{perfs.length}</span>
          </div>
          <div class="kpi">
            <span class="k">Suonato</span>
            <span class="v">{fmtDuration(played)}</span>
          </div>
          <div class="kpi">
            <span class="k">In tempo</span>
            <span class={`v ${toleranceClass(ratio)}`}>{ratio === null ? '—' : fmtPct(ratio)}</span>
          </div>
        </div>
      )}

      {session.notes && (
        <section class="surface">
          <p class="muted small" style={{ whiteSpace: 'pre-wrap' }}>
            {session.notes}
          </p>
        </section>
      )}

      <section class="section">
        <h2 class="section-title">Esecuzioni</h2>
        {perfs?.length === 0 ? (
          <div class="surface">
            <EmptyState icon={<Music size={30} />} title="Nessuna esecuzione">
              Un brano viene registrato quando l'app riconosce almeno 15 secondi di tempo stabile.
            </EmptyState>
          </div>
        ) : (
          <ul class="list">
            {perfs?.map((p) => (
              <li key={p.id}>
                <PerformanceRow p={p} />
              </li>
            ))}
          </ul>
        )}
      </section>
      {live && <p class="section-note">La sessione è in corso: terminala dal Live per poterla eliminare.</p>}

      <EditSession session={session} open={editing} onClose={() => setEditing(false)} onSave={(patch) => void save(patch)} />
    </div>
  );
}

function Kpi({ label, value, cls = '' }: { label: string; value: ComponentChildren; cls?: string }) {
  return (
    <div class="kpi">
      <span class="k">{label}</span>
      <span class={`v ${cls}`}>{value}</span>
    </div>
  );
}

const FREE = '';

function Reassign({ perf, open, onClose }: { perf: Performance; open: boolean; onClose: () => void }) {
  const songs = useQuery((d) => d.songs.list().then((s) => sortSongs(s, 'title')), ['songs']);
  const [choice, setChoice] = useState(perf.songId ?? FREE);
  useEffect(() => {
    if (open) setChoice(perf.songId ?? FREE);
  }, [open]);
  const known = !perf.songId || songs?.some((s) => s.id === perf.songId);
  return (
    <Sheet open={open} onClose={onClose} title="Assegna a un altro brano">
      <div class="stack">
        <Field label="Brano">
          <select value={choice} onChange={(e) => setChoice(e.currentTarget.value)}>
            <option value={FREE}>Ascolto libero</option>
            {!known && <option value={perf.songId!}>{perf.songTitle} (eliminato)</option>}
            {songs?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </Field>
        <p class="field-hint">Le metriche restano calcolate sul target registrato; l'esecuzione verrà contata nelle statistiche del brano scelto.</p>
        <button
          type="button"
          class="btn-accent btn-lg btn-block"
          disabled={choice === (perf.songId ?? FREE)}
          onClick={async () => {
            await reassignPerformance(data(), perf.id, choice || null);
            onClose();
            showToast('Esecuzione riassegnata');
          }}
        >
          Assegna
        </button>
      </div>
    </Sheet>
  );
}

export function PerformanceView({ sessionId, id }: { sessionId: string; id: string }) {
  const perf = useQuery((d) => d.performances.get(id).then((p) => (p ? withFreshStats(p) : null)), ['performances'], [id]);
  const [reassigning, setReassigning] = useState(false);
  const back = `#/history/${sessionId}`;

  if (perf === undefined) return <div class="view" />;
  if (!perf || perf.deletedAt !== null) return <NotFound what="Esecuzione" back={back} />;

  const st = perf.stats;
  const scarce = st !== null && st.validRatio < 0.5;
  const remove = async () => {
    const undo = await deletePerformance(data(), perf.id);
    navigate(`/history/${sessionId}`, { replace: true });
    showUndo('Esecuzione eliminata', () => void undo());
  };
  const n = (v: number | null | undefined, f: (x: number) => string) => (v == null ? '—' : f(v));

  return (
    <div class="view">
      <AppBar title={perf.songTitle} back={back}>
        <Menu
          label="Altre azioni"
          items={[
            { label: 'Assegna a un altro brano', icon: <Shuffle size={18} />, onSelect: () => setReassigning(true) },
            { label: 'Statistiche del brano', icon: <BarChart3 size={18} />, hidden: !perf.songId, onSelect: () => navigate(`/stats/songs/${perf.songId}`) },
            { label: 'Elimina esecuzione', icon: <Trash2 size={18} />, danger: true, onSelect: () => void remove() },
          ]}
        />
      </AppBar>
      <p class="subhead">
        {fmtDateTime(perf.startedAt)} · {fmtDuration(st?.durationSec ?? (perf.endedAt - perf.startedAt) / 1000)} · tolleranza ±{perf.toleranceBpm}
        {perf.status === 'recording' && ' · registrazione interrotta'}
      </p>

      {st && (
        <div class="kpis">
          <Kpi label="In tempo" value={n(st.inTolerance, fmtPct)} cls={toleranceClass(st.inTolerance)} />
          <Kpi label="BPM medio" value={n(st.meanBpm, fmt1)} />
          <Kpi label="Scarto medio" value={n(st.meanDeviation, fmtSigned)} />
          <Kpi label="Scarto assoluto" value={n(st.meanAbsDeviation, fmt1)} />
          <Kpi label="Oscillazione (dev. std)" value={n(st.stdBpm, fmt1)} />
          <Kpi label="Deriva fine − inizio" value={n(st.driftBpm, fmtSigned)} />
        </div>
      )}
      {scarce && (
        <p class="banner warn small">
          Solo il {fmtPct(st!.validRatio)} dei secondi ha una stima affidabile: le metriche sono indicative.
        </p>
      )}

      <section class="section">
        <h2 class="section-title">BPM nel tempo</h2>
        <div class="surface stack-sm">
          <BpmChart samples={perf.samples} toleranceBpm={perf.toleranceBpm} />
          <div class="legend" aria-hidden="true">
            <span>
              <i style={{ background: 'var(--accent)' }} /> BPM rilevato
            </span>
            <span>
              <i style={{ background: 'color-mix(in srgb, var(--ok) 45%, transparent)' }} /> target ± tolleranza
            </span>
            <span>
              <i style={{ background: 'var(--bad)', width: '0.4rem', height: '0.4rem', borderRadius: '50%' }} /> fuori tolleranza
            </span>
          </div>
        </div>
        <p class="section-note">
          {st ? `Stima affidabile nel ${fmtPct(st.validRatio)} dei secondi; i tratti incerti non sono disegnati. ` : ''}Scarto, oscillazione e deriva sono misurati rispetto al target di ogni sezione.
        </p>
      </section>

      <Reassign perf={perf} open={reassigning} onClose={() => setReassigning(false)} />
    </div>
  );
}
