# audio-capture Specification

## Purpose
Acquisizione dell'audio dal microfono o da un file di prova, elaborato solo sul dispositivo.
## Requirements
### Requirement: Acquisizione dal microfono su richiesta
L'app SHALL richiedere l'accesso al microfono solo dopo un'azione esplicita dell'utente (pulsante "Avvia") e SHALL chiedere un segnale senza elaborazione, con `echoCancellation`, `noiseSuppression` e `autoGainControl` disattivati.

#### Scenario: Avvio con permesso concesso
- **WHEN** l'utente preme "Avvia" e concede il permesso al microfono
- **THEN** l'app avvia l'analisi e mostra lo stato "In ascolto" entro 2 secondi

#### Scenario: Permesso negato
- **WHEN** l'utente nega il permesso al microfono
- **THEN** l'app non avvia l'analisi e mostra un messaggio che spiega come riabilitare il permesso nelle impostazioni del browser

#### Scenario: Arresto
- **WHEN** l'utente preme "Ferma"
- **THEN** l'app interrompe tutte le tracce del microfono e chiude il contesto audio, e l'indicatore di registrazione del browser scompare

### Requirement: Contesto sicuro
L'app MUST verificare di essere in un contesto sicuro (HTTPS o `localhost`) e che le API `getUserMedia` e `AudioWorklet` siano disponibili prima di tentare l'acquisizione.

#### Scenario: Pagina servita in HTTP non sicuro
- **WHEN** l'app è aperta da un indirizzo `http://` diverso da `localhost`
- **THEN** il pulsante "Avvia" è disabilitato e un messaggio indica che serve HTTPS

### Requirement: Elaborazione solo locale
L'audio acquisito MUST essere elaborato esclusivamente sul dispositivo. L'app SHALL NOT trasmettere né salvare in modo persistente campioni audio.

#### Scenario: Nessun traffico audio
- **WHEN** l'analisi è attiva per 60 secondi
- **THEN** l'app non effettua richieste di rete contenenti dati audio

### Requirement: Sorgente file di prova
L'app SHALL permettere di selezionare un file audio locale come sorgente alternativa al microfono, che viene riprodotto e analizzato dalla stessa catena del microfono, per eseguire prove controllate con tracce o metronomi registrati.

#### Scenario: Analisi di un file
- **WHEN** l'utente seleziona un file audio decodificabile dal browser
- **THEN** il file viene riprodotto e l'interfaccia mostra le stime BPM come per il microfono

#### Scenario: File non decodificabile
- **WHEN** l'utente seleziona un file che il browser non riesce a decodificare
- **THEN** l'app mostra un errore e resta ferma

