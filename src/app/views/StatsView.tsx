import { OVERVIEW_DAYS, TREND_LABEL, overview, songStats, type Trend } from '../../stats/history';
import { TrendChart } from '../charts/BpmChart';
import { PerformanceRow } from '../components/SessionSummary';
import { fmt1, fmtBpm, fmtDuration, fmtPct, fmtSigned, plural } from '../format';
import { useQuery } from '../hooks';
import { settings } from '../services/data';
import { HistoryTabs } from './HistoryView';

const TREND_CLASS: Record<Trend, string> = { faster: 'yellow', slower: 'yellow', stable: 'green', insufficient: '' };

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div class="stat">
      <div class="label">{label}</div>
      <div class="value">{value}</div>
    </div>
  );
}

export function StatsView() {
  const result = useQuery(
    async (d) => {
      const [sessions, perfs, songs] = await Promise.all([d.sessions.list(), d.performances.list(), d.songs.list()]);
      const tolerance = settings.value.toleranceBpm;
      const perSong = songs
        .map((song) => ({ song, st: songStats(perfs.filter((p) => p.songId === song.id), song.toleranceBpm ?? tolerance) }))
        .filter((x) => x.st.count > 0)
        .sort((a, b) => a.song.title.localeCompare(b.song.title, 'it'));
      return { ov: overview(sessions, perfs, songs, Date.now()), perSong };
    },
    ['sessions', 'performances', 'songs'],
  );
  return (
    <div class="view">
      <header class="page-header">
        <h1>Statistiche</h1>
      </header>
      <HistoryTabs current="stats" />
      {result && (
        <>
          <section class="card">
            <h2>Ultimi {OVERVIEW_DAYS} giorni</h2>
            <div class="stats-grid">
              <Metric label="Sessioni" value={String(result.ov.sessions)} />
              <Metric label="Tempo suonato" value={fmtDuration(result.ov.playedSeconds)} />
              <Metric label="Scarto medio" value={result.ov.meanDeviation === null ? '—' : `${fmtSigned(result.ov.meanDeviation)} BPM`} />
              <Metric label="In tolleranza" value={result.ov.inTolerance === null ? '—' : fmtPct(result.ov.inTolerance)} />
            </div>
          </section>

          <section class="card">
            <h2>Brani da curare</h2>
            {result.ov.ranking.length === 0 ? (
              <p class="muted">Servono almeno 2 esecuzioni di un brano per entrare in classifica.</p>
            ) : (
              <ol class="list">
                {result.ov.ranking.map((r) => (
                  <li key={r.songId}>
                    <a class="item" href={`#/stats/songs/${r.songId}`}>
                      <div class="item-main">
                        <div class="item-title">{r.title}</div>
                        <div class="item-sub num">
                          {plural(r.count, 'esecuzione', 'esecuzioni')} · scarto medio {fmtSigned(r.meanDeviation)}
                        </div>
                      </div>
                      <span class="item-bpm">±{fmt1(r.meanAbsDeviation)}</span>
                    </a>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section class="card">
            <h2>Brani</h2>
            {result.perSong.length === 0 ? (
              <p class="empty">Nessun brano ancora suonato. Le statistiche compaiono dopo le prime esecuzioni registrate in Live.</p>
            ) : (
              <ul class="list">
                {result.perSong.map(({ song, st }) => (
                  <li key={song.id}>
                    <a class="item" href={`#/stats/songs/${song.id}`}>
                      <div class="item-main">
                        <div class="item-title">{song.title}</div>
                        <div class="item-sub num">
                          {plural(st.count, 'esecuzione', 'esecuzioni')}{st.meanDeviation !== null && ` · scarto ${fmtSigned(st.meanDeviation)}`}
                          {st.inTolerance !== null && ` · ${fmtPct(st.inTolerance)} in tempo`}
                        </div>
                      </div>
                      <span class={`badge ${TREND_CLASS[st.trend]}`}>{TREND_LABEL[st.trend]}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export function SongStatsView({ id }: { id: string }) {
  const result = useQuery(
    async (d) => {
      const [song, perfs] = await Promise.all([d.songs.get(id), d.performances.listByIndex('bySong', id)]);
      if (!song) return null;
      const tolerance = song.toleranceBpm ?? settings.value.toleranceBpm;
      return { song, tolerance, st: songStats(perfs, tolerance) };
    },
    ['songs', 'performances'],
    [id],
  );
  if (result === undefined) return <div class="view" />;
  if (result === null) {
    return (
      <div class="view">
        <p class="empty">Brano non trovato.</p>
        <a class="btn" href="#/stats">
          Torna alle statistiche
        </a>
      </div>
    );
  }
  const { song, tolerance, st } = result;
  return (
    <div class="view">
      <header class="page-header">
        <a class="btn btn-ghost icon-btn" href="#/stats" aria-label="Indietro">
          ←
        </a>
        <h1>{song.title}</h1>
        {song.deletedAt === null && (
          <a class="btn" href={`#/songs/${song.id}`}>
            Modifica
          </a>
        )}
      </header>
      <p class="muted small">
        {fmtBpm(song.bpm)} BPM · tolleranza ±{tolerance}
        {song.deletedAt !== null && ' · brano eliminato dal repertorio'}
      </p>
      <section class="card">
        <h2>
          Andamento <span class={`badge ${TREND_CLASS[st.trend]}`}>{TREND_LABEL[st.trend]}</span>
        </h2>
        <div class="stats-grid">
          <Metric label="Esecuzioni" value={String(st.count)} />
          <Metric label="Scarto medio" value={st.meanDeviation === null ? '—' : `${fmtSigned(st.meanDeviation)} BPM`} />
          <Metric label="In tolleranza" value={st.inTolerance === null ? '—' : fmtPct(st.inTolerance)} />
        </div>
        {st.recent.length > 0 && (
          <>
            <TrendChart perfs={st.recent} toleranceBpm={tolerance} />
            <p class="muted small">
              {st.recent.length === 1 ? 'Scarto medio dell\'unica esecuzione.' : `Scarto medio di ciascuna delle ultime ${st.recent.length} esecuzioni.`} Fascia verde: entro ±{fmt1(tolerance / 2)} BPM (stabile).
            </p>
          </>
        )}
      </section>
      {st.recent.length > 0 && (
        <section class="card">
          <h2>Ultime esecuzioni</h2>
          <ul class="list">
            {[...st.recent].reverse().map((p) => (
              <li key={p.id}>
                <PerformanceRow p={p} showDate />
              </li>
            ))}
          </ul>
        </section>
      )}
      {st.count === 0 && <p class="empty">Nessuna esecuzione registrata per questo brano.</p>}
    </div>
  );
}
