# beat4band

PWA che ascolta la band dal microfono del telefono, stima il tempo (BPM) e lo confronta con il BPM previsto per il brano.

> **Stato: prototipo.** Serve a verificare il motore audio in sala prove. Repertorio, storico, statistiche, esportazioni e sincronizzazione arriveranno con le change OpenSpec successive.

## Cosa fa

- Rileva il BPM dal microfono (60–200 BPM) e lo aggiorna ogni 0,5 s su una finestra di 8 s. La prima stima arriva dopo circa 4–5 s.
- Mostra lo scarto rispetto al **BPM target** con un colore: verde entro ±T, giallo entro ±2T, rosso oltre, grigio se la stima non è affidabile.
- Mostra una **confidenza euristica** (bassa / media / alta). È un indicatore di qualità, **non** una probabilità statistica.
- Calcola la **media provvisoria** della ripresa (media ± deviazione standard delle stime affidabili), con il pulsante *Azzera*.
- Può analizzare anche un **file audio** (metronomo, registrazione di prova) con la stessa catena usata per il microfono.
- Tiene lo schermo acceso durante l'ascolto (Wake Lock). L'audio non lascia mai il dispositivo.

### Limiti noti

- **Ambiguità di ottava**: senza target, un pattern con charleston in ottavi fuori da ~90–150 BPM può essere letto al doppio o alla metà del tempo. Con il target impostato (che è il caso normale) l'ambiguità viene risolta.
- La stima è una media degli ultimi 8 s: dopo un cambio di tempo l'app impiega fino a ~10 s per adeguarsi. Non è adatta a passaggi rubato.
- Le soglie di confidenza e di silenzio sono tarate su segnali sintetici e vanno ricalibrate con registrazioni reali.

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
src/engine/   motore puro TS (FFT, onset, stima del tempo, confidenza, feedback, media)
src/audio/    acquisizione browser: getUserMedia + AudioWorklet, sorgente file
src/ui/       impostazioni persistenti, wake lock
src/main.ts   interfaccia
tests/        test con segnali sintetici (click, batteria, rumore, cambi di tempo)
openspec/     specifiche e change (OpenSpec)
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

In Chrome Android: menu ⋮ → **Installa app** (oppure **Aggiungi a schermata Home**). L'app si apre a schermo intero e, dopo la prima visita, funziona anche offline. Non è un APK: un pacchetto Android (Capacitor) è previsto in una fase successiva.

## Rilasci

Con un tag `v*` (es. `git tag v0.1.0 && git push origin v0.1.0`) il workflow `release.yml` esegue test e build e crea una GitHub Release con allegato `beat4band-pwa-<tag>.zip`, cioè il contenuto di `dist/` da pubblicare su qualunque hosting statico HTTPS. I tag con trattino (es. `v0.2.0-beta.1`) vengono pubblicati come pre-release.

## Specifiche

Il progetto usa [OpenSpec](https://github.com/Fission-AI/OpenSpec). La change corrente è `openspec/changes/add-bpm-prototype/` (proposta, design, specifiche e task).

```bash
openspec list
openspec show add-bpm-prototype
openspec validate add-bpm-prototype --strict
```
