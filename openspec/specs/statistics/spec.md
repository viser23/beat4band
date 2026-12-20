# statistics Specification

## Purpose
TBD - created by archiving change add-history-statistics. Update Purpose after archive.
## Requirements
### Requirement: Metriche di esecuzione
Per ogni esecuzione l'app MUST calcolare, sui soli campioni con confidenza almeno media: BPM medio, scarto medio con segno e scarto medio assoluto rispetto al target di ciascun campione, deviazione standard dello scarto, percentuale di campioni in tolleranza e durata. Per esecuzioni con almeno 60 s di campioni validi SHALL calcolare anche la deriva (scarto medio degli ultimi 30 s meno scarto medio dei primi 30 s). Senza sezioni deviazione e deriva coincidono con quelle del BPM; con le sezioni misurano l'errore della band e non il cambio di tempo previsto.

#### Scenario: Calcolo
- **WHEN** un'esecuzione ha target 100, tolleranza 2 e campioni validi 99, 101, 103, 105
- **THEN** BPM medio 102, scarto medio +2, scarto medio assoluto 2,5, in tolleranza 50%

#### Scenario: Campioni non validi
- **WHEN** un'esecuzione contiene anche campioni a confidenza bassa
- **THEN** quei campioni non entrano in nessuna metrica, ma contano nella percentuale di campioni validi

#### Scenario: Deriva
- **WHEN** un'esecuzione di 3 minuti con target 120 ha media 118 nei primi 30 s e 124 negli ultimi 30 s
- **THEN** la deriva è +6 BPM

#### Scenario: Sezioni suonate a tempo
- **WHEN** un brano con sezioni 110 e 124 viene suonato esattamente a 110 e poi a 124 per 3 minuti
- **THEN** la deriva e la deviazione standard sono 0

### Requirement: Statistiche per brano
Per ogni brano l'app SHALL mostrare il numero di esecuzioni, lo scarto medio e la % in tolleranza sulle ultime 10, un grafico dell'andamento dello scarto medio per esecuzione e la tendenza: "tende ad accelerare" se lo scarto medio supera +T/2, "tende a rallentare" se è inferiore a −T/2, "stabile" altrimenti (T = tolleranza effettiva). Con meno di 3 esecuzioni MUST mostrare "dati insufficienti".

#### Scenario: Tendenza ad accelerare
- **WHEN** le ultime 4 esecuzioni di un brano con tolleranza 2 hanno scarti medi +1,5, +2, +1, +2,5
- **THEN** la tendenza è "tende ad accelerare" (scarto medio +1,75 > +1)

### Requirement: Panoramica della band
La schermata Statistiche SHALL mostrare: sessioni e tempo suonato negli ultimi 30 giorni, scarto medio complessivo con segno, e i 5 brani con lo scarto medio assoluto più alto tra quelli con almeno 2 esecuzioni.

#### Scenario: Classifica
- **WHEN** 7 brani hanno almeno 2 esecuzioni
- **THEN** la panoramica elenca i 5 con lo scarto medio assoluto più alto, in ordine decrescente

### Requirement: Grafici accessibili
Ogni grafico MUST avere un'alternativa testuale che riassume i valori principali (minimo, massimo, media, target).

#### Scenario: Lettore di schermo
- **WHEN** un lettore di schermo raggiunge il grafico di un'esecuzione
- **THEN** legge un riassunto del tipo "BPM da 117 a 124, media 120,4, target 120"

