import type { ComponentChildren } from 'preact';
import { AudioLines, BarChart3, ChevronRight, CircleHelp, Minus, Music, Pencil, Play, TrendingDown, TrendingUp } from 'lucide-preact';
import { OVERVIEW_DAYS, TREND_LABEL, overview, songStats, type Trend } from '../../stats/history';
import { withFreshStats } from '../../stats/performance';
import { TrendChart } from '../charts/BpmChart';
import { PerformanceRow, toleranceClass } from '../components/SessionSummary';
import { fmt1, fmtBpm, fmtDuration, fmtPct, fmtSigned, plural } from '../format';
import { useQuery } from '../hooks';
import { settings } from '../services/data';
import { AppBar } from '../ui/AppBar';
import { EmptyState } from '../ui/EmptyState';
import { HistoryTabs } from './HistoryView';

const TREND_SHORT: Record<Trend, string> = { faster: 'accelera', slower: 'rallenta', stable: 'stabile', insufficient: 'pochi dati' };
const TREND_CLASS: Record<Trend, string> = { faster: 'warn', slower: 'warn', stable: 'ok', insufficient: '' };
const TREND_ICON: Record<Trend, (size: number) => ComponentChildren> = {
  faster: (s) => <TrendingUp size={s} />,
  slower: (s) => <TrendingDown size={s} />,
  stable: (s) => <Minus size={s} />,
  insufficient: (s) => <CircleHelp size={s} />,
};

function TrendBadge({ trend }: { trend: Trend }) {
  return (
    <span class={`badge ${TREND_CLASS[trend]}`} title={TREND_LABEL[trend]}>
      {TREND_ICON[trend](14)} {TREND_SHORT[trend]}
    </span>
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

export function StatsView() {
  const result = useQuery(
    async (d) => {
      const [sessions, rawPerfs, songs] = await Promise.all([d.sessions.list(), d.performances.list(), d.songs.list()]);
      const perfs = rawPerfs.map(withFreshStats);
      const tolerance = settings.value.toleranceBpm;
      const perSong = songs
        .map((song) => ({ song, st: songStats(perfs.filter((p) => p.songId === song.id), song.toleranceBpm ?? tolerance) }))
        .filter((x) => x.st.count > 0)
        .sort((a, b) => a.song.title.localeCompare(b.song.title, 'it'));
      return { ov: overview(sessions, perfs, songs, Date.now()), perSong, trends: new Map(perSong.map((x) => [x.song.id, x.st.trend])) };
    },
    ['sessions', 'performances', 'songs'],
  );
  return (
    <div class="view">
      <AppBar title="Statistiche" />
      <HistoryTabs current="stats" />
      {result && result.perSong.length === 0 && result.ov.sessions === 0 ? (
        <EmptyState
          icon={<BarChart3 size={30} />}
          title="Ancora niente da misurare"
          actions={
            <a class="btn btn-accent btn-pill" href="#/live">
              <AudioLines size={18} /> Vai al Live
            </a>
          }
        >
          Dopo le prime esecuzioni registrate qui vedrai quali brani la band tende ad accelerare o rallentare, e come migliora nel tempo.
        </EmptyState>
      ) : (
        result && (
          <>
            <section class="section">
              <h2 class="section-title">Ultimi {OVERVIEW_DAYS} giorni</h2>
              <div class="kpis">
                <Kpi label="Sessioni" value={result.ov.sessions} />
                <Kpi label="Tempo suonato" value={fmtDuration(result.ov.playedSeconds)} />
                <Kpi
                  label="Scarto medio"
                  value={
                    result.ov.meanDeviation === null ? (
                      '—'
                    ) : (
                      <>
                        {fmtSigned(result.ov.meanDeviation)} <small>BPM</small>
                      </>
                    )
                  }
                />
                <Kpi label="In tempo" value={result.ov.inTolerance === null ? '—' : fmtPct(result.ov.inTolerance)} cls={toleranceClass(result.ov.inTolerance)} />
              </div>
            </section>

            <section class="section">
              <h2 class="section-title">Brani da curare</h2>
              {result.ov.ranking.length === 0 ? (
                <p class="section-note">Servono almeno 2 esecuzioni di un brano per entrare in classifica.</p>
              ) : (
                <ol class="list">
                  {result.ov.ranking.map((r, i) => {
                    const trend = result.trends.get(r.songId) ?? 'insufficient';
                    return (
                      <li key={r.songId}>
                        <a class="item" href={`#/stats/songs/${r.songId}`}>
                          <span class="lead lead-num" aria-hidden="true">
                            {i + 1}
                          </span>
                          <div class="item-main">
                            <div class="item-title">{r.title}</div>
                            <div class="item-sub">
                              {plural(r.count, 'esecuzione', 'esecuzioni')} · {TREND_SHORT[trend]}
                            </div>
                          </div>
                          <span class="item-value" title="Scarto medio assoluto">
                            ±{fmt1(r.meanAbsDeviation)}
                          </span>
                          <ChevronRight size={20} class="chev" />
                        </a>
                      </li>
                    );
                  })}
                </ol>
              )}
              {result.ov.ranking.length > 0 && <p class="section-note">Ordinati per scarto medio dal target, in BPM.</p>}
            </section>

            {result.perSong.length > 0 && (
              <section class="section">
                <h2 class="section-title">Tutti i brani</h2>
                <ul class="list">
                  {result.perSong.map(({ song, st }) => (
                    <li key={song.id}>
                      <a class="item" href={`#/stats/songs/${song.id}`}>
                        <div class="item-main">
                          <div class="item-title">{song.title}</div>
                          <div class="item-sub">
                            {plural(st.count, 'esecuzione', 'esecuzioni')}
                            {st.inTolerance !== null && ` · ${fmtPct(st.inTolerance)} in tempo`}
                          </div>
                        </div>
                        <TrendBadge trend={st.trend} />
                        <ChevronRight size={20} class="chev" />
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )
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
      return { song, tolerance, st: songStats(perfs.map(withFreshStats), tolerance) };
    },
    ['songs', 'performances'],
    [id],
  );
  if (result === undefined) return <div class="view" />;
  if (result === null) {
    return (
      <div class="view">
        <AppBar title="Statistiche" back="#/stats" />
        <EmptyState
          icon={<Music size={30} />}
          title="Brano non trovato"
          actions={
            <a class="btn btn-pill" href="#/stats">
              Torna alle statistiche
            </a>
          }
        >
          Potrebbe essere stato eliminato.
        </EmptyState>
      </div>
    );
  }
  const { song, tolerance, st } = result;
  const alive = song.deletedAt === null;
  const trendText =
    st.trend === 'insufficient'
      ? `Servono almeno 3 esecuzioni per capire la tendenza${st.count ? ` (ne hai ${st.count})` : ''}.`
      : st.trend === 'stable'
        ? `Tempo stabile: in media ${fmtSigned(st.meanDeviation!)} BPM, entro ±${fmt1(tolerance / 2)}.`
        : `${st.trend === 'faster' ? 'Tende ad accelerare' : 'Tende a rallentare'}: in media ${fmtSigned(st.meanDeviation!)} BPM dal target.`;
  return (
    <div class="view">
      <AppBar title={song.title} back="#/stats">
        {alive && (
          <>
            <a class="btn btn-icon" href={`#/live/song/${song.id}`} aria-label={`Suona ${song.title}`}>
              <Play size={20} />
            </a>
            <a class="btn btn-icon" href={`#/songs/${song.id}`} aria-label="Modifica il brano">
              <Pencil size={20} />
            </a>
          </>
        )}
      </AppBar>
      <p class="subhead">
        {fmtBpm(song.bpm)} BPM · tolleranza ±{tolerance}
        {!alive && ' · eliminato dal repertorio'}
      </p>

      <section class={`banner${st.trend === 'faster' || st.trend === 'slower' ? ' warn' : ''}`} style={{ alignItems: 'flex-start' }}>
        <span style={{ marginTop: '0.1rem' }}>{TREND_ICON[st.trend](22)}</span>
        <span class="spacer">{trendText}</span>
      </section>

      <div class="kpis three">
        <Kpi label="Esecuzioni" value={st.count} />
        <Kpi label="Scarto medio" value={st.meanDeviation === null ? '—' : fmtSigned(st.meanDeviation)} />
        <Kpi label="In tempo" value={st.inTolerance === null ? '—' : fmtPct(st.inTolerance)} cls={toleranceClass(st.inTolerance)} />
      </div>

      {st.recent.length > 0 && (
        <section class="section">
          <h2 class="section-title">Andamento</h2>
          <div class="surface">
            <TrendChart perfs={st.recent} toleranceBpm={tolerance} />
          </div>
          <p class="section-note">
            {st.recent.length === 1 ? 'Scarto medio dell\'unica esecuzione.' : `Scarto medio di ciascuna delle ultime ${st.recent.length} esecuzioni.`} Fascia verde: entro ±{fmt1(tolerance / 2)} BPM.
          </p>
        </section>
      )}

      {st.recent.length > 0 && (
        <section class="section">
          <h2 class="section-title">Ultime esecuzioni</h2>
          <ul class="list">
            {[...st.recent].reverse().map((p) => (
              <li key={p.id}>
                <PerformanceRow p={p} showDate showTitle={false} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
