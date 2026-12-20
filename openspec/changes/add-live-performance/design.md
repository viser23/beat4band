## Context

Il motore produce una stima ogni 0,5 s con BPM, confidenza e stato. Repertorio e scalette forniscono i target. Il live deve funzionare senza interazione mentre si suona: l'utente al massimo tocca "Successivo".

## Goals / Non-Goals

**Goals:** logica live deterministica e testabile senza browser; nessuna perdita di dati se l'app si chiude; decisioni automatiche prudenti (suggerire, non imporre).
**Non-Goals:** riconoscimento del brano dal contenuto armonico o melodico; beat tracking.

## Decisions

### D1. `LiveController` come macchina a stati pura
Input: stime del motore (con tempo), comandi utente (successivo, precedente, scegli brano o sezione, termina). Output: stato osservabile (brano e sezione correnti, target, fase, suggerimento) ed eventi (`performance-started`, `performance-ended`, `sample`). Nessuna dipendenza da DOM o IndexedDB: si testa con sequenze di stime sintetiche.

### D2. Fasi di un brano
`waiting` → `playing` → (pausa) → `waiting` sul brano successivo.
- **Inizio**: prima stima con livello almeno "media" mentre si è in `waiting`. L'inizio dell'esecuzione viene retrodatato all'ultima stima non silenziosa precedente, per includere l'attacco.
- **Fine**: per `gapSeconds` (predefinito 6 s, configurabile 3–20) nessuna stima affidabile (segnale debole o livello "bassa"). La fine dell'esecuzione è l'ultima stima affidabile.
- **Falsi inizi**: esecuzioni con meno di 15 s di stime affidabili vengono scartate e lo stato torna a `waiting` sullo stesso brano.
*Perché non solo il silenzio*: tra un brano e l'altro si parla o si accorda; la mancanza di pulsazione stabile è un indicatore migliore del solo livello.

### D3. Suggerimento del brano
Nei primi 20 s di un'esecuzione in modalità scaletta: se la mediana delle stime affidabili si discosta di oltre l'8% dal target del brano atteso ed è entro il 3% dal BPM di un altro brano della scaletta non ancora suonato, viene proposto quel brano (il più vicino). Il cambio avviene solo con conferma; l'esecuzione in corso viene riassegnata al brano scelto.

### D4. Sezioni
Con sezioni, il target è il BPM della sezione corrente. Avanzamento automatico alla sezione successiva quando per almeno 4 s consecutivi le stime affidabili sono più vicine al BPM della sezione successiva che a quello della corrente (con margine di 1 BPM). Un tocco su una sezione la imposta manualmente. Ogni nuova esecuzione riparte dalla prima sezione.

### D5. Registrazione
Un campione al secondo (l'ultima stima del secondo): `{ t, bpm, level, target, section }`. `Performance` in IndexedDB con `status: 'recording' | 'complete'`, aggiornata ogni 10 s e alla fine. All'avvio, le esecuzioni rimaste in `recording` vengono chiuse all'ultimo campione (recupero dopo una chiusura imprevista).
Le statistiche dell'esecuzione sono calcolate da funzioni pure (definite nella change storico) e salvate nel record alla chiusura.

### D6. Sessione
`Session { id, kind: 'rehearsal' | 'gig' | 'practice', title, setlistId, startedAt, endedAt, notes }`. Viene creata al primo avvio dell'ascolto in una modalità e chiusa con "Termina sessione". Fermare e riavviare l'ascolto (es. pausa) non chiude la sessione.

## Risks / Trade-offs

- [Pause lunghe dentro un brano (break, stop) interpretate come fine] → `gapSeconds` configurabile; "Precedente" riprende il brano; l'esecuzione spezzata resta nello storico.
- [Suggerimenti errati con brani di tempo simile] → soglie strette (8% / 3%), mai cambio automatico.
- [Rilevamento delle sezioni sbagliato se i tempi differiscono poco] → con differenze < 3 BPM l'avanzamento automatico è disattivato e la sezione si cambia a mano.

## Open Questions

- Serve un "count-in" (metronomo visivo prima dell'attacco)? Escluso per ora.
