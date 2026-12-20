## Context

Il progetto parte da zero. Il primo obiettivo è capire se un telefono Android, appoggiato in sala prove, riesce a stimare in tempo reale il BPM della band con una precisione utile (circa ±1–2 BPM) e una latenza accettabile (qualche secondo). Il prototipo deve quindi rendere misurabile la qualità del motore. Serve anche una base di codice da riusare, senza riscriverla, nella PWA completa.

Vincoli: browser mobile (Chrome Android), microfono del telefono, segnale con forte pressione sonora e riverbero, contesto sicuro obbligatorio per `getUserMedia`, nessun backend.

## Goals / Non-Goals

**Goals:**
- Un motore di stima del tempo in TypeScript puro, deterministico e testabile in Node con segnali sintetici.
- Una catena di acquisizione a bassa latenza (AudioWorklet) separata dal motore.
- Un'interfaccia minima e leggibile sul palco per confrontare il BPM rilevato con il target.
- Una pipeline CI/release e una PWA installabile per provare l'app da telefono.

**Non-Goals:**
- Beat tracking (posizione dei singoli battiti), metronomo integrato, click in cuffia.
- Repertorio, storico, statistiche persistenti, esportazioni, sincronizzazione, server.
- APK nativo: verrà valutato in seguito, con Capacitor.
- Confidenza calibrata statisticamente.

## Decisions

### D1. Motore puro TS, eseguito nel thread principale
L'AudioWorklet si limita a raccogliere blocchi mono di 128 campioni e a inviarli al thread principale in pacchetti da 2048 campioni. Il motore (`src/engine/`) elabora i campioni nel thread principale.
- *Perché*: il motore resta testabile in Node senza mock della Web Audio API e il carico è basso (una FFT da 1024 punti ogni ~5 ms di audio).
- *Alternative*: (a) DSP dentro il worklet: latenza minima, ma test e bundling più complessi; (b) Web Worker dedicato: utile se il carico crescerà, e il motore puro lo consente senza modifiche.

### D2. Funzione di novità: spectral flux logaritmico
Frame di 1024 campioni, hop di 256 (circa 187 Hz di frequenza dell'inviluppo a 48 kHz), finestra di Hann, magnitudine compressa `log(1 + 100·|X|)`, differenza positiva tra frame consecutivi sommata sulle bande fino a ~8 kHz. L'inviluppo viene poi centrato sottraendo una media mobile (~0,25 s) e rettificato.
- *Perché*: lo spectral flux log è robusto per musica percussiva e mista e poco sensibile al volume assoluto.
- *Alternative*: energia RMS (meno robusta con i bassi tenuti), metodi complessi (fase), reti neurali (pesanti, fuori perimetro).

### D3. Stima del periodo: autocorrelazione con prior di tempo
Ogni 0,5 s si calcola l'autocorrelazione normalizzata delle ultime 8 s di inviluppo per i ritardi corrispondenti all'intervallo BPM configurato (60–200 di default). Il punteggio di ogni ritardo è l'autocorrelazione pesata da un prior log-gaussiano sul tempo: centrato su 120 BPM (σ = 0,6 ottave) senza target, oppure sul target (σ = 0,35 ottave) quando è impostato. Senza target, se il periodo dimezzato ha un'autocorrelazione ≥ 80% di quella scelta, si preferisce il tempo più veloce, cioè la fondamentale. Il periodo viene raffinato con interpolazione parabolica e con i picchi ai multipli 2–4 del periodo: l'errore misurato sui segnali sintetici è < 0,1 BPM.
- *Nota di implementazione*: un primo tentativo con il rinforzo armonico `ac(L) + 0,5·ac(2L)` favoriva il doppio tempo (60 BPM letto come 120) ed è stato scartato.
- *Perché*: semplice, deterministico e noto in letteratura (Ellis 2007, Percival & Tzanetakis 2014). Il prior sul target risolve gran parte degli errori di ottava, che sono il caso tipico.
- *Alternative*: banco di filtri a pettine (Scheirer), tempogramma di Fourier. Si potranno confrontare in seguito usando la stessa suite di test.

### D4. Lisciatura e risposta ai cambi
La stima mostrata è la mediana delle ultime 5 stime grezze (2,5 s), così gli errori isolati vengono assorbiti. La finestra di 8 s limita il tempo di adattamento a un cambio di tempo: circa 8–10 s.

### D5. Confidenza euristica
`confidenza = salienza × stabilità`, dove:
- *salienza*: picco dell'autocorrelazione normalizzata (rapporto con `ac(0)`) mappato linearmente in [0, 1] tra due soglie empiriche;
- *stabilità*: quota delle ultime 5 stime grezze entro ±2% della mediana.
Livelli: bassa < 0,35 ≤ media < 0,6 ≤ alta. Le soglie sono provvisorie e andranno calibrate con le registrazioni di sala prove.

### D6. Silenzio
RMS su 1 s sotto −60 dBFS (configurabile) ⇒ stato "segnale debole", nessuna stima. La soglia è bassa perché il guadagno automatico è disattivato.

### D7. Feedback e media
Funzioni pure in `src/engine/feedback.ts` e `src/engine/session-stats.ts`. La media provvisoria usa l'algoritmo di Welford sulle stime lisciate con confidenza almeno media. Target e tolleranza vengono salvati in `localStorage`.

### D8. Strumenti
Vite 6 (compatibile con Node 20.11), TypeScript strict, Vitest 3, `vite-plugin-pwa` (Workbox `generateSW`). Le icone PNG sono generate da uno script Node senza dipendenze (zlib integrato), per non aggiungere librerie grafiche.

### D9. Provare da telefono
- **USB (senza account)**: `npm run dev`, poi in Chrome desktop `chrome://inspect` → *Port forwarding* `5173 → localhost:5173`; sul telefono si apre `http://localhost:5173`, che è un contesto sicuro.
- **Tunnel HTTPS temporaneo**: `npm run build && npm run preview`, poi `cloudflared tunnel --url http://localhost:4173` per ottenere un URL HTTPS pubblico temporaneo, senza account.
- **Staging privato**: hosting statico con HTTPS (Netlify, Cloudflare Pages o Vercel collegati al repo privato). GitHub Pages su repo privato richiede un piano GitHub a pagamento.
- **Release**: lo zip della build allegato alla GitHub Release può essere servito da qualunque hosting statico HTTPS.

## Risks / Trade-offs

- [Riverbero e saturazione del microfono in sala prove riducono la salienza] → AGC disattivato, flux logaritmico, prove reali per calibrare soglie e guadagni.
- [Errori di ottava (metà o doppio tempo), soprattutto senza target] → prior sul target. Misura sui segnali sintetici: senza target, un pattern rock con charleston in ottavi viene letto al doppio o alla metà fuori da ~90–150 BPM; con il target entro ±1 BPM su tutto l'intervallo 60–200, anche con rumore a 0 dB di SNR.
- [Brani con tempo variabile o rubato] → la finestra di 8 s rende la stima una media locale; questo limite viene dichiarato nell'interfaccia.
- [Il thread principale viene sospeso a schermo spento] → Wake Lock attivo durante l'ascolto.
- [Chrome Android può applicare comunque un'elaborazione al microfono, a seconda del dispositivo] → verifica dei vincoli effettivi con `track.getSettings()`, mostrati in un pannello diagnostico.
- [Le soglie di confidenza sono tarate solo su segnali sintetici] → vanno ricalibrate su registrazioni reali (task di prova in sala).

## Ipotesi da verificare con prove reali

1. Con il telefono a 2–4 m dalla batteria, l'errore resta ≤ 2 BPM su brani rock e pop a tempo fisso.
2. La prima stima affidabile arriva entro 6–8 s dall'attacco del brano.
3. Con il target impostato, gli errori di ottava sono < 5% delle stime.
4. La confidenza "alta" corrisponde nella pratica a stime entro ±2 BPM.

## Migration Plan

Non applicabile (primo rilascio). Rollback: le release sono versionate con tag, e basta ripubblicare lo zip precedente.

## Open Questions

- Tolleranza di default: 2 BPM fissi o una percentuale (es. 2%)? Per ora 2 BPM, configurabile.
- Hosting di staging da preferire (Netlify, Cloudflare Pages o Vercel), da decidere quando servirà un URL stabile.
