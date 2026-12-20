import { audio } from '../services/audio';

const onOff = (v: boolean | undefined) => (v === undefined ? 'n/d' : v ? 'attivo' : 'disattivo');

export function Diagnostics() {
  const d = audio.diagnostics.value;
  const e = audio.latest.value;
  const rows: [string, string][] = [];
  if (d && audio.running.value) {
    rows.push(['Sorgente', d.source === 'mic' ? 'Microfono' : `File: ${d.fileName ?? ''}`]);
    rows.push(['Sample rate', `${d.sampleRate} Hz`]);
    if (d.baseLatency !== undefined) rows.push(['Latenza base', `${(d.baseLatency * 1000).toFixed(1)} ms`]);
    if (d.track) {
      rows.push(['Dispositivo', d.track.label || 'n/d']);
      rows.push(['Cancellazione eco', onOff(d.track.echoCancellation)]);
      rows.push(['Soppressione rumore', onOff(d.track.noiseSuppression)]);
      rows.push(['Guadagno automatico', onOff(d.track.autoGainControl)]);
    }
  }
  if (e) {
    rows.push(['Tempo analizzato', `${e.time.toFixed(1)} s`]);
    rows.push(['Livello', `${e.rmsDb.toFixed(1)} dBFS`]);
    rows.push(['BPM grezzo', e.rawBpm === null ? '—' : e.rawBpm.toFixed(2)]);
    rows.push(['Salienza', e.salience.toFixed(2)]);
    rows.push(['Stabilità', e.stability.toFixed(2)]);
  }
  const wl = audio.wakeLock.value;
  rows.push(['Schermo sempre acceso', wl === 'unsupported' ? 'non supportato' : wl === 'active' ? 'attivo' : 'inattivo']);
  return (
    <div class="stack-sm">
      <div class="section-title" style={{ padding: 0 }}>
        Diagnostica
      </div>
      <dl class="kv">
        {rows.map(([k, v]) => (
          <>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </>
        ))}
      </dl>
    </div>
  );
}
