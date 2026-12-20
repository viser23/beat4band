## Context

I record hanno metadati per l'unione last-writer-wins (`add-app-foundation`). Il backup deve poter ripristinare tutto e propagare anche le eliminazioni.

## Goals / Non-Goals

**Goals:** formato stabile e versionato; importazione sicura (tutto o niente); CSV che si apre correttamente in Excel italiano.
**Non-Goals:** importazione di storico da CSV; formati proprietari.

## Decisions

### D1. Formato JSON
`{ "format": "beat4band-backup", "version": 1, "exportedAt", "deviceId", "songs": [], "setlists": [], "sessions": [], "performances": [] }`, con i record eliminati inclusi (tombstone), così l'importazione propaga anche le eliminazioni.

### D2. Importazione atomica
Prima si valida l'intero file (struttura, tipi, versione), poi si esegue l'unione in un'unica transazione IndexedDB. In caso di errore non cambia nulla. Il rapporto indica nuovi, aggiornati e invariati per tipo.

### D3. CSV per Excel italiano
Separatore `;`, decimali con la virgola, UTF-8 con BOM, date ISO (`2026-12-20 21:30`), valori con `;`, virgolette o a capo racchiusi tra virgolette (RFC 4180). In importazione il separatore (`;` o `,`) viene riconosciuto dalla riga di intestazione.

### D4. Condivisione
`navigator.share({ files })` se `navigator.canShare` accetta file (Android), altrimenti download con `<a download>`.

## Risks / Trade-offs

- [File molto grandi con molti campioni] → i campioni sono esportabili per singola sessione; il backup JSON li include tutti (circa 3 MB per 100 ore di esecuzioni).
