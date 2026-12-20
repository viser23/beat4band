## Why

I test sulle registrazioni delle prove (Welcome to the Jungle, Don't Cry, Knockin' on Heaven's Door, Live and Let Die, Paradise City, giugno 2026) hanno mostrato due difetti che si manifestano solo con i brani a sezioni o con target fuori da 60–200 BPM:

- **Le sezioni a tempo doppio o dimezzato non scattano mai.** Il motore riporta la lettura nell'ottava del target corrente: in Live and Let Die (sezioni 63 → 150) la parte veloce viene letta 74–75, più vicina a 63 che a 150, e il target resta 63 per tutto il brano. Lo stesso per Paradise City (100 → 220).
- **I target fuori da 60–200 BPM non si possono leggere.** I brani accettano BPM 30–300, il motore stima solo in 60–200: con target 220 la lettura resta a 107 o si blocca sul bordo a 200,0 (valore fittizio), e la performance si spezza in frammenti. Lo stesso vale per una ballata sotto i 60.

Sui brani a tempo unico con target corretto il motore è già preciso (Don't Cry 99%, Knockin' 94–96%, Welcome 93–100% delle stime entro ±3% del tempo reale misurato con un metodo indipendente).

## What Changes

- Avanzamento automatico delle sezioni che considera anche la sezione successiva a metà o al doppio del suo BPM.
- Con un target impostato, l'intervallo della lettura guidata si allarga fino a includere il target (±30%, entro 30–300 BPM). Senza target resta 60–200.
- Il picco dell'autocorrelazione sul bordo dell'intervallo è scartato se l'autocorrelazione continua a crescere oltre il bordo (niente più stime fisse a 200,0).

**Fuori perimetro**: confidenza nelle intro senza batteria, scelta dell'ottava in modalità libera (target predefinito 120), calibrazione delle soglie (change `calibrate-engine-field`).

## Capabilities

### New Capabilities
<!-- Nessuna -->

### Modified Capabilities
- `tempo-detection`: intervallo esteso al target.
- `live-performance`: avanzamento delle sezioni con equivalenza di ottava.

## Impact

- `src/engine/tempo.ts`, `src/live/controller.ts`
- `tests/tempo-detection.test.ts`, `tests/live-controller.test.ts`
