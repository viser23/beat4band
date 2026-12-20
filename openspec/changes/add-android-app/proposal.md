## Why

Oltre alla PWA, la band vuole un'app Android scaricabile e installabile (APK) dalle release del repository, senza passare dal browser.

## What Changes

- Pacchetto Android con Capacitor che incorpora la stessa build della PWA, quindi funziona offline e senza server.
- Permesso del microfono gestito dall'app; schermo acceso durante l'ascolto.
- Build dell'APK in GitHub Actions a ogni tag, allegato alla release. Firma di release se la chiave è configurata nei segreti, altrimenti firma di debug dichiarata.

**Fuori perimetro**: pubblicazione sul Play Store, iOS.

## Capabilities

### New Capabilities
- `android-packaging`: APK Android, firma, versionamento e distribuzione via release.

### Modified Capabilities
<!-- Nessuna: `pwa-delivery` resta invariata, l'APK si aggiunge. -->

## Impact

- Dipendenze: `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`. Cartella `android/` generata e versionata.
- `release.yml`: job aggiuntivo con JDK 21 e Android SDK.
