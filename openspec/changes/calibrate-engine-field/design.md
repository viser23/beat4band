## Context

Le registrazioni si fanno con il telefono (app Registratore o simili) suonando su un metronomo in cuffia, così il BPM reale è noto e il click non entra nella registrazione.

## Goals / Non-Goals

**Goals:** misura oggettiva dell'accuratezza sul campo; soglie giustificate dai dati.
**Non-Goals:** dataset pubblico.

## Decisions

### D1. Corpus
`tests/fixtures/recordings/manifest.json`: `{ file, bpm, targetBpm, kind (band|guitar|drums|…), notes }`. File WAV mono 48 kHz (conversione da m4a con ffmpeg), al massimo 60 s ciascuno, per contenere il peso del repository. Se pesano troppo, si usa Git LFS.

### D2. Metriche
Per file: percentuale di stime (dopo 8 s) entro ±2 BPM, percentuale con livello almeno "media", percentuale di stime errate con livello almeno "media" (falsi positivi).

## Risks / Trade-offs

- [Registrazioni personali nel repository pubblico] → solo con il consenso della band; in alternativa, corpus fuori dal repository ed esecuzione locale dei test.

## Open Questions

- Il repository è pubblico: le registrazioni possono essere pubblicate? Decisione della band.
