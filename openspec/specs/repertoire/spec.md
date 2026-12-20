# repertoire Specification

## Purpose
TBD - created by archiving change add-repertoire. Update Purpose after archive.
## Requirements
### Requirement: Creazione e modifica dei brani
L'utente SHALL poter creare e modificare brani con titolo (obbligatorio, 1–120 caratteri), artista, BPM di riferimento (obbligatorio, 30–300, un decimale), metro (2/4, 3/4, 4/4, 5/4, 6/8, 7/8, 12/8; predefinito 4/4), tonalità, tolleranza specifica opzionale (1, 2, 3 o 5 BPM) e note. I dati non validi MUST essere segnalati sul campo e il salvataggio MUST essere impedito.

#### Scenario: Brano valido
- **WHEN** l'utente inserisce titolo "Alba" e BPM 96 e salva
- **THEN** il brano compare nel repertorio con 96 BPM e metro 4/4

#### Scenario: BPM fuori intervallo
- **WHEN** l'utente inserisce BPM 400
- **THEN** il campo BPM mostra un errore e il brano non viene salvato

#### Scenario: Titolo mancante
- **WHEN** l'utente prova a salvare senza titolo
- **THEN** il campo titolo mostra un errore e il brano non viene salvato

### Requirement: Sezioni con tempi diversi
Un brano SHALL poter avere un elenco ordinato di sezioni, ciascuna con nome e BPM (30–300). L'utente MUST poter aggiungere, rinominare, riordinare ed eliminare le sezioni. L'app SHALL proporre nomi comuni (Intro, Strofa, Pre-ritornello, Ritornello, Bridge, Solo, Finale).

#### Scenario: Brano con tre sezioni
- **WHEN** l'utente aggiunge le sezioni Intro 90, Strofa 120, Finale 110 e salva
- **THEN** il dettaglio del brano mostra le tre sezioni in quest'ordine con i rispettivi BPM

#### Scenario: Riordino
- **WHEN** l'utente sposta Finale sopra Strofa
- **THEN** l'ordine diventa Intro, Finale, Strofa

### Requirement: Elenco e ricerca
Il repertorio SHALL mostrare i brani non eliminati ordinati per titolo, con la possibilità di ordinare per BPM. La ricerca MUST trovare i brani per titolo o artista ignorando maiuscole e accenti.

#### Scenario: Ricerca senza accenti
- **WHEN** l'utente cerca "perche"
- **THEN** compare il brano "Perché no"

#### Scenario: Ordine per BPM
- **WHEN** l'utente sceglie l'ordinamento per BPM
- **THEN** i brani sono elencati dal più lento al più veloce

### Requirement: Eliminazione con annullamento
L'eliminazione di un brano SHALL essere logica e MUST poter essere annullata per almeno 5 secondi tramite un pulsante "Annulla".

#### Scenario: Annullamento
- **WHEN** l'utente elimina un brano e preme "Annulla" entro 5 secondi
- **THEN** il brano torna nel repertorio senza modifiche

### Requirement: Tap tempo
Nell'editor del brano l'utente SHALL poter ricavare il BPM toccando un pulsante a tempo: il valore è la mediana degli intervalli tra gli ultimi tocchi (almeno 4) e una pausa superiore a 2 secondi riavvia la misura.

#### Scenario: Tocchi regolari
- **WHEN** l'utente tocca 8 volte a intervalli di 500 ms
- **THEN** il BPM proposto è 120

#### Scenario: Pausa
- **WHEN** dopo alcuni tocchi passano 3 secondi senza tocchi
- **THEN** il tocco successivo avvia una nuova misura

