# data-portability Specification

## Purpose
TBD - created by archiving change add-data-portability. Update Purpose after archive.
## Requirements
### Requirement: Backup JSON
L'utente SHALL poter esportare tutti i dati (brani, scalette, sessioni, esecuzioni, inclusi i record eliminati) in un unico file JSON versionato `beat4band-backup-AAAA-MM-GG.json`.

#### Scenario: Esportazione
- **WHEN** l'utente preme "Esporta backup" con 12 brani e 3 sessioni
- **THEN** viene prodotto un file con `format` "beat4band-backup", `version` 1, 12 brani e 3 sessioni

### Requirement: Importazione con unione
L'importazione di un backup MUST validare l'intero file prima di modificare l'archivio e SHALL unire i record per identificatore, con prevalenza della modifica più recente. Un file non valido MUST lasciare l'archivio invariato. Al termine l'app SHALL mostrare quanti record sono stati aggiunti, aggiornati o lasciati invariati.

#### Scenario: Unione
- **WHEN** si importa un backup che contiene un brano già presente ma modificato più di recente e un brano nuovo
- **THEN** il brano esistente viene aggiornato, quello nuovo aggiunto, e il rapporto indica 1 aggiunto e 1 aggiornato

#### Scenario: File non valido
- **WHEN** si importa un file JSON con struttura errata o di un'altra app
- **THEN** viene mostrato un errore e nessun dato viene modificato

#### Scenario: Eliminazione propagata
- **WHEN** il backup contiene come eliminato, con data più recente, un brano presente sul dispositivo
- **THEN** il brano viene eliminato sul dispositivo

### Requirement: Esportazione CSV
L'utente SHALL poter esportare in CSV il repertorio (titolo, artista, BPM, metro, tonalità, tolleranza, sezioni), le esecuzioni (data, tipo di sessione, sessione, brano, target, durata, BPM medio, dev. std, scarto medio, scarto medio assoluto, % in tolleranza, deriva, % campioni validi) e i campioni (di una sessione o di tutte). I file MUST usare separatore `;`, decimali con la virgola e codifica UTF-8 con BOM.

#### Scenario: Apertura in Excel
- **WHEN** l'utente apre `esecuzioni.csv` con Excel in italiano
- **THEN** ogni metrica è in una colonna separata e i decimali sono riconosciuti come numeri

### Requirement: Importazione del repertorio da CSV
L'utente SHALL poter importare brani da un CSV con intestazione che contenga almeno le colonne `titolo` e `bpm` (opzionali: `artista`, `metro`, `tonalita`, `note`), con separatore `;` o `,` riconosciuto automaticamente. Le righe non valide MUST essere segnalate con il numero di riga; i brani con stesso titolo e artista di uno esistente MUST essere saltati.

#### Scenario: Import parziale
- **WHEN** si importa un CSV con 10 righe, di cui una con BPM non numerico e una già presente nel repertorio
- **THEN** vengono aggiunti 8 brani e il rapporto indica la riga non valida e il duplicato

### Requirement: Condivisione dei file
Sui dispositivi che lo supportano, le esportazioni SHALL usare il menu di condivisione di sistema; altrimenti MUST avviare il download del file.

#### Scenario: Android
- **WHEN** l'utente esporta un backup da Chrome Android
- **THEN** si apre il menu di condivisione con il file allegato

