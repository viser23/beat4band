import { signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import { deletePerformance, deleteSession, reassignPerformance, sessionTitle } from '../../domain/history';
import { sortSongs } from '../../domain/song';
import { SESSION_KIND_LABEL, type Performance, type Session, type SessionKind } from '../../domain/types';
import { csvDateTime } from '../../portability/csv';
import { performancesCsv, samplesCsv } from '../../portability/tables';
import { pooledInTolerance } from '../../stats/history';
import { BpmChart } from '../charts/BpmChart';
import { Field } from '../components/Field';
import { PerformanceRow, toleranceColor } from '../components/SessionSummary';
import { fmt1, fmtDateTime, fmtDuration, fmtPct, fmtSigned, fmtTime, plural } from '../format';
import { useQuery } from '../hooks';
import { navigate } from '../router';
import { data } from '../services/data';
import { activeSession } from '../services/live';
import { CSV_TYPE, shareFile } from '../services/share';
import { showToast, showUndo } from '../services/toast';

const KINDS = Object.entries(SESSION_KIND_LABEL) as [SessionKind, string][];
/** Kind filter of the session list (kept while navigating). */
const kindFilter = signal<SessionKind | null>(null);

/** "Sessioni | Statistiche" switch shared by the history and stats screens. */
export function HistoryTabs({ current }: { current: 'history' | 'stats' }) {
  return (
    <nav class="segmented" aria-label="Sezione dello storico">
      <a href="#/history" aria-current={current === 'history' ? 'page' : undefined}>
        Sessioni
      </a>
      <a href="#/stats" aria-current={current === 'stats' ? 'page' : undefined}>
        Statistiche
      </a>
    </nav>
  );
}

function NotFound({ what, back }: { what: string; back: string }) {
  return (
    <div class="view">
      <p class="empty">{what} non trovata.</p>
      <a class="btn" href={back}>
        Torna allo storico
      </a>
    </div>
  );
}

export function HistoryView() {
  const result = useQuery(
    async (d) => {
      const [sessions, perfs] = await Promise.all([d.sessions.list(), d.performances.list()]);
      const bySession = new Map<string, Performance[]>();
      for (const p of perfs) bySession.set(p.sessionId, [...(bySession.get(p.sessionId) ?? []), p]);
      return { sessions: sessions.sort((a, b) => b.startedAt - a.startedAt), bySession };
    },
    ['sessions', 'performances'],
  );
  const filter = kindFilter.value;
  const visible = result?.sessions.filter((s) => !filter || s.kind === filter) ?? [];
  return (
    <div class="view">
      <header class="page-header">
        <h1>Storico</h1>
      </header>
      <HistoryTabs current="history" />
      <div class="segmented" role="group" aria-label="Filtra per tipo">
        <button type="button" aria-pressed={filter === null} onClick={() => (kindFilter.value = null)}>
          Tutte
        </button>
        {KINDS.map(([kind, label]) => (
          <button key={kind} type="button" aria-pressed={filter === kind} onClick={() => (kindFilter.value = kind)}>
            {label}
          </button>
        ))}
      </div>
      {result && visible.length === 0 && (
        <p class="empty">{result.sessions.length ? 'Nessuna sessione di questo tipo.' : 'Nessuna sessione registrata. Avvia l\'ascolto dalla schermata Live: ogni brano suonato viene salvato qui.'}</p>
      )}
      <ul class="list">
        {visible.map((s) => {
          const perfs = result!.bySession.get(s.id) ?? [];
          const ratio = pooledInTolerance(perfs);
          const live = activeSession.value?.id === s.id;
          return (
            <li key={s.id}>
              <a class="item" href={`#/history/${s.id}`}>
                <div class="item-main">
                  <div class="item-title">{sessionTitle(s, undefined, SESSION_KIND_LABEL[s.kind])}</div>
                  <div class="item-sub">
                    {fmtDateTime(s.startedAt)} · {SESSION_KIND_LABEL[s.kind]} · {plural(perfs.length, 'esecuzione', 'esecuzioni')}
                  </div>
                </div>
                {live ? (
                  <span class="badge green">in corso</span>
                ) : (
                  ratio !== null && <span class={`badge ${toleranceColor(ratio)}`}>{fmtPct(ratio)} in tempo</span>
                )}
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function SessionView({ id }: { id: string }) {
  const [session, setSession] = useState<Session | null>(null);
  const [missing, setMissing] = useState(false);
  const perfs = useQuery((d) => d.performances.listByIndex('bySession', id).then((ps) => ps.sort((a, b) => a.startedAt - b.startedAt)), ['performances'], [id]);

  useEffect(() => {
    void data()
      .sessions.get(id)
      .then((s) => (!s || s.deletedAt !== null ? setMissing(true) : setSession(s)));
  }, [id]);

  if (missing) return <NotFound what="Sessione" back="#/history" />;
  if (!session) return <div class="view" />;

  const live = activeSession.value?.id === session.id;
  const save = async (patch: Partial<Session>) => setSession(await data().sessions.save({ ...session, ...patch }));
  const remove = async () => {
    const undo = await deleteSession(data(), session.id);
    navigate('/history', { replace: true });
    showUndo('Sessione eliminata', () => void undo());
  };
  const ratio = perfs ? pooledInTolerance(perfs) : null;
  const exportCsv = async (what: string, csv: string) => {
    const day = csvDateTime(session.startedAt).slice(0, 10);
    const name = `${what}-${day}.csv`;
    if ((await shareFile(name, csv, CSV_TYPE)) === 'downloaded') showToast(`File «${name}» scaricato`);
  };

  return (
    <div class="view">
      <header class="page-header">
        <a class="btn btn-ghost icon-btn" href="#/history" aria-label="Indietro">
          ←
        </a>
        <h1>{sessionTitle(session, undefined, SESSION_KIND_LABEL[session.kind])}</h1>
      </header>
      <p class="muted small">
        {fmtDateTime(session.startedAt)}
        {session.endedAt ? ` – ${fmtTime(session.endedAt)}` : live ? ' · in corso' : ''}
        {ratio !== null && ` · ${fmtPct(ratio)} del tempo in tolleranza`}
      </p>

      <section class="card">
        <h2>Esecuzioni</h2>
        {perfs?.length === 0 && <p class="empty">Nessuna esecuzione registrata in questa sessione.</p>}
        <ul class="list">
          {perfs?.map((p) => (
            <li key={p.id}>
              <PerformanceRow p={p} />
            </li>
          ))}
        </ul>
      </section>

      <section class="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <h2>Dettagli</h2>
        <Field label="Titolo">
          <input value={session.title} maxLength={120} onChange={(e) => void save({ title: e.currentTarget.value.trim() })} />
        </Field>
        <div class="segmented" role="group" aria-label="Tipo di sessione">
          {KINDS.map(([kind, label]) => (
            <button key={kind} type="button" aria-pressed={session.kind === kind} onClick={() => void save({ kind })}>
              {label}
            </button>
          ))}
        </div>
        <Field label="Note">
          <textarea value={session.notes} onChange={(e) => void save({ notes: e.currentTarget.value })} />
        </Field>
      </section>

      {perfs && perfs.length > 0 && (
        <section class="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <h2>Esporta CSV</h2>
          <div class="grid-2">
            <button type="button" onClick={() => void exportCsv('esecuzioni', performancesCsv(perfs, [session]))}>
              Esecuzioni
            </button>
            <button type="button" onClick={() => void exportCsv('campioni', samplesCsv(perfs))}>
              Campioni
            </button>
          </div>
        </section>
      )}

      {live ? (
        <p class="muted small">La sessione è in corso: terminala dalla schermata Live per poterla eliminare.</p>
      ) : (
        <button type="button" class="btn-danger" onClick={() => void remove()}>
          Elimina sessione
        </button>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div class="stat">
      <div class="label">{label}</div>
      <div class="value">{value}</div>
    </div>
  );
}

const FREE = '';

export function PerformanceView({ sessionId, id }: { sessionId: string; id: string }) {
  const perf = useQuery((d) => d.performances.get(id).then((p) => p ?? null), ['performances'], [id]);
  const songs = useQuery((d) => d.songs.list().then((s) => sortSongs(s, 'title')), ['songs']);
  const back = `#/history/${sessionId}`;

  if (perf === undefined) return <div class="view" />;
  if (!perf || perf.deletedAt !== null) return <NotFound what="Esecuzione" back={back} />;

  const st = perf.stats;
  const scarce = st !== null && st.validRatio < 0.5;
  const reassign = async (songId: string) => {
    await reassignPerformance(data(), perf.id, songId || null);
  };
  const remove = async () => {
    const undo = await deletePerformance(data(), perf.id);
    navigate(`/history/${sessionId}`, { replace: true });
    showUndo('Esecuzione eliminata', () => void undo());
  };
  const known = !perf.songId || songs?.some((s) => s.id === perf.songId);

  return (
    <div class="view">
      <header class="page-header">
        <a class="btn btn-ghost icon-btn" href={back} aria-label="Indietro">
          ←
        </a>
        <h1>{perf.songTitle}</h1>
      </header>
      <p class="muted small">
        {fmtDateTime(perf.startedAt)} · {fmtDuration((st?.durationSec ?? (perf.endedAt - perf.startedAt) / 1000))} · tolleranza ±{perf.toleranceBpm}
        {perf.status === 'recording' && ' · registrazione interrotta'}
      </p>

      <section class="card">
        <h2>BPM nel tempo</h2>
        <BpmChart samples={perf.samples} toleranceBpm={perf.toleranceBpm} />
        <p class="muted small">
          Linea blu: BPM stimato · fascia verde: target ± tolleranza · punti rossi: fuori tolleranza. I tratti a bassa confidenza non sono disegnati.
        </p>
      </section>

      {st && (
        <section class="card">
          <h2>
            Metriche {scarce && <span class="badge yellow">dati scarsi</span>}
          </h2>
          <div class="stats-grid">
            <Metric label="In tolleranza" value={st.inTolerance === null ? '—' : fmtPct(st.inTolerance)} />
            <Metric label="BPM medio" value={st.meanBpm === null ? '—' : fmt1(st.meanBpm)} />
            <Metric label="Scarto medio" value={st.meanDeviation === null ? '—' : fmtSigned(st.meanDeviation)} />
            <Metric label="Scarto assoluto" value={st.meanAbsDeviation === null ? '—' : fmt1(st.meanAbsDeviation)} />
            <Metric label="Deviazione std" value={st.stdBpm === null ? '—' : fmt1(st.stdBpm)} />
            <Metric label="Deriva" value={st.driftBpm === null ? '—' : fmtSigned(st.driftBpm)} />
            <Metric label="Campioni validi" value={fmtPct(st.validRatio)} />
          </div>
          {scarce && <p class="muted small">Meno della metà dei secondi ha una stima affidabile: le metriche sono indicative.</p>}
        </section>
      )}

      <section class="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <h2>Brano</h2>
        <Field label="Assegna a">
          <select value={perf.songId ?? FREE} onChange={(e) => void reassign(e.currentTarget.value)}>
            <option value={FREE}>Ascolto libero</option>
            {!known && <option value={perf.songId!}>{perf.songTitle} (eliminato)</option>}
            {songs?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </Field>
        <p class="muted small">Cambiare brano non modifica le metriche (restano sul target registrato): l'esecuzione viene contata nelle statistiche del nuovo brano.</p>
        {perf.songId && known && (
          <a class="btn" href={`#/stats/songs/${perf.songId}`}>
            Statistiche del brano
          </a>
        )}
      </section>

      <button type="button" class="btn-danger" onClick={() => void remove()}>
        Elimina esecuzione
      </button>
    </div>
  );
}
