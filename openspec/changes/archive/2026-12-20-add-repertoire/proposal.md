## Why

Per confrontare il tempo suonato con quello previsto, la band deve poter registrare i propri brani con il BPM di riferimento, incluse le variazioni interne (es. intro lenta, ritornello più veloce).

## What Changes

- Archivio brani: titolo, artista, BPM, metro, tonalità, tolleranza specifica, note.
- Sezioni ordinate con BPM propri, per i brani con variazioni di tempo.
- Elenco con ricerca e ordinamento; eliminazione con annullamento.
- Tap tempo per ricavare il BPM battendo sullo schermo.

**Fuori perimetro**: scalette, uso live dei brani, condivisione tra dispositivi.

## Capabilities

### New Capabilities
- `repertoire`: gestione dei brani e delle loro sezioni a tempo diverso.

### Modified Capabilities
<!-- Nessuna -->

## Impact

- `src/domain/song.ts` (modello e validazione), `src/domain/tap-tempo.ts`, viste `#/songs` e `#/songs/:id`, store `songs`.
