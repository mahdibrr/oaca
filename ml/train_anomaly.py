"""#3 — Détection d'anomalies sur les routes (Isolation Forest transversal)."""
from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest

from ml.extract import load_snapshot
from ml.features import prepare_supervised
from ml.registry import save_model

METRICS = ["caParVol", "loadFactor", "noShow", "prixMoyen"]
LABELS = {
    "caParVol": "recette par vol",
    "loadFactor": "taux de remplissage",
    "noShow": "taux de no-show",
    "prixMoyen": "prix moyen",
}


def _route_table(faits: pd.DataFrame) -> pd.DataFrame:
    df = prepare_supervised(faits)
    df["ca"] = pd.to_numeric(df["ChiffreAffairesTND"], errors="coerce").fillna(0)
    df["pax"] = pd.to_numeric(df["PassagersEmbarques"], errors="coerce").fillna(0)
    g = df.groupby(["Destination", "Compagnie", "Region"], as_index=False)
    table = g.agg(
        loadFactor=("loadFactor", "mean"),
        noShow=("noShow", "mean"),
        nbVols=("loadFactor", "size"),
        ca=("ca", "sum"),
        pax=("pax", "sum"),
    )
    table["caParVol"] = table["ca"] / table["nbVols"].clip(lower=1)
    table["prixMoyen"] = table["ca"] / table["pax"].clip(lower=1)
    return table[table["nbVols"] >= 5].reset_index(drop=True)


def train(faits: pd.DataFrame) -> dict[str, Any]:
    table = _route_table(faits)

    # Résidus normalisés par région : évite de signaler une région entière en bloc.
    z = pd.DataFrame(index=table.index)
    for m in METRICS:
        reg_mean = table.groupby("Region")[m].transform("mean")
        reg_std = table.groupby("Region")[m].transform("std").replace(0, np.nan)
        z[m] = ((table[m] - reg_mean) / reg_std).fillna(0.0)

    iso = IsolationForest(contamination=0.08, random_state=42, n_estimators=200)
    flags = iso.fit_predict(z.values)
    scores = iso.decision_function(z.values)

    table["isAnomaly"] = flags == -1
    table["score"] = scores

    anomalies = []
    flagged = table[table["isAnomaly"]].sort_values("score")
    for idx, row in flagged.iterrows():
        devs = {m: float(z.loc[idx, m]) for m in METRICS}
        worst = max(devs, key=lambda k: abs(devs[k]))
        direction = "anormalement élevé" if devs[worst] > 0 else "anormalement bas"
        anomalies.append({
            "destination": row["Destination"],
            "compagnie": row["Compagnie"],
            "region": row["Region"],
            "nbVols": int(row["nbVols"]),
            "score": round(float(row["score"]), 4),
            "reason": f"{LABELS[worst].capitalize()} {direction} pour cette région",
            "metrics": {
                "caParVol": round(float(row["caParVol"]), 2),
                "loadFactor": round(float(row["loadFactor"]), 4),
                "noShow": round(float(row["noShow"]), 4),
                "prixMoyen": round(float(row["prixMoyen"]), 2),
            },
            "deviations": {m: round(devs[m], 2) for m in METRICS},
        })

    result = {
        "anomalies": anomalies,
        "totalRoutes": int(len(table)),
        "flagged": int(len(anomalies)),
    }
    save_model("anomaly", result, {"flagged": len(anomalies), "totalRoutes": len(table)})
    return result


if __name__ == "__main__":
    r = train(load_snapshot("faitsvols"))
    print(f"[anomaly] {r['flagged']} routes signalées sur {r['totalRoutes']}")
