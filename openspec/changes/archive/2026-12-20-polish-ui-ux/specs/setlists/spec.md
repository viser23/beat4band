## MODIFIED Requirements

### Requirement: Ordine dei brani
L'utente MUST poter spostare ogni voce trascinandola dalla sua maniglia oppure con i comandi «Sposta su» e «Sposta giù» (raggiungibili anche da tastiera e lettore di schermo), e rimuoverla; l'ordine SHALL essere salvato immediatamente.

#### Scenario: Spostamento
- **WHEN** nella scaletta A, B, C l'utente sposta C in su due volte
- **THEN** l'ordine diventa C, A, B e resta tale dopo il riavvio

#### Scenario: Trascinamento
- **WHEN** nella scaletta A, B, C l'utente trascina C sopra A tenendo la maniglia
- **THEN** l'ordine diventa C, A, B
