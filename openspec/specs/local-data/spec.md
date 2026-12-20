# local-data Specification

## Purpose
TBD - created by archiving change add-app-foundation. Update Purpose after archive.
## Requirements
### Requirement: Persistenza locale
Brani, scalette, sessioni ed esecuzioni MUST essere salvati sul dispositivo (IndexedDB) e restare disponibili dopo il riavvio e senza connessione. L'app SHALL chiedere al browser l'archiviazione persistente.

#### Scenario: Dati dopo il riavvio
- **WHEN** l'utente crea un brano, chiude l'app e la riapre offline
- **THEN** il brano è presente

### Requirement: Metadati dei record
Ogni record SHALL avere un identificatore univoco (UUID), data di creazione, data di ultima modifica, identificatore del dispositivo che l'ha modificato e una data di eliminazione opzionale. Le eliminazioni MUST essere logiche (record marcato come eliminato), così da poter essere propagate da importazioni e sincronizzazione.

#### Scenario: Eliminazione logica
- **WHEN** l'utente elimina un brano
- **THEN** il brano scompare dagli elenchi e il record resta in archivio con `deletedAt` valorizzato e `updatedAt` aggiornato

#### Scenario: Unione per ultima modifica
- **WHEN** si uniscono all'archivio due versioni dello stesso record
- **THEN** prevale quella con `updatedAt` più recente; a parità, quella con `deviceId` maggiore in ordine lessicografico

### Requirement: Migrazioni di schema
L'archivio MUST essere versionato e ogni nuova versione SHALL migrare i dati esistenti senza perdite. Al primo avvio, target e tolleranza salvati dal prototipo MUST essere importati.

#### Scenario: Impostazioni del prototipo
- **WHEN** il prototipo aveva salvato target 96 e tolleranza 3 e si avvia la nuova versione
- **THEN** le impostazioni mostrano target libero 96 e tolleranza predefinita 3

### Requirement: Archivio non disponibile
Se IndexedDB non è disponibile, l'app SHALL funzionare con un archivio in memoria e MUST mostrare un avviso che i dati non verranno salvati.

#### Scenario: Navigazione privata senza IndexedDB
- **WHEN** l'apertura del database fallisce
- **THEN** l'app si avvia, l'ascolto funziona e un avviso indica che i dati andranno persi alla chiusura

