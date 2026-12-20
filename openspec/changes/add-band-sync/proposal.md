## Why

Una band ha più membri e più telefoni: repertorio, scalette e storico devono essere condivisi, così chiunque registri una prova arricchisce lo storico comune e chiunque modifichi un BPM lo aggiorna per tutti.

## What Changes

- Account con accesso via email (codice o link monouso) e band con membri invitati tramite codice.
- Sincronizzazione offline-first di brani, scalette, sessioni ed esecuzioni con un server centrale.
- Conflitti risolti per record con l'ultima modifica, eliminazioni propagate.
- Stato della sincronizzazione visibile; nessuna attività di rete durante l'ascolto.

**Fuori perimetro**: chat, permessi granulari per brano, più band per lo stesso account nella prima versione.

## Capabilities

### New Capabilities
- `band-sync`: account, band, sincronizzazione tra dispositivi tramite server.

### Modified Capabilities
<!-- Nessuna: `local-data` prevede già i metadati e l'unione usati qui. -->

## Impact

- Servizio backend esterno (vedi design: scelta da confermare), `src/sync/`, sezione "Band" in Impostazioni.
- Dati personali: email dei membri e dati di esecuzione sul server; nessun audio.
