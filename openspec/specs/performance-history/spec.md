# performance-history Specification

## Purpose
TBD - created by archiving change add-history-statistics. Update Purpose after archive.
## Requirements
### Requirement: Elenco delle sessioni
Lo storico SHALL elencare le sessioni dalla più recente con data, tipo, titolo o scaletta, numero di esecuzioni e percentuale complessiva di tempo in tolleranza, e MUST permettere di filtrare per tipo (prova, concerto, studio).

#### Scenario: Filtro concerti
- **WHEN** l'utente filtra per "Concerto"
- **THEN** sono elencate solo le sessioni di tipo concerto

### Requirement: Dettaglio della sessione
Il dettaglio di una sessione SHALL mostrare ogni esecuzione con brano, orario, durata e metriche, e un grafico del BPM nel tempo con il target e la banda di tolleranza. Le esecuzioni con meno del 50% di campioni validi MUST essere contrassegnate come "dati scarsi".

#### Scenario: Grafico con sezioni
- **WHEN** l'utente apre un'esecuzione di un brano con sezioni 90 e 120
- **THEN** il grafico mostra la banda di tolleranza a gradini, a 90 e poi a 120 BPM

### Requirement: Modifica ed eliminazione
L'utente SHALL poter cambiare titolo, tipo e note di una sessione, assegnare un'esecuzione a un altro brano ed eliminare (con "Annulla" per 5 s) sessioni ed esecuzioni. L'eliminazione di una sessione MUST eliminare anche le sue esecuzioni.

#### Scenario: Riassegnazione
- **WHEN** un'esecuzione è stata attribuita al brano sbagliato e l'utente la assegna al brano corretto
- **THEN** il target delle metriche resta quello registrato, mentre le statistiche per brano la contano sotto il nuovo brano

