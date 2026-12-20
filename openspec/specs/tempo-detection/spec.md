# tempo-detection Specification

## Purpose
Stima in tempo reale del BPM da un segnale audio, con confidenza euristica e gestione degli errori di ottava.
## Requirements
### Requirement: Intervallo di tempo supportato
Il motore SHALL stimare tempi compresi in un intervallo configurabile, di default 60–200 BPM, e MUST restituire stime solo dentro tale intervallo.

#### Scenario: Tempo nell'intervallo
- **WHEN** il segnale è un click di metronomo a 90 BPM
- **THEN** la stima è compresa tra 89 e 91 BPM

#### Scenario: Stima confinata all'intervallo
- **WHEN** il motore è configurato con intervallo 60–200 BPM e analizza qualsiasi segnale
- **THEN** nessuna stima restituita è inferiore a 60 o superiore a 200 BPM

### Requirement: Precisione su segnali controllati
Su segnali sintetici controllati il motore MUST stimare il BPM con errore assoluto ≤ 1 BPM entro 8 secondi di segnale.

#### Scenario: Click di metronomo
- **WHEN** il segnale è un click a 120 BPM o a 128,5 BPM, lungo 12 secondi
- **THEN** l'ultima stima differisce dal tempo reale di al massimo 1 BPM

#### Scenario: Pattern di batteria
- **WHEN** il segnale è un pattern sintetico di cassa, rullante e charleston in ottavi a 100 BPM e a 140 BPM, lungo 12 secondi
- **THEN** l'ultima stima differisce dal tempo reale di al massimo 1 BPM

#### Scenario: Rumore di fondo
- **WHEN** a un click a 120 BPM si somma rumore bianco con rapporto segnale/rumore di 10 dB
- **THEN** l'ultima stima differisce dal tempo reale di al massimo 1 BPM

### Requirement: Aggiornamento continuo
Il motore SHALL produrre la prima stima dopo al massimo 6 secondi di segnale utile e SHALL aggiornarla almeno ogni 0,5 secondi, usando una finestra di analisi scorrevole che consenta di seguire variazioni di tempo.

#### Scenario: Prima stima
- **WHEN** inizia un click a 120 BPM
- **THEN** una stima con BPM tra 119 e 121 è disponibile entro 6 secondi

#### Scenario: Cambio di tempo
- **WHEN** il segnale passa da 100 a 120 BPM
- **THEN** entro 10 secondi dal cambio la stima differisce da 120 BPM di al massimo 1 BPM

### Requirement: Confidenza preliminare
Ogni stima MUST includere una confidenza euristica tra 0 e 1, ottenuta dalla salienza della periodicità e dalla stabilità delle stime recenti, con un livello qualitativo (bassa / media / alta). La confidenza SHALL NOT essere presentata come probabilità statistica.

#### Scenario: Segnale periodico pulito
- **WHEN** il segnale è un click stabile a 120 BPM da almeno 8 secondi
- **THEN** la confidenza è ≥ 0,6 (livello "alta")

#### Scenario: Rumore senza pulsazione
- **WHEN** il segnale è solo rumore bianco per 10 secondi
- **THEN** la confidenza di ogni stima prodotta è < 0,35 (livello "bassa")

### Requirement: Rilevazione del silenzio
Il motore MUST segnalare l'assenza di segnale utile quando il livello resta sotto una soglia configurabile, invece di produrre stime.

#### Scenario: Silenzio
- **WHEN** il segnale è silenzio o rumore a livello inferiore a −60 dBFS
- **THEN** il motore riporta lo stato "segnale debole" e nessun BPM

### Requirement: Correzione degli errori di ottava con BPM target
Quando è impostato un BPM target, il motore SHALL privilegiare, tra le periodicità candidate (tempo, doppio, metà), quella più vicina al target.

#### Scenario: Pattern in ottavi con target
- **WHEN** il segnale è un pattern di batteria a 140 BPM con charleston in ottavi e il target è 138 BPM
- **THEN** la stima è tra 139 e 141 BPM e non circa 70 o 280 BPM

