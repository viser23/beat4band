## Why

Le esecuzioni registrate servono a migliorare: la band vuole rivedere come è andata una prova, capire quali brani tende ad accelerare o rallentare e seguire i progressi nel tempo.

## What Changes

- Storico delle sessioni con dettaglio per esecuzione e grafico del BPM nel tempo rispetto al target.
- Metriche di esecuzione con definizioni precise (media, deviazione standard, scarto, % in tolleranza, deriva).
- Statistiche per brano (andamento, tendenza ad accelerare o rallentare) e panoramica della band.
- Modifica ed eliminazione di sessioni ed esecuzioni.

**Fuori perimetro**: esportazione dei dati (change `add-data-portability`).

## Capabilities

### New Capabilities
- `performance-history`: consultazione e gestione di sessioni ed esecuzioni.
- `statistics`: metriche di esecuzione, statistiche per brano e panoramica.

### Modified Capabilities
<!-- Nessuna -->

## Impact

- `src/stats/` (funzioni pure), `src/app/charts/` (grafici SVG senza dipendenze), viste `#/history`, `#/history/:id`, `#/stats`, `#/stats/songs/:id`.
