## 1. Fondazioni del progetto

- [ ] 1.1 Creare `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore` con Vite 6, TypeScript strict, Vitest 3
- [ ] 1.2 Aggiungere gli script `dev`, `build`, `preview`, `typecheck`, `test`, `icons`
- [ ] 1.3 Generare le icone PNG 192/512 (anche maskable) con uno script Node senza dipendenze

## 2. Motore di stima del tempo (puro TS)

- [ ] 2.1 FFT reale radix-2 con test su sinusoidi
- [ ] 2.2 `OnsetDetector`: frame/hop, Hann, spectral flux logaritmico, centratura e rettifica
- [ ] 2.3 `TempoEstimator`: autocorrelazione su finestra scorrevole, armoniche, prior log-gaussiano (default o target), interpolazione parabolica, limiti di intervallo
- [ ] 2.4 Confidenza euristica (salienza × stabilità) e livelli
- [ ] 2.5 Rilevazione del silenzio (RMS sotto soglia)
- [ ] 2.6 `BpmEngine`: orchestrazione, mediana delle ultime 5 stime, emissione ogni 0,5 s
- [ ] 2.7 Generatori di segnali sintetici (click, pattern di batteria, rumore, cambio di tempo)
- [ ] 2.8 Test che coprono gli scenari della spec `tempo-detection`

## 3. Feedback e media provvisoria

- [ ] 3.1 `classifyTempo` (verde/giallo/rosso/grigio + testo) con test sugli scenari della spec
- [ ] 3.2 `SessionStats` (Welford, filtro di confidenza, azzeramento) con test

## 4. Acquisizione audio (browser)

- [ ] 4.1 AudioWorklet che inoltra blocchi mono al thread principale
- [ ] 4.2 Acquisizione dal microfono con vincoli raw, controllo del contesto sicuro, gestione del permesso negato, arresto completo
- [ ] 4.3 Sorgente file di prova (decodifica, riproduzione, analisi con la stessa catena)
- [ ] 4.4 Pannello diagnostico con le impostazioni effettive della traccia e il sample rate

## 5. Interfaccia

- [ ] 5.1 Schermata principale: BPM grande, confidenza, scarto, colore di stato, testo
- [ ] 5.2 Controlli del target (input e ±1), tolleranza, persistenza in `localStorage`
- [ ] 5.3 Media provvisoria con conteggio, deviazione standard e "Azzera"
- [ ] 5.4 Avvia/Ferma, Wake Lock, messaggi di errore (HTTPS, permessi, API mancanti)

## 6. PWA e consegna

- [ ] 6.1 Configurare `vite-plugin-pwa` (manifest, service worker, cache della shell)
- [ ] 6.2 Workflow CI `ci.yml` (npm ci, typecheck, test, build)
- [ ] 6.3 Workflow `release.yml` su tag `v*` con zip della build allegato
- [ ] 6.4 README con istruzioni per provare da telefono (USB, tunnel, staging)
- [ ] 6.5 Creare il repository GitHub privato e fare il push di `main`

## 7. Validazione

- [ ] 7.1 Prova con un metronomo esterno o un file audio (60, 90, 120, 160 BPM) e annotazione degli scarti
- [ ] 7.2 Prova in sala prove con almeno 3 brani a tempo noto; registrare scarti e confidenza
- [ ] 7.3 Ricalibrare le soglie di confidenza e silenzio in base ai risultati
