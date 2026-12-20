import { TOLERANCE_OPTIONS } from '../../domain/types';
import { data, settings, storagePersisted, storageVolatile, updateSettings } from '../services/data';
import { supportError } from '../services/audio';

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
      </section>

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
