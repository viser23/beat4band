## Why

Durante le prime prove, con la sola chitarra l'app non mostrava un BPM utilizzabile. Le prove con chitarra sintetica hanno individuato due cause: (1) la confidenza era tarata sulla batteria, per cui stime corrette e stabili di strumenti con attacco morbido venivano mostrate come "non affidabili"; (2) con accordi radi (es. solo su 1 e 3) la pulsazione del battito non è presente nel segnale e il motore non restituiva nulla.

## What Changes

- Confidenza ricalibrata: soglie di salienza più basse e maggiore peso alla stabilità (salienza × stabilità²).
- Con il target impostato, il motore cerca anche periodicità più lente dell'intervallo e le riporta al tempo del battito (multiplo 1–4 più vicino al target), con una penalità per ogni battito in più, così una pulsazione presente a livello di battito prevale sempre.
- Nuovi test di regressione con chitarra sintetica (Karplus–Strong): strumming, arpeggio, accordi radi, valzer, esecuzione umanizzata.

**Fuori perimetro**: calibrazione su registrazioni reali (change `calibrate-engine-field`), nuove funzioni di onset (SuperFlux, whitening adattivo).

## Capabilities

### New Capabilities
<!-- Nessuna -->

### Modified Capabilities
- `tempo-detection`: confidenza ricalibrata; supporto alla pulsazione rada e agli strumenti non percussivi.

## Impact

- `src/engine/tempo.ts`, `src/engine/confidence.ts`, `tests/support/signals.ts`, `tests/acoustic.test.ts`, `tests/robustness.test.ts`.
