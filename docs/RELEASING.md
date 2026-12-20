# Come pubblicare una release

Promemoria dei passi per ogni nuova versione di beat4band (PWA + APK Android).

## In breve

```bash
git checkout main && git pull
npm ci && npm run typecheck && npm test && npm run build
npm version 0.3.0 --no-git-tag-version   # aggiorna package.json e package-lock.json
git commit -am "chore: release v0.3.0"
git push origin main                      # aggiorna anche la versione online (GitHub Pages)
git tag v0.3.0 && git push origin v0.3.0  # avvia il workflow Release
```

Poi controlla la release su GitHub (vedi «Dopo il rilascio»).

## 1. Prima del rilascio

- [ ] La CI su `main` è verde (job `check` e `android`).
- [ ] Le change OpenSpec incluse nella versione sono archiviate (`openspec list` non le mostra più) e `docs/roadmap.md` è aggiornato.
- [ ] Ultima prova dal telefono sulla versione online, o meglio in sala: Live con una scaletta, storico, esportazione del backup.
- [ ] Se cambia il formato dei dati (IndexedDB o backup), c'è la migrazione e un test che legge i dati della versione precedente.

## 2. Scegliere il numero di versione

Formato `MAJOR.MINOR.PATCH` (es. `0.3.0`):

- **PATCH** (`0.2.1`): solo correzioni.
- **MINOR** (`0.3.0`): nuove funzioni.
- **MAJOR** (`1.0.0`): cambi incompatibili (ad esempio un backup che le versioni vecchie non leggono più).

Vincoli dell'APK, che ha `versionCode = MAJOR·10000 + MINOR·100 + PATCH`:

- MINOR e PATCH devono restare **sotto 100**.
- Il numero deve sempre **crescere**: Android non installa una versione con `versionCode` più basso sopra quella presente.
- Le pre-release (`v0.3.0-beta.1`) hanno lo stesso `versionCode` della versione finale (`v0.3.0`). La finale si installa comunque sopra la beta, ma due beta della stessa versione non si distinguono: per una nuova beta pubblica da installare sopra la precedente, preferisci alzare PATCH.

## 3. Versione e tag

1. `npm version X.Y.Z --no-git-tag-version`: la versione di `package.json` è quella mostrata in *Impostazioni → Informazioni → Versione*.
2. Commit e push su `main`.
3. Tag **uguale** alla versione con la «v» davanti: `git tag vX.Y.Z && git push origin vX.Y.Z`.

Il workflow **Release** si ferma subito se tag e `package.json` non coincidono. Un tag con trattino (es. `v0.3.0-beta.1`) viene pubblicato come **pre-release**; in quel caso `package.json` deve contenere `0.3.0-beta.1`.

## 4. Cosa fa il workflow Release

Al push del tag (`.github/workflows/release.yml`):

1. typecheck, test e build della PWA;
2. `beat4band-pwa-vX.Y.Z.zip` (il contenuto di `dist/`);
3. APK:
   - **firmato per il rilascio** (`beat4band-vX.Y.Z.apk`) se i segreti della chiave sono configurati;
   - altrimenti **firmato in debug** (`beat4band-vX.Y.Z-debug.apk`);
4. GitHub Release con i due file e le note generate dai commit.

Durata: circa 3–5 minuti. La versione online (GitHub Pages) non dipende dal tag: si aggiorna a ogni push su `main`.

## 5. Dopo il rilascio

- [ ] La release su GitHub contiene lo zip e l'APK.
- [ ] Scarica l'APK sul telefono, installalo e verifica:
  - al primo «Avvia» Android chiede il microfono;
  - lo schermo resta acceso durante l'ascolto;
  - l'app funziona in modalità aereo.
- [ ] *Impostazioni → Informazioni → Versione* mostra la nuova versione, sia nell'APK sia nella PWA (la PWA propone «Aggiorna» al primo avvio dopo il deploy).
- [ ] Se servono, aggiungi a mano alla release note le istruzioni per gli utenti (es. «esporta un backup prima di aggiornare»).

## Firma dell'APK

**Senza chiave di rilascio** (situazione attuale), ogni build della CI usa una chiave di debug diversa. Android quindi rifiuta l'aggiornamento sopra la versione installata. Per aggiornare:

1. nell'app: *Impostazioni → Dati → Esporta backup*;
2. disinstalla l'app e installa il nuovo APK;
3. *Importa backup*.

**Con la chiave di rilascio** gli aggiornamenti si installano normalmente. La chiave si crea una sola volta: vedi la sezione «App Android» del README per `keytool` e i quattro segreti:

- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

Il file `.keystore` e le password **non vanno mai nel repository**: conservali in un posto sicuro, con una copia di riserva. Se si perdono, gli utenti dovranno disinstallare e reinstallare l'app.

Il primo rilascio firmato non si installa sopra una versione `-debug`: anche in quel caso serve il passaggio backup → disinstalla → reinstalla → importa.

## Se qualcosa va storto

- **Il workflow fallisce**: correggi su `main`, poi elimina e ricrea il tag.
  ```bash
  git push --delete origin vX.Y.Z && git tag -d vX.Y.Z
  git tag vX.Y.Z && git push origin vX.Y.Z
  ```
- **Release pubblicata con un errore**: non riutilizzare lo stesso numero se qualcuno ha già installato l'APK. Pubblica `vX.Y.(Z+1)` con la correzione. Puoi segnare la release sbagliata come pre-release o eliminarla dalla pagina *Releases*.
