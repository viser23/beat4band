## Why

Il valore dell'app sta nell'uso reale: la band suona una scaletta, l'app sa qual è il brano corrente e quale la sezione, imposta da sola il target, si accorge della fine di un brano e passa al successivo, e registra come è andata ogni esecuzione per lo storico e le statistiche.

## What Changes

- Tre modalità di ascolto: libera (target manuale, come il prototipo), brano singolo, scaletta.
- Sessioni (prova, concerto, studio) create all'avvio e chiuse con "Termina", con riepilogo finale.
- Inizio e fine automatici delle esecuzioni dei brani; passaggio automatico al brano successivo della scaletta.
- Suggerimento del brano in base al tempo rilevato, quando la band suona un brano diverso da quello atteso.
- Tracciamento delle sezioni a tempo diverso, automatico o manuale.
- Registrazione delle stime (1 al secondo) con salvataggio progressivo e recupero dopo una chiusura imprevista.

**Fuori perimetro**: consultazione dello storico e statistiche (change `add-history-statistics`).

## Capabilities

### New Capabilities
- `live-performance`: modalità di ascolto, sessioni, brano e sezione correnti, rilevamento di inizio e fine brano, passaggio e suggerimento del brano, registrazione delle esecuzioni.

### Modified Capabilities
<!-- Nessuna: il feedback (`tempo-feedback`) resta invariato; cambia solo da dove arriva il target. -->

## Impact

- `src/live/` (macchina a stati pura `LiveController`, registratore), vista `#/live`, store `sessions` e `performances`.
