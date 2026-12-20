## 1. Fondazioni del progetto

- [x] 1.1 Creare `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore` con Vite 6, TypeScript strict, Vitest 3
- [x] 1.2 Aggiungere gli script `dev`, `build`, `preview`, `typecheck`, `test`, `icons`
- [x] 1.3 Generare le icone PNG 192/512 (anche maskable) con uno script Node senza dipendenze

## 2. Motore di stima del tempo (puro TS)

- [x] 2.1 FFT reale radix-2 con test su sinusoidi
- [x] 2.2 `OnsetDetector`: frame/hop, Hann, spectral flux logaritmico, centratura e rettifica
- [x] 2.3 `TempoEstimator`: autocorrelazione su finestra scorrevole, prior log-gaussiano (default o target), preferenza per la fondamentale, raffinamento parabolico e sui multipli, limiti di intervallo
- [x] 2.4 Confidenza euristica (salienza × stabilità) e livelli
- [x] 2.5 Rilevazione del silenzio (RMS sotto soglia)
- [x] 2.6 `BpmEngine`: orchestrazione, mediana delle ultime 5 stime, emissione ogni 0,5 s
- [x] 2.7 Generatori di segnali sintetici (click, pattern di batteria, rumore, cambio di tempo)
- [x] 2.8 Test che coprono gli scenari della spec `tempo-detection`

## 3. Feedback e media provvisoria

- [x] 3.1 `classifyTempo` (verde/giallo/rosso/grigio + testo) con test sugli scenari della spec
- [x] 3.2 `SessionStats` (Welford, filtro di confidenza, azzeramento) con test

## 4. Acquisizione audio (browser)

- [x] 4.1 AudioWorklet che inoltra blocchi mono al thread principale
- [x] 4.2 Acquisizione dal microfono con vincoli raw, controllo del contesto sicuro, gestione del permesso negato, arresto completo
- [x] 4.3 Sorgente file di prova (decodifica, riproduzione, analisi con la stessa catena)
- [x] 4.4 Pannello diagnostico con le impostazioni effettive della traccia e il sample rate

## 5. Interfaccia

- [x] 5.1 Schermata principale: BPM grande, confidenza, scarto, colore di stato, testo
- [x] 5.2 Controlli del target (input e ±1), tolleranza, persistenza in `localStorage`
- [x] 5.3 Media provvisoria con conteggio, deviazione standard e "Azzera"
- [x] 5.4 Avvia/Ferma, Wake Lock, messaggi di errore (HTTPS, permessi, API mancanti)

## 6. PWA e consegna

- [x] 6.1 Configurare `vite-plugin-pwa` (manifest, service worker, cache della shell)
- [x] 6.2 Workflow CI `ci.yml` (npm ci, typecheck, test, build)
- [x] 6.3 Workflow `release.yml` su tag `v*` con zip della build allegato
- [x] 6.4 README con istruzioni per provare da telefono (USB, tunnel, staging)
- [ ] 6.5 Creare il repository GitHub privato e fare il push di `main`

## 7. Validazione

- [ ] 7.1 Prova con un metronomo esterno o un file audio (60, 90, 120, 160 BPM) e annotazione degli scarti
- [ ] 7.2 Prova in sala prove con almeno 3 brani a tempo noto; registrare scarti e confidenza
- [ ] 7.3 Ricalibrare le soglie di confidenza e silenzio in base ai risultati
