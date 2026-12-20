# ui-design Specification

## Purpose
TBD - created by archiving change polish-ui-ux. Update Purpose after archive.
## Requirements
### Requirement: Colori con un solo significato
Verde, ambra e rosso MUST essere usati solo per lo stato del tempo (in tempo, vicino, fuori) e per le percentuali in tolleranza. Le azioni principali SHALL usare il colore d'accento; il pulsante per fermare l'ascolto MUST NOT essere rosso. Il testo MUST avere un contrasto di almeno 4,5:1 sullo sfondo su cui appare.

#### Scenario: Pulsanti principali
- **WHEN** l'utente guarda «Avvia», «Nuovo brano» o «Salva»
- **THEN** usano il colore d'accento e non il verde di «in tempo»

### Requirement: Schermata da palco
Durante l'ascolto in modalità brano o scaletta, il titolo del brano corrente, il BPM rilevato e il pulsante Avvia/Ferma MUST essere visibili insieme senza scorrere su uno schermo di 360×740 px. Il pulsante Avvia/Ferma SHALL stare in una barra fissa in basso, nella stessa posizione in ogni modalità, con «Precedente» e «Successivo» ai lati in modalità scaletta.

#### Scenario: Scaletta in ascolto
- **WHEN** la band suona il terzo brano di una scaletta su un telefono 360×740
- **THEN** sono visibili senza scorrere il titolo del brano, il BPM e i pulsanti Precedente, Ferma e Successivo

### Requirement: Nessun contenuto troncato senza necessità
Titoli di brani e scalette MUST essere leggibili per intero fino a 30 caratteri negli elenchi e negli editor su uno schermo largo 360 px; il campo del target MUST mostrare per intero valori fino a «300,5».

#### Scenario: Scaletta con titoli lunghi
- **WHEN** una scaletta contiene «Lettera da Milano» su uno schermo largo 360 px
- **THEN** il titolo è mostrato per intero nell'editor della scaletta

### Requirement: Stati vuoti con azione
Ogni elenco vuoto (repertorio, scalette, storico, statistiche) SHALL mostrare un'icona, una frase che spiega a cosa serve la sezione e un pulsante per l'azione successiva. La schermata Live a repertorio vuoto SHALL mostrare i passi per iniziare.

#### Scenario: Primo avvio
- **WHEN** l'utente apre l'app per la prima volta
- **THEN** la schermata Live mostra i passi «Aggiungi i brani», «Crea una scaletta», «Premi Avvia» con i collegamenti alle sezioni

### Requirement: Azioni distruttive discrete
Le azioni di eliminazione MUST NOT apparire come pulsanti pieni nella pagina: SHALL stare in un menu o in fondo alla pagina come testo, e MUST restare annullabili per almeno 5 secondi.

#### Scenario: Eliminare una scaletta
- **WHEN** l'utente apre l'editor di una scaletta
- **THEN** «Elimina» è nel menu ⋯ dell'intestazione e, dopo l'uso, compare «Annulla» per 5 secondi

### Requirement: Movimento ridotto e messa a fuoco
L'app MUST rispettare l'impostazione di sistema «riduci movimento» disattivando le transizioni non essenziali, e ogni elemento interattivo SHALL avere un indicatore di focus visibile da tastiera.

#### Scenario: Riduci movimento
- **WHEN** il sistema ha «riduci movimento» attivo
- **THEN** i cambi di colore della lettura avvengono senza animazione

