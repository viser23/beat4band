# tempo-feedback Specification

## Purpose
Confronto del BPM rilevato con il target: scarto, feedback a colori, media provvisoria e leggibilità sul palco.
## Requirements
### Requirement: BPM target modificabile
L'utente SHALL poter impostare un BPM target intero o con un decimale, tra 30 e 300, con inserimento diretto e pulsanti ±1. L'app MUST ricordare l'ultimo target sul dispositivo.

#### Scenario: Modifica con pulsanti
- **WHEN** il target è 120 e l'utente preme "+1"
- **THEN** il target diventa 121 e lo scarto viene ricalcolato immediatamente

#### Scenario: Persistenza
- **WHEN** l'utente imposta il target a 96 e ricarica l'app
- **THEN** il target mostrato è 96

### Requirement: Scarto e feedback a colori
L'app SHALL mostrare lo scarto con segno (rilevato − target) in BPM e un colore di stato in base a una tolleranza configurabile T (default 2 BPM):
verde se |scarto| ≤ T, giallo se T < |scarto| ≤ 2T, rosso se |scarto| > 2T, grigio se la confidenza è bassa o manca il segnale. Insieme al colore SHALL comparire un'indicazione testuale ("In tempo", "Troppo veloce", "Troppo lento").

#### Scenario: In tempo
- **WHEN** target 120, tolleranza 2, rilevato 121,5 con confidenza media
- **THEN** il colore è verde e il testo è "In tempo"

#### Scenario: Troppo veloce
- **WHEN** target 120, tolleranza 2, rilevato 125 con confidenza alta
- **THEN** il colore è rosso e il testo è "Troppo veloce", con scarto "+5,0"

#### Scenario: Leggermente lento
- **WHEN** target 120, tolleranza 2, rilevato 117 con confidenza alta
- **THEN** il colore è giallo e il testo è "Troppo lento"

#### Scenario: Confidenza bassa
- **WHEN** la stima ha confidenza bassa
- **THEN** il colore è grigio e il testo indica che la stima non è affidabile

### Requirement: Media provvisoria della ripresa
L'app SHALL calcolare durante la ripresa corrente la media e la deviazione standard delle stime con confidenza almeno media, e mostrare il numero di stime incluse. Un pulsante "Azzera" MUST svuotare la media senza fermare l'ascolto.

#### Scenario: Calcolo della media
- **WHEN** le stime incluse sono 119, 120, 121
- **THEN** la media mostrata è 120,0 e la deviazione standard è 0,8 (popolazione)

#### Scenario: Esclusione delle stime incerte
- **WHEN** arriva una stima con confidenza bassa
- **THEN** la media e il conteggio non cambiano

#### Scenario: Azzeramento
- **WHEN** l'utente preme "Azzera" durante l'ascolto
- **THEN** il conteggio torna a 0 e l'ascolto continua

### Requirement: Leggibilità sul palco
La schermata principale MUST mostrare il BPM rilevato con cifre alte almeno il 20% dell'altezza della finestra in orientamento verticale e SHALL mantenere lo schermo acceso durante l'ascolto, se il browser supporta la Wake Lock API.

#### Scenario: Schermo acceso
- **WHEN** l'ascolto è attivo su un browser che supporta Wake Lock
- **THEN** l'app acquisisce un wake lock dello schermo e lo rilascia all'arresto

