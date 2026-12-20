## ADDED Requirements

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
