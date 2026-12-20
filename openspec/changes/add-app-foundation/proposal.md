## Why

Il prototipo è una singola schermata con impostazioni in `localStorage`. L'app completa ha repertorio, scalette, ascolto live, storico, statistiche, esportazioni e sincronizzazione: servono una struttura a più schermate e un archivio locale strutturato, affidabile offline e pronto per la sincronizzazione.

## What Changes

- Interfaccia riscritta in Preact con navigazione a schede (Live, Repertorio, Scalette, Storico, Impostazioni) e routing via hash.
- L'ascolto continua mentre si naviga, con una barra compatta che mostra il BPM nelle altre schermate.
- Archivio locale IndexedDB con schema versionato e migrazioni, metadati di record pronti per la sincronizzazione (id, timestamp, eliminazione logica, dispositivo).
- Aggiornamento della PWA su richiesta, mai durante l'ascolto.
- Migrazione automatica delle impostazioni del prototipo.

**Fuori perimetro**: le funzionalità delle singole schermate (change successive).

## Capabilities

### New Capabilities
- `app-shell`: struttura dell'app, navigazione, ascolto persistente tra schermate, aggiornamenti, ergonomia touch.
- `local-data`: archiviazione locale, metadati dei record, migrazioni, gestione degli errori di archiviazione.

### Modified Capabilities
<!-- Nessuna: il comportamento del motore e del feedback non cambia. -->

## Impact

- Nuove dipendenze runtime: `preact`, `@preact/signals`, `idb`. Dev: `@preact/preset-vite`, `fake-indexeddb`.
- `src/main.ts` sostituito da `src/app/` (shell, router, viste), `src/data/` (archivio), `src/audio/` e `src/engine/` invariati.
