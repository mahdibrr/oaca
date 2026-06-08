"""Orchestrateur — extraction des snapshots puis entraînement de tous les modèles.

Usage : python -m ml.train_all   (Power BI Desktop doit être ouvert)
"""
from __future__ import annotations

from ml.extract import extract_all
from ml import (
    train_anomaly,
    train_clustering,
    train_competitiveness,
    train_elasticity,
    train_loadfactor,
    train_noshow,
)


def main() -> None:
    print("=== 1/2 · Extraction des snapshots Power BI ===")
    data = extract_all()
    faits, tunisairvs = data["faitsvols"], data["tunisairvs"]

    print("\n=== 2/2 · Entraînement des modèles ===")
    m = train_clustering.train(faits)
    print(f"  #6 clustering        : k={m['k']} silhouette={m['silhouette']}")
    m = train_loadfactor.train(faits)
    print(f"  #1 load factor       : MAE={m['mae']} R2={m['r2']}")
    m = train_anomaly.train(faits)
    print(f"  #3 anomalies         : {m['flagged']}/{m['totalRoutes']} routes")
    m = train_noshow.train(faits)
    print(f"  #2 no-show           : MAE={m['mae']} R2={m['r2']}")
    m = train_elasticity.train(tunisairvs)
    print(f"  #4 sensibilité prix  : coef={m['coefEcartTarifaire']:.5f} R2={m['r2']}")
    m = train_competitiveness.train(tunisairvs)
    print(f"  #5 compétitivité     : {m['counts']}")

    print("\n=== Terminé — artefacts écrits dans models/ ===")


if __name__ == "__main__":
    main()
