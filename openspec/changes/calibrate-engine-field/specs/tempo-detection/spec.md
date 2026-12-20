## ADDED Requirements

### Requirement: Accuratezza su registrazioni reali
Sul corpus di registrazioni di riferimento con BPM noto e target impostato, il motore MUST produrre, dopo i primi 8 secondi, almeno il 90% di stime entro ±2 BPM. Le stime errate con livello almeno "media" MUST essere meno del 5%.

#### Scenario: Corpus di riferimento
- **WHEN** si eseguono i test sul corpus `tests/fixtures/recordings`
- **THEN** ogni file rispetta le soglie oppure il test segnala il file e le percentuali ottenute
