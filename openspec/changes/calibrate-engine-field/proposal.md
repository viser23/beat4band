## Why

Le soglie del motore (confidenza, silenzio, piegatura) sono tarate su segnali sintetici. Servono registrazioni reali della band (sala prove, chitarra sola, concerto) per verificarle e ricalibrarle.

## What Changes

- Raccolta di un corpus di registrazioni di riferimento con BPM noto.
- Test automatici sul corpus.
- Ricalibrazione delle soglie in base ai risultati.

**Fuori perimetro**: nuovi algoritmi di stima (eventuale change dedicata se il corpus lo richiede).

## Capabilities

### New Capabilities
<!-- Nessuna -->

### Modified Capabilities
- `tempo-detection`: aggiunta del requisito di accuratezza sulle registrazioni reali.

## Impact

- `tests/fixtures/recordings/` (file audio e manifest), `tests/field.test.ts`, eventuale script di decodifica (ffmpeg) per i formati compressi.
