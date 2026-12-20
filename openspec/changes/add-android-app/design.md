## Context

L'app è una SPA statica con routing via hash, quindi funziona nel WebView senza modifiche. Il microfono nel WebView richiede il permesso Android `RECORD_AUDIO`; il `BridgeWebChromeClient` di Capacitor inoltra le richieste di `getUserMedia` al sistema.

## Goals / Non-Goals

**Goals:** APK installabile, generato automaticamente, stesso codice della PWA.
**Non-Goals:** plugin nativi per l'audio (si usa la Web Audio API del WebView).

## Decisions

### D1. Capacitor
Wrapper ufficiale e mantenuto, con gestione dei permessi del WebView. *Alternativa*: Trusted Web Activity (Bubblewrap), più leggera ma dipendente da Chrome installato e dal dominio verificato; meno adatta all'uso offline in sale senza rete.

### D2. Identità
`appId: it.beat4band.app`, nome "beat4band", icone dalla stessa grafica della PWA.

### D3. Versionamento
`versionName` = tag senza "v"; `versionCode` = major·10000 + minor·100 + patch.

### D4. Firma
Se nei segreti del repository sono presenti `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` e `ANDROID_KEY_PASSWORD`, l'APK è firmato per il rilascio. Altrimenti viene firmato in debug e il file si chiama `beat4band-<tag>-debug.apk`. La chiave di rilascio va conservata con cura: senza di essa non si possono distribuire aggiornamenti installabili sopra la versione precedente.

### D5. Schermo acceso
Screen Wake Lock API nel WebView; se non è supportata, `FLAG_KEEP_SCREEN_ON` tramite plugin `@capacitor-community/keep-awake`.

## Risks / Trade-offs

- [Elaborazione audio del WebView diversa da Chrome] → verifica con il pannello diagnostico; vincoli `echoCancellation`/`noiseSuppression`/`autoGainControl` disattivati come nella PWA.
- [Installazione da sorgenti sconosciute] → istruzioni nel README.
