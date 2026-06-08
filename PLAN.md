# Plan d'intégration IA — Dashboard Tunisair

> Plan complet pour les 6 fonctionnalités de prédiction IA.
> Statut : **à valider** avant implémentation.

---

## 0. Constat critique sur les données (à lire en premier)

Une vérification directe du modèle Power BI (`vw_PBI_FaitsVols`) révèle :

| Métrique | Valeur |
|----------|--------|
| Lignes de faits | 13 038 |
| Mois distincts | **6 seulement** |
| Mois présents | Jan/Fév/Mar **2024** et Jan/Fév/Mar **2026** |
| Année 2025 | **absente** |
| Mois 4–12 | **absents** |
| Destinations | 70 |
| Compagnies | 30 |
| Créneaux | 3 |

### Conséquence

Il s'agit d'un **instantané du 1er trimestre, à deux ans d'écart** — pas d'une
série temporelle continue. **La prévision calendaire (Prophet / SARIMA /
"load factor des prochains mois") est impossible** : 6 points ne permettent ni
saisonnalité ni tendance fiable.

En revanche, les données sont **très riches en coupe transversale** : 13 038
vols décrits par destination, région, compagnie, créneau, capacité, no-show,
recette. La table `vw_PBI_TunisairVsConcurrent` contient en plus, par
destination : `PrixMoyenTunisair`, `PrixMoyenConcurrent`, `EcartTarifaire`,
`LF_Tunisair`, `LF_Concurrent`, `EcartTauxRemplissage` — et ce **pour 2024 ET
2026**, ce qui donne un axe d'évolution année-sur-année (YoY).

### Re-cadrage des 6 fonctionnalités

Toutes restent faisables, mais en **ML supervisé / non supervisé transversal**
plutôt qu'en prévision temporelle :

| # | Idée initiale | Re-cadrage retenu |
|---|---------------|-------------------|
| 1 | Prévision du load factor | **Modèle de scoring** : prédit le LF attendu d'un vol selon son profil (destination, région, compagnie, créneau, mois) — sert au "what-if" et au dimensionnement de nouvelles routes |
| 2 | Prédiction de no-show | Idem, cible = taux de no-show → recommande un % d'overbooking |
| 3 | Détection d'anomalie recette | **Isolation Forest transversal** : repère les routes/vols atypiques (recette/vol, LF, prix anormaux), pas une dérive temporelle |
| 4 | Simulateur prix what-if | **Sensibilité observée** LF ↔ écart tarifaire concurrent (table TunisairVs). Étiqueté "sensibilité observée", pas "prédiction causale" (cf. §5) |
| 5 | Score de compétitivité | **Score de risque** par destination : niveau d'écart actuel + **évolution 2024→2026** + écart tarifaire. Pas une prévision à 3 mois |
| 6 | Clustering destinations | Inchangé — KMeans sur 70 destinations |

---

## 1. Principe d'architecture

### Contrainte structurante

Le dashboard actuel interroge Power BI Desktop **en direct** (DAX via ADOMD).
Les prédictions **ne doivent PAS** dépendre de Power BI ouvert au moment de
l'inférence. On sépare donc strictement :

```
ENTRAÎNEMENT (Power BI ouvert, manuel/planifié)
  DAX → snapshot parquet → entraînement → artefacts .joblib

INFÉRENCE (Power BI peut être fermé)
  /api/ml/* → charge les .joblib → prédiction. Aucun appel DAX.

DASHBOARD (inchangé)
  /api/dashboard → DAX en direct, comme aujourd'hui
```

### Arborescence ajoutée

```
website/
  ml/
    __init__.py
    extract.py            # DAX → data/snapshots/*.parquet
    features.py           # feature engineering partagé
    registry.py           # save/load joblib + metadata.json
    train_clustering.py
    train_loadfactor.py
    train_anomaly.py
    train_noshow.py
    train_elasticity.py
    train_competitiveness.py
    train_all.py          # orchestrateur CLI
  data/snapshots/         # faitsvols.parquet, tunisairvs.parquet
  models/                 # *.joblib + metadata.json
  ml_api.py               # Blueprint Flask /api/ml/*
  app.py                  # + app.register_blueprint(ml_api)
  frontend/src/
    pages/Predictions.tsx # nouvelle page "IA"
    hooks/useML.ts
    types/ml.ts
```

### Dépendances à ajouter (`requirements.txt`)

```
pandas>=2.2
pyarrow>=16
scikit-learn>=1.5
joblib>=1.4
numpy>=1.26
openai>=1.40           # rapport IA via endpoint compatible OpenAI (§3)
python-dotenv>=1.0     # lecture du fichier .env
```

Pas de Prophet ni statsmodels (aucune prévision temporelle). `statsmodels`
**optionnel** uniquement si on veut des intervalles de confiance OLS sur la
sensibilité prix (§5).

### Endpoints (`ml_api.py`)

| Méthode | Route | Rôle |
|---------|-------|------|
| GET  | `/api/ml/status` | métadonnées modèles : date d'entraînement, métriques, nb lignes |
| GET  | `/api/ml/clusters` | destinations + cluster + profils de clusters |
| POST | `/api/ml/predict/loadfactor` | profil de vol → LF prédit + intervalle |
| POST | `/api/ml/predict/noshow` | profil de vol → no-show prédit + overbooking conseillé |
| GET  | `/api/ml/anomalies` | routes signalées + score + raison |
| POST | `/api/ml/whatif/price` | {destination, deltaEcartTarifaire} → LF attendu |
| GET  | `/api/ml/competitiveness` | score de risque + tendance YoY par destination |

Chaque endpoint renvoie `503` + message clair si l'artefact `.joblib` est absent
(modèles jamais entraînés).

### Frontend

- Nouvelle page dédiée **`Predictions.tsx`** (`PageId` = `'predictions'`),
  entrée NAV dans `Layout.tsx` (icône `Sparkles` ou `Brain` de lucide-react),
  branchement dans `App.tsx`.
- Hook `useML.ts` (react-query) — clés `['ml', ...]`, distinct de `['dashboard']`.
- Types dans `frontend/src/types/ml.ts`.
- La page IA contient une section par fonctionnalité (cartes pliables).
- Overlays optionnels (phase ultérieure) : badge anomalie sur `KpiCard`,
  bande de scoring sur les graphes existants.
- Bandeau si modèles non entraînés : "Modèles IA non entraînés —
  exécuter `python -m ml.train_all` avec Power BI ouvert."

---

## 2. Phasage

L'ordre limite les blocages : l'infra d'abord, puis du plus simple/robuste au
plus sensible.

### Phase 0 — Infrastructure (socle commun)

1. `requirements.txt` : ajouter les 5 dépendances, `pip install`.
2. `ml/extract.py` : fonctions qui exécutent les DAX et écrivent
   `data/snapshots/faitsvols.parquet` et `tunisairvs.parquet`.
   - `faitsvols` : `SUMMARIZECOLUMNS` au grain
     (AnneeSource, Mois, Destination, Region, Compagnie, CodePlage) avec
     somme passagers, capacité, no-show, CA, recettes.
   - `tunisairvs` : table `vw_PBI_TunisairVsConcurrent` complète.
3. `ml/registry.py` : `save_model(name, obj, metrics)` /
   `load_model(name)` ; écrit/lit `models/metadata.json`
   (date, métriques, nb lignes, version features).
4. `ml/features.py` : encodage commun (one-hot destination/région/compagnie/
   créneau, mois), helpers de split.
5. `ml_api.py` : Blueprint + `/api/ml/status` ; enregistrement dans `app.py`.
6. Frontend : `PageId 'predictions'`, entrée NAV, `Predictions.tsx` (coquille),
   `useML.ts`, `types/ml.ts`, gestion "modèles non entraînés".

**Livrable** : page IA visible, `/api/ml/status` répond, aucun modèle encore.

### Phase A — Fonctionnalités robustes (faible risque)

#### A1 · #6 Clustering de destinations
- `train_clustering.py` : agrège `faitsvols` par destination →
  features standardisées [LF moyen, taux no-show, CA/vol, part Tunisair,
  variabilité YoY 2024↔2026]. `StandardScaler` + `KMeans(k=3..4)`
  (k choisi par silhouette).
- Sortie : `models/clustering.joblib` + profils de clusters
  (centroïdes lisibles : ex. "rentable stable", "fragile saisonnier").
- Endpoint `GET /api/ml/clusters`.
- UI : scatter recharts (CA/vol × LF), couleur = cluster, + tableau des profils.

#### A2 · #1 Modèle de scoring Load Factor
- `train_loadfactor.py` : sur `faitsvols`, cible = `loadFactor`.
  Features = destination, région, compagnie, créneau, mois, AnneeSource.
  `RandomForestRegressor` ou `GradientBoosting`. Split train/test,
  métriques MAE / R².
- Sortie : `models/loadfactor.joblib`.
- Endpoint `POST /api/ml/predict/loadfactor` (profil → LF + intervalle via
  dispersion des arbres).
- UI : formulaire (sélecteurs destination/compagnie/créneau/mois) → jauge LF
  prédit + top features influentes (importances du modèle).

#### A3 · #3 Détection d'anomalies
- `train_anomaly.py` : `IsolationForest` sur les agrégats route-niveau
  [CA/vol, LF, taux no-show, prix moyen]. Important : entraîner sur des
  features **normalisées par profil** (résidu vs moyenne région/compagnie)
  pour ne pas signaler tout un mois ou toute une région en bloc.
- Sortie : `models/anomaly.joblib`.
- Endpoint `GET /api/ml/anomalies` → liste triée par score, avec la dimension
  responsable (ex. "CA/vol 3× sous la moyenne région").
- UI : tableau d'alertes avec badge de sévérité.

**Livrable Phase A** : 3 fonctionnalités opérationnelles bout-en-bout.

### Phase B — No-show

#### B1 · #2 Prédicteur de no-show
- `train_noshow.py` : même pipeline que A2, cible = taux de no-show
  (`Noshow / (Noshow + PassagersEmbarques)`). Régression sur `faitsvols`.
- Sortie : `models/noshow.joblib`.
- Endpoint `POST /api/ml/predict/noshow` : renvoie le no-show prédit **et** un
  `% overbooking conseillé` (= no-show prédit borné, avec marge de prudence).
- UI : formulaire de profil → no-show prédit + recommandation overbooking +
  avertissement ("aide à la décision, pas une garantie").

### Phase C — Fonctionnalités à fort cadrage (caveats explicites)

#### C1 · #4 Simulateur prix (sensibilité observée)
- Données : `tunisairvs` — `LF_Tunisair`, `EcartTarifaire`,
  `PrixMoyenTunisair`/`Concurrent`, région, destination.
- `train_elasticity.py` : régression `LF_Tunisair ~ EcartTarifaire`
  **en contrôlant** région + mois + année (effets fixes) pour limiter les
  variables confondantes.
- **Caveat causal** (à afficher dans l'UI) : un prix bas coïncide souvent avec
  une promo destinée à remplir un vol → la régression mesure une
  **corrélation**, pas une élasticité causale pure. Le panneau est intitulé
  **"Sensibilité observée"**, pas "prédiction".
- Endpoint `POST /api/ml/whatif/price`.
- UI : slider "écart tarifaire vs concurrent" → LF attendu, avec encart
  méthodologique.

#### C2 · #5 Score de compétitivité
- Données : `tunisairvs` pour 2024 ET 2026.
- `train_competitiveness.py` : score composite par destination =
  - niveau actuel de `EcartTauxRemplissage` (2026),
  - **évolution 2024→2026** de cet écart (signe = on gagne/perd du terrain),
  - `EcartTarifaire` (désavantage prix).
  Normalisation + pondération → score 0–100 + classe (OK / surveiller /
  à risque).
- **Pas une prévision à 3 mois** : seulement 2 années → on expose une
  **trajectoire YoY** et un score de risque, pas un forecast calendaire.
- Endpoint `GET /api/ml/competitiveness`.
- UI : tableau trié par risque, flèche de tendance YoY, destinations à risque
  surlignées.

### Phase D — Rapport IA narratif (#7) — indépendante

Détaillée en §3. **N'a pas besoin de l'infra ML** : peut être livrée en
parallèle de la Phase 0 ou même en premier.

---

## 3. Fonctionnalité 7 — Rapport IA narratif

Génère, à la demande, un **rapport Markdown** rédigé en langage naturel par un
LLM, à partir des chiffres du dashboard.

Choix validés avec l'utilisateur :
- **Type** : IA narratif — le LLM rédige l'analyse (tendances, points
  forts/faibles, recommandations).
- **Déclenchement** : bouton dans le dashboard ; le rapport téléchargé
  **respecte les filtres actifs** (année, région, compagnie, créneau).
- **Périmètre** : **stats du dashboard uniquement** — indépendant des 6 modèles
  ML. Cette fonctionnalité peut donc être développée et livrée séparément.

### Backend

1. `report.py` (ou Blueprint dans `ml_api.py`) :
   - `POST /api/report` — reçoit les filtres actifs (mêmes paramètres que
     `/api/dashboard`).
   - Réutilise les requêtes DAX existantes de `dashboard()` dans `app.py`
     (à factoriser : extraire la logique de collecte dans une fonction
     partagée `collect_dashboard_data(args)` pour éviter la duplication).
   - Construit un **payload structuré** (KPI, évolution YoY, top destinations,
     compagnies, créneaux, qualité, Tunisair vs concurrents).
   - Appelle une API compatible OpenAI (`openai` SDK, endpoint et modèle
     configurables) avec un prompt système : *"Tu es analyste aviation.
     Rédige un rapport Markdown structuré et factuel à partir de ces données
     Tunisair."*
   - Renvoie le Markdown en JSON ; le frontend déclenche le téléchargement.
2. Configuration : fichier `.env` (`OPENAI_API_KEY`, `OPENAI_MODEL`,
   `OPENAI_BASE_URL`), chargé via `python-dotenv`. Clé absente → `503` + message
   clair en UI.
3. Le DAX en direct est nécessaire ici (données fraîches) — donc le bouton
   exige Power BI ouvert, comme le reste du dashboard.

### Structure du rapport généré

```
# Rapport d'analyse — Tunisair  (filtres : <année/région/...>)
## Synthèse exécutive          ← paragraphe IA
## Indicateurs clés            ← tableau KPI + commentaire IA
## Évolution 2024 → 2026       ← comparaison YoY + commentaire IA
## Destinations                ← top/flop + commentaire IA
## Compagnies & concurrence    ← part Tunisair, écarts + commentaire IA
## Créneaux horaires           ← performance par plage
## Qualité des données         ← erreurs détectées
## Recommandations             ← liste d'actions rédigée par l'IA
```

### Frontend

- Bouton **"Générer rapport"** dans la topbar de `Layout.tsx` (à côté de
  l'horloge) — visible sur toutes les pages.
- Au clic : POST `/api/report` avec les filtres actifs → état de chargement
  (le LLM prend quelques secondes) → déclenche le téléchargement du `.md`.
- Hook `useReport.ts` (mutation react-query).
- Gestion d'erreur : clé API manquante, Power BI fermé.

### Garde-fous

- Le prompt impose de **ne citer que les chiffres fournis** (pas
  d'hallucination de valeurs).
- Mention en pied de rapport : "Rapport généré par IA le <date> — vérifier les
  chiffres clés."
- Coût API maîtrisé : un seul appel par génération, payload compact (agrégats,
  pas les 13 k lignes brutes).

---

## 4. Entraînement & exploitation

- Script unique : `python -m ml.train_all` (Power BI Desktop ouvert).
  Exécute extract → tous les `train_*` → écrit `models/` + `metadata.json`.
- Possibilité de planifier (tâche Windows) un ré-entraînement, mais **inutile
  ici** : les données ne bougent qu'à chaque rafraîchissement du PBIX.
- `/api/ml/status` affiche en UI la date du dernier entraînement pour que
  l'utilisateur sache si les modèles sont à jour.

---

## 5. Limites à communiquer à l'utilisateur

1. **Aucune prévision calendaire** possible (6 mois de données). Les "prédictions"
   sont des modèles de **scoring transversal** : "quel LF/no-show attendre pour
   ce profil de vol ?" — utile pour le what-if et le dimensionnement, pas pour
   "le mois prochain".
2. Volume modeste (13 k lignes, 70 destinations) : métriques (MAE, R²) à
   afficher honnêtement ; certaines destinations rares auront peu d'exemples.
3. La sensibilité prix (#4) est **corrélationnelle**, pas causale.
4. Le score de compétitivité (#5) repose sur **2 points annuels** : tendance,
   pas prévision.

---

## 6. Récapitulatif des fichiers

**Nouveaux — backend**
`ml/__init__.py`, `ml/extract.py`, `ml/features.py`, `ml/registry.py`,
`ml/train_clustering.py`, `ml/train_loadfactor.py`, `ml/train_anomaly.py`,
`ml/train_noshow.py`, `ml/train_elasticity.py`, `ml/train_competitiveness.py`,
`ml/train_all.py`, `ml_api.py`, `report.py` (rapport IA — §3)

**Nouveaux — frontend**
`frontend/src/pages/Predictions.tsx`, `frontend/src/hooks/useML.ts`,
`frontend/src/types/ml.ts`, `frontend/src/hooks/useReport.ts` (rapport IA)

**Modifiés**
`requirements.txt` (6 dépendances), `app.py` (register blueprint +
factorisation `collect_dashboard_data` + endpoint `/api/report`),
`frontend/src/components/Layout.tsx` (NAV + PageId + bouton "Générer rapport"),
`frontend/src/App.tsx` (route page)

**Générés (non versionnés — à ajouter au `.gitignore`)**
`data/snapshots/*.parquet`, `models/*.joblib`, `models/metadata.json`

---

## 7. Questions ouvertes à trancher

- Validez-vous le re-cadrage "scoring transversal" plutôt que "prévision" ?
- Faut-il livrer les 6 d'un coup ou par phases (A → B → C) avec validation
  intermédiaire ?
- Une page IA dédiée suffit-elle, ou souhaitez-vous aussi les overlays sur les
  pages existantes (bande de scoring, badge anomalie) dès la v1 ?
