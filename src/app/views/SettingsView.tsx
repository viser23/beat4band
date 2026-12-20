import { ExternalLink } from 'lucide-preact';
import { TOLERANCE_OPTIONS } from '../../domain/types';
import { DataSection } from '../components/DataSection';
import { supportError } from '../services/audio';
import { data, settings, storagePersisted, storageVolatile, updateSettings } from '../services/data';
import { isNativeApp } from '../services/native';
import { AppBar } from '../ui/AppBar';

export function SettingsView() {
  const s = settings.value;
  return (
    <div class="view">
      <AppBar title="Impostazioni" />

      <section class="section">
        <h2 class="section-title">Ascolto</h2>
        <div class="surface stack">
          <label class="field">
            <span>Tolleranza predefinita</span>
            <select value={String(s.toleranceBpm)} onChange={(e) => void updateSettings({ toleranceBpm: Number(e.currentTarget.value) })}>
              {TOLERANCE_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  ±{t} BPM
                </option>
              ))}
            </select>
            <span class="field-hint">Entro questo scarto il tempo è «in tempo» (verde). Ogni brano può averne una propria.</span>
          </label>
          <label class="field">
            <span>Fine di un brano</span>
            <select value={String(s.songGapSeconds)} onChange={(e) => void updateSettings({ songGapSeconds: Number(e.currentTarget.value) })}>
              {[3, 4, 6, 8, 10, 15, 20].map((g) => (
                <option key={g} value={g}>
                  dopo {g} secondi senza tempo
                </option>
              ))}
            </select>
            <span class="field-hint">Aumentala se nei brani ci sono stacchi o pause lunghe.</span>
          </label>
          <label class="toggle-row">
            <span class="spacer">
              <b>Avanza da solo nella scaletta</b>
              <div class="muted small">Alla fine di un brano passa al successivo</div>
            </span>
            <input type="checkbox" checked={s.autoAdvance} onChange={(e) => void updateSettings({ autoAdvance: e.currentTarget.checked })} />
          </label>
        </div>
      </section>

      <DataSection />

      <section class="section">
        <h2 class="section-title">Informazioni</h2>
        <div class="surface stack">
          <dl class="kv">
            <dt>Versione</dt>
            <dd>
              {__APP_VERSION__}
              {isNativeApp() ? ' (app Android)' : ''}
            </dd>
            <dt>Archivio</dt>
            <dd>{storageVolatile.value ? 'solo in memoria: i dati non vengono salvati' : storagePersisted.value ? 'sul dispositivo, protetto' : 'sul dispositivo (il browser può liberarlo se manca spazio: fai un backup)'}</dd>
            <dt>Microfono</dt>
            <dd>{supportError ?? 'disponibile'}</dd>
            <dt>Dispositivo</dt>
            <dd class="faint tiny">{data().deviceId}</dd>
          </dl>
          <p class="muted small">L'audio viene analizzato solo su questo telefono: non viene registrato né inviato. I dati restano sul dispositivo finché non li esporti.</p>
          <a class="btn btn-quiet btn-sm" style={{ alignSelf: 'flex-start' }} href="https://github.com/viser23/beat4band#readme" target="_blank" rel="noopener">
            <ExternalLink size={16} /> Guida e codice sorgente
          </a>
        </div>
      </section>
    </div>
  );
}
