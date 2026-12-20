## Why

Con la v0.2.0 l'app fa tutto quello che serve, ma l'interfaccia è nata funzione per funzione. Un'analisi schermata per schermata (26 catture a 390×844 con dati realistici) ha trovato problemi d'uso reali, non solo estetici:

- **Live**: il brano corrente esce dallo schermo mentre si suona; il pulsante principale cambia posizione tra le modalità; il campo del target mostra «12C» (cifre tagliate); il riquadro del BPM a riposo mostra una barra grigia che sembra un errore; strumenti tecnici (file, media, diagnostica) competono con i controlli da palco.
- **Colori**: il verde serve sia per «in tempo» sia per i pulsanti principali («Avvia», «Nuovo brano»), e il rosso sia per «fuori tempo» sia per «Ferma»; sul palco il colore deve significare una sola cosa.
- **Scalette**: i titoli sono troncati a 10 caratteri perché ogni riga ha tre pulsanti; riordinare 15 brani con ↑/↓ è lento.
- **Editor del brano**: le righe delle sezioni vanno a capo in modo irregolare; «Salva» è in fondo a un modulo lungo.
- **Storico**: righe di esecuzione troncate («scart…»); il modulo di modifica della sessione è sempre aperto; i pulsanti di eliminazione sono grandi e rossi come azioni principali.
- **Statistiche**: per i brani con sezioni la deviazione standard e la deriva misurano il cambio di sezione, non l'errore della band (es. deriva +14,4 su un brano suonato a tempo).
- **Stati vuoti** senza invito all'azione, nessuna guida al primo avvio.

## What Changes

- Sistema visivo unico: palette con colori di stato riservati al tempo, colore d'accento per le azioni, tipografia (Inter per il testo, Space Grotesk per numeri e titoli, inclusi nell'app per l'uso offline), icone coerenti, superfici al posto dei bordi ovunque.
- Live ridisegnato come «schermata da palco»: contesto del brano sempre visibile, BPM al centro, barra di controllo fissa in basso (precedente / avvia-ferma / successivo), preparazione (modalità, scaletta, tipo di sessione) separata dall'ascolto, strumenti tecnici raccolti in un pannello.
- Guida al primo avvio e stati vuoti con azione.
- Riordino per trascinamento in scalette e sezioni (le frecce restano disponibili per accessibilità); righe a tutta larghezza.
- Editor con barra di salvataggio fissa; azioni secondarie e distruttive nel menu ⋯.
- Storico e statistiche più leggibili: metriche in colonne, raggruppamento per mese, tendenza con icone.
- Metriche corrette per le sezioni: deviazione standard e deriva calcolate sullo scarto dal target.

## Capabilities

### New Capabilities
- `ui-design`: regole visive e di interazione verificabili (colori, tipografia, tocco, stati vuoti, azioni distruttive, schermata da palco).

### Modified Capabilities
- `statistics`: deviazione standard e deriva rispetto al target del campione.
- `setlists`: riordino per trascinamento oltre a su/giù.

## Impact

`src/styles.css` riscritto, nuovi componenti in `src/app/components/` (AppBar, Icon, EmptyState, Menu, Sortable), tutte le viste. Dipendenze: `lucide-preact` (icone, solo quelle usate), `@fontsource-variable/inter` e `@fontsource-variable/space-grotesk` (solo sottoinsieme latino, ~110 kB, in cache per l'uso offline).
