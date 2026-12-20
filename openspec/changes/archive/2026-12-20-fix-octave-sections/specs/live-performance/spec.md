## MODIFIED Requirements

### Requirement: Sezioni durante l'esecuzione
Per i brani con sezioni, la sezione corrente SHALL avanzare automaticamente quando per almeno 4 s le stime affidabili sono più vicine al BPM della sezione successiva che a quello della corrente. Il BPM di ciascuna sezione MUST essere considerato anche a metà e al doppio, perché il motore riporta la lettura nell'ottava del target corrente. Un tocco su una sezione MUST impostarla manualmente. Se due sezioni consecutive differiscono di meno di 3 BPM, anche considerando metà e doppio, l'avanzamento automatico tra loro è disattivato.

#### Scenario: Cambio di tempo
- **WHEN** il brano ha sezioni 90 e 120 BPM e si rilevano stime affidabili a 120 per 5 s
- **THEN** la sezione corrente diventa la seconda e il target diventa 120

#### Scenario: Sezione a tempo doppio
- **WHEN** il brano ha sezioni 63 e 150 BPM e, con target 63, si rilevano stime affidabili a 74,5 per 5 s
- **THEN** la sezione corrente diventa la seconda e il target diventa 150

#### Scenario: Sezioni a distanza di ottava
- **WHEN** il brano ha sezioni 63 e 126 BPM
- **THEN** l'avanzamento automatico tra le due è disattivato
