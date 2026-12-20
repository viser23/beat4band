# app-shell Specification

## Purpose
TBD - created by archiving change add-app-foundation. Update Purpose after archive.
## Requirements
### Requirement: Navigazione principale
L'app SHALL offrire una barra di navigazione fissa con le schede Live, Repertorio, Scalette, Storico e Impostazioni. Ogni schermata MUST avere un indirizzo (hash) proprio, così che ricaricare la pagina o usare il tasto Indietro del telefono riporti alla schermata attesa.

#### Scenario: Cambio scheda
- **WHEN** l'utente tocca la scheda Repertorio
- **THEN** viene mostrato l'elenco dei brani e l'indirizzo diventa `#/songs`

#### Scenario: Ricaricamento
- **WHEN** l'utente è sul dettaglio di un brano e ricarica la pagina
- **THEN** l'app riapre lo stesso dettaglio

#### Scenario: Tasto Indietro
- **WHEN** l'utente apre un brano dall'elenco e preme Indietro
- **THEN** torna all'elenco dei brani

### Requirement: Ascolto persistente tra le schermate
L'ascolto attivo MUST continuare quando l'utente cambia schermata. Fuori dalla schermata Live SHALL essere visibile una barra compatta con BPM rilevato, colore di stato e pulsante per tornare al Live.

#### Scenario: Navigazione durante l'ascolto
- **WHEN** l'ascolto è attivo e l'utente apre lo Storico
- **THEN** l'analisi continua senza interruzioni e la barra compatta mostra il BPM aggiornato

### Requirement: Aggiornamento dell'app su richiesta
Quando è disponibile una nuova versione, l'app SHALL mostrare un avviso con il pulsante "Aggiorna". L'avviso MUST NOT comparire, e l'aggiornamento MUST NOT essere applicato, mentre l'ascolto è attivo.

#### Scenario: Nuova versione durante l'ascolto
- **WHEN** viene pubblicata una nuova versione mentre l'ascolto è attivo
- **THEN** l'avviso compare solo dopo l'arresto dell'ascolto

### Requirement: Ergonomia touch
Tutti gli elementi interattivi MUST avere un'area di tocco di almeno 44×44 px CSS, e l'interfaccia SHALL usare un tema scuro ad alto contrasto adatto a palchi poco illuminati.

#### Scenario: Dimensione dei pulsanti
- **WHEN** si misura un qualsiasi pulsante, link o campo dell'app su uno schermo largo 360 px
- **THEN** la sua area cliccabile è almeno 44×44 px

