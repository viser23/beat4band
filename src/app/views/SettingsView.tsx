import { TOLERANCE_OPTIONS } from '../../domain/types';
import { data, settings, storagePersisted, storageVolatile, updateSettings } from '../services/data';
import { supportError } from '../services/audio';
import { DataSection } from '../components/DataSection';

export function SettingsView() {
  const s = settings.value;
  return (
    <div class="view">
      <header class="page-header">
        <h1>Impostazioni</h1>
      </header>

      <section class="card">
        <h2>Ascolto</h2>
        <label class="field">
          <span>Tolleranza predefinita ±</span>
          <select value={String(s.toleranceBpm)} onChange={(e) => void updateSettings({ toleranceBpm: Number(e.currentTarget.value) })}>
            {TOLERANCE_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t} BPM
              </option>
            ))}
          </select>
        </label>
        <label class="field" style={{ marginTop: '0.75rem' }}>
          <span>Pausa che chiude un brano</span>
          <select value={String(s.songGapSeconds)} onChange={(e) => void updateSettings({ songGapSeconds: Number(e.currentTarget.value) })}>
            {[3, 4, 6, 8, 10, 15, 20].map((g) => (
              <option key={g} value={g}>
                {g} secondi
              </option>
            ))}
          </select>
        </label>
        <label class="check">
          <input type="checkbox" checked={s.autoAdvance} onChange={(e) => void updateSettings({ autoAdvance: e.currentTarget.checked })} />
          <span>Passa automaticamente al brano successivo della scaletta</span>
        </label>
      </section>

      <DataSection />

      <section class="card">
        <h2>Dispositivo</h2>
        <dl class="kv">
          <dt>Versione</dt>
          <dd>{__APP_VERSION__}</dd>
          <dt>Archivio</dt>
          <dd>{storageVolatile.value ? 'solo in memoria (non salvato)' : storagePersisted.value ? 'persistente' : 'locale (il browser può liberarlo se manca spazio)'}</dd>
          <dt>Microfono</dt>
          <dd>{supportError ?? 'disponibile'}</dd>
          <dt>ID dispositivo</dt>
          <dd class="small">{data().deviceId}</dd>
        </dl>
      </section>
    </div>
  );
}
