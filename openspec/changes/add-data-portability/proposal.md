## Why

I dati della band devono essere salvabili, trasferibili e analizzabili altrove: backup prima di cambiare telefono, passaggio del repertorio a un altro membro, analisi in un foglio di calcolo, importazione di una scaletta già tenuta in Excel.

## What Changes

- Backup JSON completo e importazione con unione (stessa logica della futura sincronizzazione).
- Esportazione CSV di repertorio, esecuzioni e campioni, leggibile da Excel in italiano.
- Importazione del repertorio da CSV.
- Condivisione dei file tramite il menu di condivisione del telefono, quando disponibile.

**Fuori perimetro**: sincronizzazione automatica (change `add-band-sync`).

## Capabilities

### New Capabilities
- `data-portability`: esportazione e importazione JSON/CSV.

### Modified Capabilities
<!-- Nessuna -->

## Impact

- `src/portability/` (serializzazione, CSV, validazione), sezione "Dati" in Impostazioni.
