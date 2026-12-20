## MODIFIED Requirements

### Requirement: Intervallo di tempo supportato
Il motore SHALL stimare tempi compresi in un intervallo configurabile, di default 60–200 BPM, e MUST restituire stime solo dentro tale intervallo. Quando è impostato un BPM target, l'intervallo SHALL essere esteso fino a includere il target con un margine del 30%, entro i limiti 30–300 BPM. Una stima MUST NOT cadere sul bordo dell'intervallo solo perché l'autocorrelazione continua a crescere oltre il bordo.

#### Scenario: Tempo nell'intervallo
- **WHEN** il segnale è un click di metronomo a 90 BPM
- **THEN** la stima è compresa tra 89 e 91 BPM

#### Scenario: Stima confinata all'intervallo
- **WHEN** il motore è configurato con intervallo 60–200 BPM, senza target, e analizza qualsiasi segnale
- **THEN** nessuna stima restituita è inferiore a 60 o superiore a 200 BPM

#### Scenario: Target oltre l'intervallo
- **WHEN** il segnale è un click a 220 BPM e il target è 220
- **THEN** l'ultima stima è entro ±1,5 BPM da 220

#### Scenario: Target sotto l'intervallo
- **WHEN** il segnale è un click a 50 BPM e il target è 52
- **THEN** l'ultima stima è entro ±1,5 BPM da 50
