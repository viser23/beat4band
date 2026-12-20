## Context

Analisi su 26 schermate (Live a riposo, in ascolto, scaletta, dopo lo stop; elenchi pieni e vuoti; editor; storico; statistiche; impostazioni) a 390×844 con 8 brani, 2 scalette, 5 sessioni e 27 esecuzioni sintetiche. Uso principale: telefono appoggiato su un leggio o su un amplificatore, a 1–2 m, in sala prove poco illuminata, mani spesso occupate dallo strumento.

## Goals / Non-Goals

**Goals:** leggibilità a distanza; un significato per colore; controlli da palco sempre nello stesso punto; meno testo e meno bordi; nessuna informazione tagliata; ogni schermata vuota spiega cosa fare.
**Non-Goals:** tema chiaro; animazioni decorative; cambi alla logica di rilevazione.

## Decisions

### D1. Colori
- Stato del tempo (riservati): verde `#22c55e` in tempo, ambra `#f5b83d` vicino, rosso `#f2545b` fuori, grigio `#6b7280` non affidabile.
- Azione: accento viola chiaro `#a594ff` con testo scuro (contrasto 8:1). Usato per «Avvia», «Nuovo», «Salva», elementi selezionati.
- «Ferma» è un pulsante neutro chiaro: interrompere non è un errore, e un pulsante rosso sul palco si confonde con «fuori tempo».
- Distruttivo: testo rosso nei menu e nei fogli di conferma, mai pulsanti pieni nella pagina.
- Superfici: `#0b0c10` sfondo, `#14161d` / `#1b1e27` / `#252935` livelli; bordi solo dove servono a separare campi.

### D2. Tipografia
Inter Variable per il testo (cifre tabellari), Space Grotesk Variable per titoli e numeri grandi. Solo sottoinsieme latino, caricati con la FontFace API e messi in cache dal service worker. Scala: 12 / 14 / 16 / 18 / 22 / 28 px; BPM `clamp(5rem, 24vh, 44vw)`.

### D3. Schermata Live
Dall'alto:
1. **Barra di stato**: tipo di sessione e durata, stato dell'ascolto.
2. **Contesto**: in scaletta «3 di 7», titolo del brano (fino a 2 righe), sezioni come chip, «Poi: …».
3. **Lettura**: BPM, verdetto, scarto, target e tolleranza, confidenza in 3 tacche (bassa/media/alta).
4. **Regolazione del target** compatta (−1, valore, +1).
5. **Barra di controllo fissa** sopra la navigazione: ⏮ · Avvia/Ferma · ⏭ (in modalità libera solo Avvia/Ferma).
A riposo, al posto della lettura c'è la **preparazione**: modalità, brano o scaletta, tipo di sessione. Analisi da file, media provvisoria e diagnostica stanno in un pannello «Strumenti» richiudibile.

### D4. Elenchi e riordino
Righe a tutta larghezza con elemento iniziale informativo (BPM per i brani, data per le scalette, tipo per le sessioni). Riordino con maniglia di trascinamento (Pointer Events; si attiva solo dalla maniglia, per non interferire con lo scorrimento). Le frecce su/giù restano nel menu ⋯ della riga, raggiungibili da tastiera e lettori di schermo.

### D5. Editor e azioni
Barra «Salva» fissa in basso nei moduli lunghi. Duplica ed Elimina nel menu ⋯ dell'intestazione; l'eliminazione resta annullabile («Annulla» per 5 s).

### D6. Metriche con sezioni
Deviazione standard e deriva calcolate sullo scarto (BPM − target del campione). Senza sezioni il risultato coincide con la definizione precedente; con le sezioni misurano l'errore della band, non il cambio di tempo previsto.

## Risks / Trade-offs

- [Peso dei font] → solo latino (~110 kB), caricati dopo il primo disegno; se mancano si usa il font di sistema.
- [Trascinamento su touch che interferisce con lo scorrimento] → solo dalla maniglia, con `touch-action: none` limitato alla maniglia.
- [Cambiare la definizione delle metriche] → i record salvati vengono ricalcolati alla lettura dai campioni, quindi lo storico resta coerente.
