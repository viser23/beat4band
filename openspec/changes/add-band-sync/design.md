## Context

L'archivio locale ha già `updatedAt`, `deletedAt`, `deviceId` e `merge` last-writer-wins (`add-app-foundation`), usati anche dall'importazione dei backup (`add-data-portability`). La sincronizzazione riusa la stessa unione.

## Goals / Non-Goals

**Goals:** funzionamento completo offline; sincronizzazione incrementale; accesso ai dati solo ai membri della band (imposto dal server); costi nulli per una band.
**Non-Goals:** modifica collaborativa in tempo reale dello stesso campo; storico delle versioni.

## Decisions

### D1. Backend: Supabase (da confermare)
Postgres gestito con autenticazione email (OTP), Row Level Security per band e client JS. Il piano gratuito è ampiamente sufficiente (pochi MB per band). L'URL e la chiave pubblica (anon) possono stare nel client: la sicurezza è garantita dalle policy RLS.
*Alternative*: Firebase (NoSQL, regole proprie, lock-in Google); Cloudflare Workers + D1 (più codice da scrivere e mantenere: auth, API); PocketBase self-hosted (serve un server sempre acceso).
**Richiede all'utente**: creare un progetto Supabase e fornire URL e chiave anon.

### D2. Schema server
Tabelle `bands`, `band_members (band_id, user_id, role)`, e per i dati una tabella `records (band_id, kind, id, updated_at, deleted_at, device_id, data jsonb, server_seq bigserial)`. Una tabella generica evita migrazioni server a ogni modifica del modello client. Le policy RLS consentono lettura e scrittura solo ai membri della band.

### D3. Protocollo
- **Push**: record locali con `updatedAt` > ultimo push, inviati in blocchi da 200 (upsert condizionato: il server accetta solo se `updated_at` in arrivo è più recente).
- **Pull**: record con `server_seq` > ultimo cursore, uniti in locale con `merge`.
- **Quando**: all'avvio, 5 s dopo l'ultima modifica locale, al ritorno della connessione e con "Sincronizza ora". Sospesa durante l'ascolto attivo.

### D4. Ingresso in una band con dati locali
Alla prima adesione l'utente sceglie: "Unisci i miei dati alla band" (push di tutto) oppure "Usa solo i dati della band" (i dati locali restano, ma non vengono inviati).

## Risks / Trade-offs

- [Orologi dei dispositivi non sincronizzati falsano il last-writer-wins] → tolleranza accettata per un uso da band; in alternativa si può usare il tempo del server come `updated_at` all'upsert.
- [Dipendenza da un servizio esterno] → l'app resta pienamente funzionante offline; il backup JSON permette di migrare.

## Open Questions

- Conferma del backend (Supabase o alternativa) e creazione del progetto: **decisione dell'utente**, necessaria prima dell'implementazione.
