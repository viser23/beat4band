# tempo-detection Specification

## Purpose
Stima in tempo reale del BPM da un segnale audio, con confidenza euristica e gestione degli errori di ottava.
## Requirements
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
Ogni stima MUST includere una confidenza euristica tra 0 e 1, ottenuta come salienza normalizzata della periodicità moltiplicata per il quadrato della stabilità delle stime recenti, con un livello qualitativo (bassa / media / alta). La confidenza SHALL NOT essere presentata come probabilità statistica.

#### Scenario: Segnale periodico pulito
- **WHEN** il segnale è un click stabile a 120 BPM da almeno 8 secondi
- **THEN** la confidenza è ≥ 0,6 (livello "alta")

#### Scenario: Rumore senza pulsazione
- **WHEN** il segnale è solo rumore bianco per 10 secondi, con o senza target
- **THEN** la confidenza di ogni stima prodotta è < 0,35 (livello "bassa")

#### Scenario: Strumento ad attacco morbido stabile
- **WHEN** il segnale è una chitarra arpeggiata o strummata a 80 o 110 BPM con imprecisioni umane (jitter 12 ms, rumore a 15 dB di SNR) e il target è a 1 BPM dal tempo reale
- **THEN** dopo 8 secondi almeno il 75% delle stime ha livello "media" o "alta" e almeno il 90% è entro ±1,5 BPM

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

### Requirement: Pulsazione rada
Con un BPM target impostato, il motore SHALL riconoscere il tempo anche quando gli attacchi cadono solo ogni 2, 3 o 4 battiti, riportando la periodicità al multiplo più vicino al target. Una periodicità presente a livello di battito MUST prevalere su una piegata.

#### Scenario: Accordi su 1 e 3
- **WHEN** una chitarra suona accordi lasciati vibrare solo sui battiti 1 e 3 a 80 BPM e il target è 79
- **THEN** l'ultima stima è entro ±2 BPM da 80

#### Scenario: Un accordo per battuta in 3/4
- **WHEN** un accordo cade ogni 3 battiti a 120 BPM e il target è 119
- **THEN** l'ultima stima è entro ±2 BPM da 120

#### Scenario: Il target non inventa il tempo
- **WHEN** la chitarra suona strumming regolare a 67 BPM e il target è 90
- **THEN** l'ultima stima è entro ±1,5 BPM da 67

### Requirement: Brano diverso dal target
Quando è impostato un BPM target, il motore SHALL confrontare la lettura guidata dal target con una lettura senza target. Se le due differiscono per un rapporto che non è un'ottava (doppio o metà), il motore MUST riportare la lettura senza target, a meno che la periodicità guidata sia nettamente più marcata. Così un brano suonato a un tempo lontano dal target (ad esempio il brano sbagliato della scaletta) viene misurato al suo tempo reale e può essere riconosciuto.

#### Scenario: Batteria più veloce del target
- **WHEN** il segnale è un pattern di batteria a 140 BPM e il target è 96
- **THEN** l'ultima stima è entro ±1,5 BPM da 140

#### Scenario: Batteria più lenta del target
- **WHEN** il segnale è un pattern di batteria a 100 BPM e il target è 140
- **THEN** l'ultima stima è entro ±1,5 BPM da 100

#### Scenario: L'ottava resta corretta dal target
- **WHEN** il segnale è un arpeggio di chitarra a 80 BPM e il target è 81
- **THEN** la stima resta vicina a 80 anche quando la lettura senza target è circa 160

