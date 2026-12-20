## Context

Le scalette riferiscono i brani per id; il repertorio può cambiare nel tempo.

## Goals / Non-Goals

**Goals:** composizione rapida da telefono; ordine affidabile.
**Non-Goals:** durate, pause pianificate, medley.

## Decisions

### D1. Voci della scaletta
`Setlist { id, name, date, venue, notes, items: { id, songId }[] }`. Ogni voce ha un id proprio, così lo stesso brano può comparire due volte (es. bis) e il riordino non dipende dal brano.

### D2. Riordino
Pulsanti su/giù su ogni voce (affidabili su touch e accessibili). Il trascinamento può essere aggiunto in seguito.

### D3. Brani eliminati
Una voce che punta a un brano eliminato o assente viene mostrata come "Brano non disponibile" e saltata nel live; può essere rimossa con un tocco.

## Risks / Trade-offs

- [Scalette lunghe su schermi piccoli] → voci compatte con titolo e BPM su una riga.
