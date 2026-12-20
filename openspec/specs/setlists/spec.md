# setlists Specification

## Purpose
TBD - created by archiving change add-setlists. Update Purpose after archive.
## Requirements
### Requirement: Creazione e modifica delle scalette
L'utente SHALL poter creare scalette con nome (obbligatorio, 1–120 caratteri), data, luogo e note, e aggiungervi brani scelti dal repertorio con selezione multipla. Lo stesso brano MAY comparire più volte.

#### Scenario: Nuova scaletta
- **WHEN** l'utente crea la scaletta "Prova giovedì" e aggiunge i brani A, B e C
- **THEN** la scaletta mostra A, B, C in quest'ordine con i rispettivi BPM e il conteggio "3 brani"

#### Scenario: Nome mancante
- **WHEN** l'utente prova a salvare una scaletta senza nome
- **THEN** viene mostrato un errore e la scaletta non viene salvata

### Requirement: Ordine dei brani
L'utente MUST poter spostare ogni voce trascinandola dalla sua maniglia oppure con i comandi «Sposta su» e «Sposta giù» (raggiungibili anche da tastiera e lettore di schermo), e rimuoverla; l'ordine SHALL essere salvato immediatamente.

#### Scenario: Spostamento
- **WHEN** nella scaletta A, B, C l'utente sposta C in su due volte
- **THEN** l'ordine diventa C, A, B e resta tale dopo il riavvio

#### Scenario: Trascinamento
- **WHEN** nella scaletta A, B, C l'utente trascina C sopra A tenendo la maniglia
- **THEN** l'ordine diventa C, A, B

### Requirement: Duplicazione
L'utente SHALL poter duplicare una scaletta; la copia ha nome "<nome> (copia)" e le stesse voci nello stesso ordine.

#### Scenario: Copia
- **WHEN** l'utente duplica "Concerto estate"
- **THEN** compare "Concerto estate (copia)" con gli stessi brani

### Requirement: Brani non disponibili
Se un brano della scaletta viene eliminato dal repertorio, la voce MUST restare visibile come "Brano non disponibile", senza bloccare la scaletta.

#### Scenario: Brano eliminato
- **WHEN** il brano B viene eliminato dal repertorio
- **THEN** la scaletta mostra A, "Brano non disponibile", C

### Requirement: Eliminazione delle scalette
L'eliminazione di una scaletta SHALL essere logica, con "Annulla" per almeno 5 secondi, e MUST NOT eliminare i brani né lo storico delle esecuzioni.

#### Scenario: Eliminazione
- **WHEN** l'utente elimina una scaletta già suonata
- **THEN** la scaletta scompare dall'elenco, mentre brani e sessioni restano invariati

