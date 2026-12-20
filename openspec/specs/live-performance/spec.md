# live-performance Specification

## Purpose
TBD - created by archiving change add-live-performance. Update Purpose after archive.
## Requirements
### Requirement: Modalità di ascolto
La schermata Live SHALL permettere di scegliere tra modalità libera (target manuale, comportamento del prototipo), brano singolo (scelto dal repertorio) e scaletta (scelta tra le scalette). Dalla scheda di una scaletta un pulsante "Suona" MUST aprire il Live in modalità scaletta.

#### Scenario: Avvio da scaletta
- **WHEN** l'utente preme "Suona" sulla scaletta [A 120 BPM, B 96 BPM]
- **THEN** il Live mostra A come brano corrente con target 120 e B come successivo

### Requirement: Sessioni
Il primo avvio dell'ascolto SHALL creare una sessione di tipo prova, concerto o studio (predefinito: prova), associata all'eventuale scaletta. Fermare e riavviare l'ascolto MUST NOT chiudere la sessione; il pulsante "Termina sessione" SHALL chiuderla e mostrare il riepilogo.

#### Scenario: Pausa e ripresa
- **WHEN** l'utente ferma l'ascolto e lo riavvia dopo 2 minuti
- **THEN** le nuove esecuzioni appartengono alla stessa sessione

### Requirement: Target dal brano corrente
In modalità brano o scaletta il target MUST essere il BPM della sezione corrente (o del brano, se non ha sezioni) e la tolleranza quella del brano, se definita, altrimenti quella predefinita. I pulsanti ±1 SHALL modificare il target solo per l'esecuzione corrente, salvo conferma esplicita "Salva nel brano".

#### Scenario: Tolleranza del brano
- **WHEN** il brano corrente ha tolleranza 3 e quella predefinita è 2
- **THEN** il feedback usa la tolleranza 3

### Requirement: Inizio e fine automatici delle esecuzioni
Un'esecuzione SHALL iniziare alla prima stima con confidenza almeno media e terminare quando per un intervallo configurabile (predefinito 6 s, da 3 a 20 s) non arrivano stime affidabili. Le esecuzioni con meno di 15 s di stime affidabili MUST essere scartate.

#### Scenario: Brano completo
- **WHEN** si suona un brano per 3 minuti e poi si parla senza pulsazione per 8 s
- **THEN** viene salvata un'esecuzione di circa 3 minuti

#### Scenario: Falso inizio
- **WHEN** la band attacca per 8 s, si ferma per 10 s e poi riparte
- **THEN** il primo frammento viene scartato e il brano corrente resta lo stesso

### Requirement: Passaggio al brano successivo
In modalità scaletta, alla fine di un'esecuzione il brano corrente SHALL diventare il successivo disponibile (se l'opzione "Avanza automaticamente", attiva per impostazione predefinita, è abilitata). I pulsanti "Precedente" e "Successivo" MUST essere sempre disponibili. Dopo l'ultimo brano l'app SHALL mostrare "Scaletta completata".

#### Scenario: Avanzamento
- **WHEN** termina l'esecuzione di A nella scaletta [A, B, C]
- **THEN** il brano corrente diventa B e il target diventa il BPM di B

#### Scenario: Brano non disponibile saltato
- **WHEN** termina A e il brano successivo non è disponibile
- **THEN** il brano corrente diventa C

### Requirement: Suggerimento del brano dal tempo
Nei primi 20 s di un'esecuzione in modalità scaletta, se il BPM rilevato si discosta di oltre l'8% dal target atteso ed è entro il 3% dal BPM di un altro brano non ancora suonato della scaletta, l'app SHALL proporre quel brano con un pulsante di conferma. Il cambio MUST NOT avvenire senza conferma.

#### Scenario: Brano suonato fuori ordine
- **WHEN** è atteso B (96 BPM) ma si rileva stabilmente 140 e C ha 142 BPM
- **THEN** compare il suggerimento "Sembra «C»" e, alla conferma, l'esecuzione in corso viene assegnata a C

### Requirement: Sezioni durante l'esecuzione
Per i brani con sezioni, la sezione corrente SHALL avanzare automaticamente quando per almeno 4 s le stime affidabili sono più vicine al BPM della sezione successiva che a quello della corrente. Il BPM di ciascuna sezione MUST essere considerato anche a metà e al doppio, perché il motore riporta la lettura nell'ottava del target corrente. Un tocco su una sezione MUST impostarla manualmente. Se due sezioni consecutive differiscono di meno di 3 BPM, anche considerando metà e doppio, l'avanzamento automatico tra loro è disattivato.

#### Scenario: Cambio di tempo
- **WHEN** il brano ha sezioni 90 e 120 BPM e si rilevano stime affidabili a 120 per 5 s
- **THEN** la sezione corrente diventa la seconda e il target diventa 120

#### Scenario: Sezione a tempo doppio
- **WHEN** il brano ha sezioni 63 e 150 BPM e, con target 63, si rilevano stime affidabili a 74,5 per 5 s
- **THEN** la sezione corrente diventa la seconda e il target diventa 150

#### Scenario: Sezioni a distanza di ottava
- **WHEN** il brano ha sezioni 63 e 126 BPM
- **THEN** l'avanzamento automatico tra le due è disattivato

### Requirement: Registrazione delle esecuzioni
Durante un'esecuzione l'app MUST registrare un campione al secondo (tempo, BPM, livello di confidenza, target, sezione) e salvarlo in archivio almeno ogni 10 s. Un'esecuzione interrotta da una chiusura imprevista SHALL essere recuperata al successivo avvio, conclusa all'ultimo campione salvato.

#### Scenario: Chiusura imprevista
- **WHEN** l'app viene chiusa durante un brano dopo 95 s di esecuzione
- **THEN** al riavvio lo storico contiene l'esecuzione con almeno 85 s di campioni

### Requirement: Riepilogo della sessione
Alla chiusura della sessione l'app SHALL mostrare per ogni esecuzione il brano, la durata, il BPM medio, lo scarto medio dal target e la percentuale di tempo in tolleranza.

#### Scenario: Riepilogo
- **WHEN** l'utente termina una sessione con 2 esecuzioni
- **THEN** il riepilogo elenca 2 righe con i valori indicati e un collegamento al dettaglio nello storico

