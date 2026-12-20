## ADDED Requirements

### Requirement: Account e band
L'utente SHALL poter accedere con la propria email tramite codice monouso, creare una band o entrare in una band esistente con un codice di invito, vedere i membri e uscire dalla band. L'app MUST restare pienamente utilizzabile senza account.

#### Scenario: Ingresso con invito
- **WHEN** un membro condivide il codice di invito e un altro utente lo inserisce dopo l'accesso
- **THEN** il secondo utente entra nella band e riceve repertorio, scalette e storico

### Requirement: Sincronizzazione offline-first
Le modifiche locali MUST essere salvate subito sul dispositivo e inviate al server quando c'è connessione. La sincronizzazione SHALL avvenire all'avvio, entro 10 s da una modifica locale, al ritorno della connessione e su richiesta, e MUST essere sospesa durante l'ascolto attivo.

#### Scenario: Modifica offline
- **WHEN** un membro modifica il BPM di un brano senza connessione e poi torna online
- **THEN** entro 10 s dal ritorno della connessione la modifica è visibile sugli altri dispositivi dopo la loro sincronizzazione

#### Scenario: Ascolto attivo
- **WHEN** l'ascolto è attivo
- **THEN** non avvengono richieste di sincronizzazione, che riprendono all'arresto

### Requirement: Conflitti ed eliminazioni
In caso di modifiche concorrenti allo stesso record MUST prevalere quella con data di modifica più recente. Le eliminazioni SHALL essere propagate a tutti i dispositivi.

#### Scenario: Modifiche concorrenti
- **WHEN** due membri modificano lo stesso brano offline e poi si sincronizzano
- **THEN** su entrambi i dispositivi resta la versione modificata per ultima

### Requirement: Stato della sincronizzazione
L'app SHALL mostrare lo stato della sincronizzazione (sincronizzato, modifiche in attesa, offline, errore) e l'orario dell'ultima sincronizzazione riuscita.

#### Scenario: Errore di rete
- **WHEN** il server non è raggiungibile
- **THEN** lo stato indica "offline" o "errore" e le modifiche restano in attesa senza perdite

### Requirement: Riservatezza
Solo i membri di una band MUST poter leggere e modificare i dati della band, con il controllo applicato dal server. L'audio MUST NOT essere mai inviato.

#### Scenario: Accesso non autorizzato
- **WHEN** un utente autenticato che non è membro richiede i dati di una band
- **THEN** il server non restituisce alcun record
