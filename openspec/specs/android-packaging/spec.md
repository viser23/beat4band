# android-packaging Specification

## Purpose
TBD - created by archiving change add-android-app. Update Purpose after archive.
## Requirements
### Requirement: APK installabile
Il progetto SHALL produrre un APK Android (minSdk 24) che incorpora la build della PWA, funziona senza connessione e chiede il permesso del microfono al primo avvio dell'ascolto.

#### Scenario: Primo avvio
- **WHEN** l'utente installa l'APK, apre l'app e preme "Avvia"
- **THEN** Android chiede il permesso del microfono e, se concesso, l'ascolto parte

#### Scenario: Offline
- **WHEN** il telefono è in modalità aereo
- **THEN** l'app si apre e tutte le funzioni locali sono disponibili

### Requirement: Build e distribuzione automatiche
Al push di un tag `v*`, la CI SHALL generare l'APK e allegarlo alla GitHub Release insieme allo zip della PWA. L'APK MUST essere firmato per il rilascio se la chiave è configurata nei segreti, altrimenti firmato in debug con il suffisso `-debug` nel nome del file.

#### Scenario: Tag senza chiave configurata
- **WHEN** viene pubblicato il tag `v0.3.0` senza segreti di firma
- **THEN** la release contiene `beat4band-v0.3.0-debug.apk`

### Requirement: Versionamento
L'APK MUST avere `versionName` uguale al tag senza "v" e `versionCode` = major·10000 + minor·100 + patch, così ogni versione si installa come aggiornamento della precedente.

#### Scenario: Versione
- **WHEN** il tag è `v1.2.3`
- **THEN** l'APK ha versionName "1.2.3" e versionCode 10203

### Requirement: Schermo acceso nell'app
Durante l'ascolto l'app Android MUST mantenere lo schermo acceso.

#### Scenario: Ascolto lungo
- **WHEN** l'ascolto resta attivo per 10 minuti senza tocchi
- **THEN** lo schermo non si spegne

