# pwa-delivery Specification

## Purpose
Distribuzione dell'app come PWA installabile, con integrazione continua e artefatti di rilascio.
## Requirements
### Requirement: PWA installabile
L'app SHALL includere un web app manifest (nome, icone 192 e 512 px, `display: standalone`, colori del tema) e un service worker, in modo da poter essere installata da Chrome Android con "Installa app" o "Aggiungi a schermata Home".

#### Scenario: Build con manifest e service worker
- **WHEN** viene eseguito `npm run build`
- **THEN** la cartella `dist/` contiene `index.html`, il manifest con icone 192 e 512 px e uno script del service worker

### Requirement: Shell disponibile offline
Dopo la prima visita, il service worker MUST mettere in cache la shell dell'app, così che l'app si apra anche senza connessione.

#### Scenario: Apertura offline
- **WHEN** l'app è stata aperta una volta online e il telefono è poi offline
- **THEN** l'app installata si apre e l'analisi dal microfono funziona

### Requirement: Integrazione continua
Il repository MUST avere un workflow CI che, su ogni push e pull request verso `main`, esegue installazione pulita, typecheck, test e build, fallendo se uno dei passi fallisce.

#### Scenario: Test falliti
- **WHEN** un test del motore fallisce
- **THEN** il workflow CI termina con esito negativo

### Requirement: Artefatti di rilascio
Al push di un tag `v*`, un workflow SHALL creare una GitHub Release con allegato l'archivio del build della PWA (`beat4band-pwa-<versione>.zip`).

#### Scenario: Tag di versione
- **WHEN** viene pubblicato il tag `v0.1.0`
- **THEN** la release `v0.1.0` contiene l'allegato `beat4band-pwa-v0.1.0.zip`

