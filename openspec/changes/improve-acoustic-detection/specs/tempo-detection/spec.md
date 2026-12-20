## MODIFIED Requirements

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

## ADDED Requirements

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
