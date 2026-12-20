## Context

Il motore del prototipo (autocorrelazione dello spectral flux con prior di tempo) era tarato su click e batteria. Con la chitarra sintetica umanizzata il BPM risultava corretto, ma la salienza (0,25–0,3) faceva classificare la stima come "bassa". Con accordi radi l'autocorrelazione a livello di battito è nulla.

## Goals / Non-Goals

**Goals:** stime utilizzabili con chitarra sola; nessuna regressione su click e batteria; il target non deve "inventare" il tempo.

**Non-Goals:** cambiare la funzione di onset; tarare su registrazioni reali.

## Decisions

### D1. Confidenza = salienza × stabilità²
Soglie di salienza 0,08 → 0,35 (prima 0,15 → 0,5). La stabilità al quadrato penalizza le stime che oscillano (3 su 5 concordi → 0,36), mentre una stima stabile da strumento morbido arriva a livello "media" o "alta".
*Alternativa*: soglie diverse per tipo di strumento. Scartata: richiederebbe una scelta manuale della modalità.

### D2. Piegatura guidata dal target
Con target T si cercano periodicità fino a min(range, T)/4. Per ogni periodicità con tempo p si sceglie k ∈ {1..4} che rende k·p più vicino a T, entro l'intervallo. Il punteggio è moltiplicato per 0,5^(k−1).
*Perché la penalità forte*: con penalità 0,9 una band a 67 BPM con target 90 veniva letta 89,7 (periodicità di 3 battiti × 4). Con 0,5 una pulsazione presente a livello di battito vince sempre.
*Senza target* la piegatura è disattivata: non esiste un riferimento e i multipli produrrebbero tempi non musicali (es. ×4/3).

## Risks / Trade-offs

- [Con target molto diverso dal tempo reale e suonata rada, la piegatura può scegliere il multiplo sbagliato] → la penalità limita il caso; la confidenza resta da validare sul campo.
- [Confidenza più permissiva] → test sul rumore invariati (sempre "bassa"); verifica in sala nella change `calibrate-engine-field`.

## Ipotesi da verificare con prove reali

1. Chitarra acustica strummata a 1–2 m dal telefono: stima entro ±2 BPM con livello almeno "media".
2. Arpeggio fingerstyle: stima entro ±2 BPM nel 75% delle stime dopo 8 s.
