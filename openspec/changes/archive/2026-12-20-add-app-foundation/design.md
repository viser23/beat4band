## Context

Codice attuale: motore puro TS (`src/engine`), acquisizione (`src/audio`), UI DOM imperativa in `src/main.ts`. Le prossime change aggiungono 5 aree e un modello dati con sincronizzazione futura.

## Goals / Non-Goals

**Goals:** UI componibile e testabile; stato dell'ascolto globale e indipendente dalle viste; archivio locale con API a repository, sostituibile in test; modello dati compatibile con merge e sincronizzazione.

**Non-Goals:** server, autenticazione, temi multipli.

## Decisions

### D1. Preact + signals
Preact (~4 kB) con JSX e `@preact/signals` per lo stato reattivo condiviso (sessione audio, stima corrente, impostazioni).
*Alternative*: Lit (web components, più verboso per form complessi), Svelte (compilatore aggiuntivo), React (più pesante). Vanilla: non sostenibile con 10+ viste.

### D2. Router minimale via hash
`#/live`, `#/songs`, `#/songs/:id`, `#/setlists`, `#/setlists/:id`, `#/history`, `#/history/:id`, `#/stats`, `#/stats/songs/:id`, `#/settings`. Funziona su qualsiasi hosting statico (GitHub Pages) e nel WebView Android senza riscritture server.

### D3. Servizi globali fuori dall'albero dei componenti
`AudioService` (avvio/arresto, motore, stime come signal) e `LiveController` (change live) vivono in moduli singleton; le viste li leggono. Così la navigazione non interrompe l'ascolto.

### D4. IndexedDB con `idb` e repository
Store: `songs`, `setlists`, `sessions`, `performances`, `meta`. Ogni record ha `id` (UUID v4), `createdAt`, `updatedAt` (ms epoch), `deletedAt` (null o ms), `deviceId`. Le API (`SongRepository`, …) espongono `list`, `get`, `put`, `remove` (logica), `listChangedSince(ts)` e `merge(records)`, cioè l'unione last-writer-wins usata da import e sincronizzazione.
Un'implementazione in memoria (`MemoryDatabase`) consente i test e fa da ripiego quando IndexedDB non è disponibile.
*Alternative*: Dexie (più funzioni, più peso), `localStorage` (limiti di spazio, sincrono).

### D5. Versionamento e migrazioni
`DB_VERSION` con funzioni `upgrade(oldVersion)` cumulative. La v1 importa `beat4band.settings.v1` da `localStorage`.

### D6. Aggiornamento PWA su richiesta
`registerType: 'prompt'`: banner "Nuova versione disponibile"; se l'ascolto è attivo, il banner compare dopo l'arresto.

### D7. Test
Logica di dominio e repository con Vitest (`fake-indexeddb`). Componenti con test mirati in `happy-dom` solo dove c'è logica di vista non banale; il resto con prova end-to-end in browser reale.

## Risks / Trade-offs

- [Eviction dello storage su Android in condizioni di poco spazio] → `navigator.storage.persist()`; backup JSON (change data-portability).
- [Riscrittura dell'interfaccia del prototipo] → il motore e l'acquisizione restano invariati; prova E2E con microfono finto prima del rilascio.

## Migration Plan

Al primo avvio della nuova versione: creazione del database, importazione delle impostazioni del prototipo, nessuna perdita di dati (il prototipo non salvava altro).
