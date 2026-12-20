import type { Performance } from '../../domain/types';
import { fmt1, fmtDateTime, fmtDuration, fmtPct, fmtSigned, fmtTime } from '../format';
import { useQuery } from '../hooks';

/** Colour for a share of time within tolerance. */
export function toleranceColor(ratio: number | null): string {
  if (ratio === null) return '';
  return ratio >= 0.8 ? 'green' : ratio >= 0.5 ? 'yellow' : 'red';
}

export function PerformanceRow({ p, showDate = false }: { p: Performance; showDate?: boolean }) {
  const st = p.stats;
  const scarce = st !== null && st.validRatio < 0.5;
  return (
    <a class="item" href={`#/history/${p.sessionId}/${p.id}`}>
      <div class="item-main">
        <div class="item-title">{p.songTitle}</div>
        <div class="item-sub num">
          {showDate ? fmtDateTime(p.startedAt) : fmtTime(p.startedAt)} · {fmtDuration((p.endedAt - p.startedAt) / 1000)}
          {st?.meanBpm != null && ` · media ${fmt1(st.meanBpm)} · scarto ${fmtSigned(st.meanDeviation!)}`}
        </div>
      </div>
      {scarce ? (
        <span class="badge">dati scarsi</span>
      ) : (
        st?.inTolerance != null && <span class={`badge ${toleranceColor(st.inTolerance)}`}>{fmtPct(st.inTolerance)} in tempo</span>
      )}
    </a>
  );
}

export function SessionSummary({ sessionId }: { sessionId: string }) {
  const perfs = useQuery((d) => d.performances.listByIndex('bySession', sessionId).then((ps) => ps.sort((a, b) => a.startedAt - b.startedAt)), ['performances'], [sessionId]);
  if (!perfs) return null;
  if (!perfs.length) return <p class="empty">Nessuna esecuzione registrata in questa sessione.</p>;
  return (
    <>
      <ul class="list">
        {perfs.map((p) => (
          <li key={p.id}>
            <PerformanceRow p={p} />
          </li>
        ))}
      </ul>
      <a class="btn" href={`#/history/${sessionId}`}>
        Apri nello storico
      </a>
    </>
  );
}
