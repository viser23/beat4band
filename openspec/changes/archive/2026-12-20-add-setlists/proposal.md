## Why

Prove e concerti seguono una scaletta. Con la scaletta l'app sa quale brano aspettarsi e quale viene dopo: è la base del passaggio automatico al brano successivo durante il live.

## What Changes

- Scalette con nome, data, luogo e note.
- Aggiunta di brani dal repertorio, riordino, rimozione e duplicazione della scaletta.
- Gestione dei brani eliminati dal repertorio.

**Fuori perimetro**: esecuzione live della scaletta (change `add-live-performance`).

## Capabilities

### New Capabilities
- `setlists`: creazione e gestione delle scalette.

### Modified Capabilities
<!-- Nessuna -->

## Impact

- `src/domain/setlist.ts`, viste `#/setlists` e `#/setlists/:id`, store `setlists`.
