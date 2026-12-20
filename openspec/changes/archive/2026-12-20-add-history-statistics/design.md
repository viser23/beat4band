## Context

Le esecuzioni contengono campioni a 1 Hz con BPM, livello, target e sezione. Lo storico deve funzionare offline su telefono, anche con centinaia di esecuzioni.

## Goals / Non-Goals

**Goals:** metriche definite in modo univoco e testabile; grafici leggibili su telefono; calcoli rapidi.
**Non-Goals:** analisi audio a posteriori, confronti tra band.

## Decisions

### D1. Metriche come funzioni pure
`performanceStats(samples, tolerance)` → `{ durationSec, validSamples, meanBpm, stdBpm, meanDeviation, meanAbsDeviation, inTolerancePct, driftBpm | null }`, calcolate sui soli campioni con livello almeno "media". Lo scarto di ogni campione è rispetto al suo target, quindi tiene conto delle sezioni. Deriva = media degli ultimi 30 s − media dei primi 30 s, solo per esecuzioni con almeno 60 s di campioni validi. I risultati vengono salvati nel record a fine esecuzione e ricalcolabili.

### D2. Tendenza per brano
Sulle ultime 10 esecuzioni complete del brano: scarto medio > +T/2 ⇒ "tende ad accelerare", < −T/2 ⇒ "tende a rallentare", altrimenti "stabile" (T = tolleranza effettiva). Servono almeno 3 esecuzioni, altrimenti "dati insufficienti".

### D3. Grafici SVG propri
Linea del BPM nel tempo, banda di tolleranza attorno al target (a gradini per le sezioni), punti a bassa confidenza esclusi. Per l'andamento del brano: un punto per esecuzione (scarto medio). Una libreria grafica (Chart.js, uPlot) aggiungerebbe 40–200 kB per due tipi di grafico. Ogni grafico ha un riassunto testuale accessibile.

### D4. Indici
Store `performances` con indici `bySession` e `bySong`, così storico e statistiche per brano non scorrono tutto l'archivio.

## Risks / Trade-offs

- [Statistiche falsate da esecuzioni con poca confidenza] → la percentuale di campioni validi è mostrata; le esecuzioni sotto il 50% di campioni validi sono segnalate come "dati scarsi".
