## MODIFIED Requirements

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
