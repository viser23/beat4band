## 1. Infrastruttura

- [x] 1.1 Aggiungere Preact, signals, idb, preset Vite, fake-indexeddb; configurare JSX e test
- [x] 1.2 Router hash con parametri e gestione del tasto Indietro
- [x] 1.3 Shell: barra di navigazione, layout, stili condivisi (tema scuro, aree di tocco ≥ 44 px)

## 2. Dati locali

- [x] 2.1 Modello dei record (id, createdAt, updatedAt, deletedAt, deviceId) e generazione UUID/deviceId
- [x] 2.2 Database IndexedDB versionato (songs, setlists, sessions, performances, meta) e archivio in memoria
- [x] 2.3 Repository generico: list, get, put, remove logica, listChangedSince, merge last-writer-wins
- [x] 2.4 Migrazione delle impostazioni del prototipo; richiesta di archiviazione persistente
- [x] 2.5 Ripiego in memoria con avviso se IndexedDB non è disponibile
- [x] 2.6 Test dei repository e del merge

## 3. Ascolto globale

- [x] 3.1 `AudioService` singleton con signal per stato, stima corrente e diagnostica
- [x] 3.2 Schermata Live portata in Preact (funzioni del prototipo)
- [x] 3.3 Barra compatta dell'ascolto nelle altre schermate
- [x] 3.4 Impostazioni: tolleranza predefinita, schermo acceso, diagnostica

## 4. PWA

- [x] 4.1 Aggiornamento su richiesta (`registerType: 'prompt'`) rinviato a fine ascolto
- [x] 4.2 Prova E2E con microfono finto della nuova shell
