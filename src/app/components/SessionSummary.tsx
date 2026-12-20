import { ChevronRight, History } from 'lucide-preact';
import type { Performance } from '../../domain/types';
import { pooledInTolerance } from '../../stats/history';
import { withFreshStats } from '../../stats/performance';
import { fmt1, fmtDateTime, fmtDuration, fmtPct, fmtSigned, fmtTime } from '../format';
import { useQuery } from '../hooks';

/** Tempo-state class for a share of time within tolerance. */
export function toleranceClass(ratio: number | null): string {
  if (ratio === null) return '';
  return ratio >= 0.8 ? 'ok' : ratio >= 0.5 ? 'warn' : 'bad';
}

/** One performance: title, then time, duration, mean and deviation in columns (never truncated). */
export function PerformanceRow({ p, showDate = false, showTitle = true }: { p: Performance; showDate?: boolean; showTitle?: boolean }) {
  const st = p.stats;
  const scarce = st !== null && st.validRatio < 0.5;
  return (
    <a class="item" href={`#/history/${p.sessionId}/${p.id}`}>
      <div class="item-main">
        {showTitle && <div class="item-title">{p.songTitle}</div>}
        <div class="metric-cols">
          <span>{showDate ? fmtDateTime(p.startedAt) : fmtTime(p.startedAt)}</span>
          <span>
            <b>{fmtDuration(st?.durationSec ?? (p.endedAt - p.startedAt) / 1000)}</b>
          </span>
          {st?.meanBpm != null && (
            <span>
              media <b>{fmt1(st.meanBpm)}</b>
            </span>
          )}
          {st?.meanDeviation != null && (
            <span>
              scarto <b>{fmtSigned(st.meanDeviation)}</b>
            </span>
          )}
        </div>
      </div>
      {scarce ? (
        <span class="badge">dati scarsi</span>
      ) : (
        st?.inTolerance != null && (
          <span class={`badge ${toleranceClass(st.inTolerance)}`} title="Tempo in tolleranza">
            {fmtPct(st.inTolerance)}
          </span>
        )
      )}
      <ChevronRight size={20} class="chev" />
    </a>
  );
}

export function SessionSummary({ sessionId }: { sessionId: string }) {
  const perfs = useQuery(
    (d) => d.performances.listByIndex('bySession', sessionId).then((ps) => ps.map(withFreshStats).sort((a, b) => a.startedAt - b.startedAt)),
    ['performances'],
    [sessionId],
  );
  if (!perfs) return null;
  if (!perfs.length) {
    return (
      <div class="empty-state">
        <div class="empty-icon" aria-hidden="true">
          <History size={30} />
        </div>
        <h2>Nessuna esecuzione registrata</h2>
        <p>Un brano viene salvato quando l'app riconosce almeno 15 secondi di tempo stabile.</p>
      </div>
    );
  }
  const ratio = pooledInTolerance(perfs);
  const played = perfs.reduce((s, p) => s + (p.stats?.durationSec ?? 0), 0);
  return (
    <>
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
      <ul class="list">
        {perfs.map((p) => (
          <li key={p.id}>
            <PerformanceRow p={p} />
          </li>
        ))}
      </ul>
      <a class="btn btn-block" href={`#/history/${sessionId}`}>
        <History size={18} /> Apri nello storico
      </a>
    </>
  );
}
