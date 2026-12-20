# Roadmap di beat4band

Ogni nodo è una change OpenSpec in `openspec/changes/<nome>/` (proposta, design, specifiche, task). Una change si implementa quando tutte le sue dipendenze sono archiviate.

```mermaid
flowchart LR
  P[add-bpm-prototype ✅]:::done --> A[improve-acoustic-detection ✅]:::done
  P --> F[add-app-foundation ✅]:::done
  F --> R[add-repertoire ✅]:::done
  R --> S[add-setlists ✅]:::done
  S --> L[add-live-performance ✅]:::done
  A --> L
  L --> H[add-history-statistics ✅]:::done
  H --> D[add-data-portability ✅]:::done
  D --> Y[add-band-sync]
  L --> K[add-android-app ✅]:::done
  H --> U[polish-ui-ux ✅]:::done
  L -.registrazioni reali.-> C[calibrate-engine-field]
  L --> O[fix-octave-sections ✅]:::done
  classDef done fill:#1f6f3f,color:#fff;
  classDef blocked stroke-dasharray: 5 5;
  class Y,C blocked;
```

| # | Change | Dipende da | Capability | Stato |
|---|---|---|---|---|
| 0 | `add-bpm-prototype` | — | audio-capture, tempo-detection, tempo-feedback, pwa-delivery | ✅ archiviata |
| 1 | `improve-acoustic-detection` | 0 | tempo-detection (mod.) | ✅ archiviata |
| 2 | `add-app-foundation` | 0 | app-shell, local-data | ✅ archiviata |
| 3 | `add-repertoire` | 2 | repertoire | ✅ archiviata |
| 4 | `add-setlists` | 3 | setlists | ✅ archiviata |
| 5 | `add-live-performance` | 1, 4 | live-performance | ✅ archiviata |
| 6 | `add-history-statistics` | 5 | performance-history, statistics | ✅ archiviata |
| 7 | `add-data-portability` | 6 | data-portability | ✅ archiviata |
| 8 | `add-android-app` | 5 | android-packaging | ✅ archiviata |
| 8b | `polish-ui-ux` | 6, 8 | ui-design, statistics (mod.), setlists (mod.) | ✅ archiviata (v0.3.0) |
| 8c | `fix-octave-sections` | 5 | tempo-detection (mod.), live-performance (mod.) | ✅ archiviata (v0.3.1) |
| 9 | `add-band-sync` | 7 | band-sync | ⏸ serve la scelta del backend (utente) |
| 10 | `calibrate-engine-field` | 5 | tempo-detection (mod.) | ⏸ prime registrazioni delle prove analizzate (v0.3.1); resta da decidere se pubblicarle |

**Percorso critico**: 2 → 3 → 4 → 5 → 6 → 7 → 9. I nodi 8 e 10 possono procedere in parallelo dopo il 5.

**Decisioni in sospeso dell'utente**
- Backend della sincronizzazione (proposta: Supabase), da confermare prima del nodo 9.
- Pubblicazione delle registrazioni di calibrazione nel repository pubblico (nodo 10).
- Firma di rilascio dell'APK: chiave da creare e salvare nei segreti GitHub (nodo 8, facoltativa).
