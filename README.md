# beat4band

App per band che ascolta dal microfono del telefono, stima il tempo (BPM) e lo confronta con il BPM previsto per il brano. Funziona come PWA (dal browser, anche offline) e come app Android. I dati restano sul dispositivo.

## Cosa fa

- **Live**: rileva il BPM (60–200) e lo aggiorna ogni 0,5 s su una finestra di 8 s; mostra lo scarto dal target con un colore (verde entro ±T, giallo entro ±2T, rosso oltre, grigio se la stima non è affidabile) e una confidenza euristica a tre tacche (**non** una probabilità). Avvia/Ferma e il cambio brano stanno in una barra fissa in basso; titolo, sezioni e BPM restano visibili anche su schermi piccoli.
  - *Ascolto libero* con target impostabile, *Brano* singolo o *Scaletta*.
  - Riconosce l'inizio e la fine di ogni brano e salva l'esecuzione (un campione al secondo); con la scaletta passa da solo al brano successivo.
  - Segue le **sezioni** del brano (es. strofa 90, ritornello 120) e, se la band attacca un altro brano della scaletta, propone di passare a quello.
  - Tiene lo schermo acceso durante l'ascolto. L'audio non lascia mai il telefono e non viene registrato.
- **Repertorio**: brani con BPM, metro, tonalità, tolleranza, sezioni di tempo e tap tempo.
- **Scalette**: con data e luogo, riordinabili trascinando la maniglia (o con «Sposta su/giù»), avviabili con «Suona».
- **Storico e statistiche**: sessioni (prova, concerto, studio), grafico BPM nel tempo con la fascia di tolleranza, metriche (media, scarto, % in tolleranza, oscillazione e deriva misurate rispetto al target di ogni sezione), tendenza per brano ad accelerare o rallentare, brani da curare.
- **Dati**: backup JSON con unione, CSV per Excel (repertorio, esecuzioni, campioni), importazione del repertorio da CSV.

### Limiti noti

- **Ambiguità di ottava**: senza target, un pattern con charleston in ottavi fuori da ~90–150 BPM può essere letto al doppio o alla metà del tempo. Con il target impostato (il caso normale) l'ambiguità viene risolta.
- La stima è una media degli ultimi 8 s: dopo un cambio di tempo l'app impiega fino a ~10 s per adeguarsi. Non è adatta a passaggi rubato.
- Le soglie di confidenza e di silenzio sono tarate su segnali sintetici e vanno ricalibrate con registrazioni reali (change `calibrate-engine-field`).

## Sviluppo

Requisiti: Node ≥ 20.11, npm.

```bash
npm install
npm run dev        # server di sviluppo (http://localhost:5173, anche in LAN)
npm test           # test del motore (Vitest)
npm run typecheck
npm run build      # build PWA in dist/
npm run preview    # serve dist/ su http://localhost:4173
npm run icons      # rigenera le icone in public/icons
```

### Struttura

```
src/engine/       motore puro TS (FFT, onset, stima del tempo, confidenza, feedback)
src/audio/        acquisizione: getUserMedia + AudioWorklet, sorgente file
src/data/         IndexedDB, repository con unione last-writer-wins
src/domain/       brani, scalette, sessioni, storico
src/live/         controller della modalità Live e registrazione delle esecuzioni
src/stats/        metriche di esecuzione e statistiche (funzioni pure)
src/portability/  backup JSON e CSV
src/app/          interfaccia Preact (viste, componenti, servizi, grafici SVG)
android/          progetto Capacitor per l'APK
tests/            test con segnali sintetici e dati di esempio
openspec/         specifiche e change (OpenSpec); docs/roadmap.md per l'ordine delle change
```

Il motore non dipende dal DOM: `new BpmEngine({ sampleRate })`, poi `engine.process(float32Samples)` restituisce le stime.

## Versione online

A ogni push su `main` il workflow `pages.yml` esegue i test, compila l'app e la pubblica su GitHub Pages:

**https://viser23.github.io/beat4band/**

Aprila con Chrome sul telefono, consenti il microfono e installala (menu ⋮ → **Installa app**).
Configurazione una tantum: *Settings → Pages → Source: GitHub Actions* (GitHub Pages gratuito richiede il repository pubblico).

## Provare l'app dal telefono

Il microfono funziona solo in un **contesto sicuro**: HTTPS oppure `localhost`. Aprire `http://192.168.x.x:5173` dal telefono **non** basta.

### A. Cavo USB, senza account (consigliato per lo sviluppo)

1. Sul telefono attiva *Opzioni sviluppatore → Debug USB* e collegalo al PC.
2. Sul PC esegui `npm run dev`.
3. In Chrome desktop apri `chrome://inspect/#devices` → **Port forwarding…** → aggiungi `5173` → `localhost:5173`, poi spunta *Enable port forwarding*.
4. Sul telefono, in Chrome, apri `http://localhost:5173`: viene considerato un contesto sicuro, quindi il microfono funziona.

### B. Tunnel HTTPS temporaneo (senza cavo)

```bash
npm run build && npm run preview
# in un altro terminale (cloudflared: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/)
cloudflared tunnel --url http://localhost:4173
```

Apri sul telefono l'URL `https://….trycloudflare.com` stampato dal comando. L'URL cambia a ogni avvio ed è raggiungibile da chiunque lo conosca: spegni il tunnel quando hai finito.

### C. Versione online

Usa direttamente l'indirizzo GitHub Pages indicato sopra. In alternativa (ad esempio con un repository privato), collega il repository a Cloudflare Pages o Netlify con comando di build `npm run build` e cartella `dist`.

### Installare la PWA

In Chrome Android: menu ⋮ → **Installa app** (oppure **Aggiungi a schermata Home**). L'app si apre a schermo intero e, dopo la prima visita, funziona anche offline.

## App Android (APK)

Ogni GitHub Release contiene l'APK. Per installarlo:

1. Dal telefono apri la pagina *Releases* del repository e scarica `beat4band-<versione>.apk` (o `…-debug.apk`).
2. Aprilo: Android chiede di consentire l'installazione da questa origine (*Installa app sconosciute*) per il browser o il file manager. Consentila solo per questa installazione.
3. Al primo «Avvia» l'app chiede il permesso del microfono.

L'APK contiene la stessa app della PWA, funziona senza rete e si aggiorna installando la versione successiva. I dati dell'APK e della PWA sono separati: per passarli dall'una all'altra usa *Impostazioni → Dati → Esporta backup / Importa backup*.

**Firma.** Senza chiave configurata l'APK è firmato in debug (`-debug` nel nome): si installa, ma la chiave di debug cambia a ogni build della CI, quindi per aggiornare bisogna disinstallare la versione precedente (esporta prima un backup). Per aggiornamenti normali crea una volta una chiave di rilascio:

```bash
keytool -genkeypair -v -keystore beat4band-release.keystore -alias beat4band \
  -keyalg RSA -keysize 4096 -validity 10000
base64 -w0 beat4band-release.keystore   # valore per ANDROID_KEYSTORE_BASE64
```

e aggiungi nei segreti del repository (*Settings → Secrets and variables → Actions*) `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Conserva il file `.keystore` e le password fuori dal repository: senza di essi non si possono pubblicare aggiornamenti installabili sopra la versione precedente.

Build locale (serve JDK 21 e Android SDK, ad esempio da Android Studio): `npm run build && npx cap sync android`, poi apri `android/` in Android Studio oppure `cd android && ./gradlew assembleDebug -PappVersion=0.3.0`.

## Rilasci

La procedura completa, con la checklist, è in [docs/RELEASING.md](docs/RELEASING.md).

Con un tag `v*` (es. `git tag v0.3.0 && git push origin v0.3.0`, dopo aver portato `package.json` alla stessa versione) il workflow `release.yml` esegue test e build e crea una GitHub Release con:

- `beat4band-pwa-<tag>.zip`: il contenuto di `dist/`, da pubblicare su qualunque hosting statico HTTPS;
- `beat4band-<tag>.apk` (firmato per il rilascio) oppure `beat4band-<tag>-debug.apk`.

L'APK ha `versionName` uguale al tag senza «v» e `versionCode` = major·10000 + minor·100 + patch. I tag con trattino (es. `v0.3.0-beta.1`) vengono pubblicati come pre-release. Ogni push su `main` compila anche un APK di debug di prova, scaricabile dagli artifact del workflow CI.

## Specifiche

Il progetto usa [OpenSpec](https://github.com/Fission-AI/OpenSpec): le specifiche correnti sono in `openspec/specs/`, le change aperte in `openspec/changes/`, quelle completate in `openspec/changes/archive/`. L'ordine di lavoro (DAG) è in [docs/roadmap.md](docs/roadmap.md).

```bash
openspec list
openspec validate --all --strict
```
