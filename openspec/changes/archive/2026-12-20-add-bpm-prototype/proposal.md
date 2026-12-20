## Why

La band vuole sapere, mentre suona, se il tempo reale corrisponde al BPM previsto per il brano. Prima di costruire repertorio, storico e sincronizzazione bisogna verificare che una PWA su telefono Android riesca a stimare il BPM dal microfono in modo abbastanza stabile in sala prove. Questo prototipo serve a validare il motore audio.

## What Changes

- Nuovo progetto Vite + TypeScript come PWA installabile, con CI GitHub Actions (typecheck, test, build) e rilascio dei build su tag.
- Acquisizione audio locale dal microfono tramite Web Audio API e AudioWorklet, con l'elaborazione del segnale (AGC, soppressione rumore, cancellazione eco) disattivata. Come sorgente di prova è possibile usare anche un file audio.
- Motore di stima del tempo in TypeScript puro, che rileva il BPM, lo aggiorna in continuo e associa a ogni stima una confidenza preliminare.
- Interfaccia a schermo intero: BPM rilevato, confidenza, BPM target modificabile, scarto, feedback a colori e media provvisoria della ripresa corrente con azzeramento.
- Test automatici del motore con segnali sintetici (click di metronomo, pattern di batteria, rumore).

**Fuori perimetro** (change successive): gestione dei brani e delle variazioni di BPM, rilevamento automatico del brano successivo, storico, statistiche, esportazione CSV/JSON, sincronizzazione, server centrale, APK Android. La confidenza di questo prototipo è euristica e non va presentata come misura statistica certificata.

## Capabilities

### New Capabilities
- `audio-capture`: acquisizione del microfono (permessi, vincoli sul segnale, contesto sicuro), sorgente file di prova, elaborazione solo locale.
- `tempo-detection`: stima del BPM da segnale audio: intervallo, precisione, frequenza di aggiornamento, confidenza preliminare e gestione degli errori di ottava.
- `tempo-feedback`: BPM target, scarto, feedback a colori con tolleranze, media provvisoria della ripresa.
- `pwa-delivery`: installabilità come PWA, funzionamento offline della shell, pipeline CI e artefatti di rilascio.

### Modified Capabilities
<!-- Nessuna: il progetto parte da zero. -->

## Impact

- Nuovo codice: `src/engine/` (DSP e stima del tempo, puro TS), `src/audio/` (acquisizione browser), `src/ui/` (interfaccia), `tests/`.
- Dipendenze di sviluppo: `vite`, `typescript`, `vitest`, `vite-plugin-pwa`.
- Infrastruttura: repository GitHub privato, workflow `ci.yml` e `release.yml`.
- Per provare l'app su telefono serve HTTPS (staging privato o tunnel) oppure il port forwarding USB di Chrome verso `localhost`.
