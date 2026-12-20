## Context

Usa l'archivio locale e la shell di `add-app-foundation`.

## Goals / Non-Goals

**Goals:** inserimento rapido da telefono; modello pronto per il live (target per sezione).
**Non-Goals:** durata e struttura in battute delle sezioni, riconoscimento automatico delle sezioni da audio.

## Decisions

### D1. Modello
`Song { id, title, artist, bpm, timeSignature, key, toleranceBpm | null, sections: Section[], notes, …metadati }`
`Section { id, name, bpm }`. Se `sections` è vuoto il brano ha un solo tempo (`bpm`). Se ci sono sezioni, `bpm` resta il tempo di riferimento del brano (di solito quello della prima sezione) e le sezioni descrivono le variazioni in ordine di esecuzione.

### D2. Validazione pura
`validateSong()` restituisce errori per campo (titolo 1–120 caratteri, BPM 30–300 con un decimale, metro in un elenco chiuso), testabile senza UI.

### D3. Ricerca
Confronto senza maiuscole e accenti (`normalize('NFD')`), su titolo e artista.

### D4. Tap tempo
Mediana degli ultimi 8 intervalli tra tocchi; servono almeno 4 tocchi; una pausa > 2 s riparte da zero. La mediana è robusta ai tocchi mancati.

## Risks / Trade-offs

- [Brani con molte variazioni o rubato] → le sezioni coprono i cambi netti; i rallentando restano fuori modello.
