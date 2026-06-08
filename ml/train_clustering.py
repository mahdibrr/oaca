"""#6 — Clustering des destinations (KMeans non supervisé)."""
from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import StandardScaler

from ml.extract import load_snapshot
from ml.features import prepare_supervised
from ml.registry import save_model

FEATURES = ["loadFactor", "noShow", "caParVol", "partTunisair", "yoyGrowth"]


def _destination_table(faits: pd.DataFrame) -> pd.DataFrame:
    df = prepare_supervised(faits)
    df["ca"] = pd.to_numeric(df["ChiffreAffairesTND"], errors="coerce").fillna(0)
    df["pax"] = pd.to_numeric(df["PassagersEmbarques"], errors="coerce").fillna(0)
    df["isTunisair"] = df["Compagnie"].str.upper().str.contains("TUNISAIR")
    df["year"] = pd.to_numeric(df["AnneeSource"], errors="coerce")

    g = df.groupby("Destination")
    table = pd.DataFrame({
        "loadFactor": g["loadFactor"].mean(),
        "noShow": g["noShow"].mean(),
        "caParVol": g["ca"].mean(),
        "nbVols": g.size(),
        "totalPax": g["pax"].sum(),
    })
    table["partTunisair"] = g.apply(
        lambda s: s.loc[s["isTunisair"], "pax"].sum() / max(s["pax"].sum(), 1),
        include_groups=False,
    )

    y_min, y_max = df["year"].min(), df["year"].max()
    if y_max > y_min:
        pax_old = df[df["year"] == y_min].groupby("Destination")["pax"].sum()
        pax_new = df[df["year"] == y_max].groupby("Destination")["pax"].sum()
        table["yoyGrowth"] = (pax_new / pax_old.replace(0, np.nan) - 1).reindex(table.index)
    else:
        table["yoyGrowth"] = 0.0
    table["yoyGrowth"] = table["yoyGrowth"].fillna(0.0).clip(-1, 3)

    return table[table["nbVols"] >= 5].copy()


def _label_cluster(profile: dict[str, float], overall: dict[str, float]) -> str:
    if profile["loadFactor"] >= overall["loadFactor"] and profile["caParVol"] >= overall["caParVol"]:
        return "Rentables & bien remplies"
    if profile["yoyGrowth"] >= overall["yoyGrowth"] + 0.05:
        return "En forte croissance"
    if profile["noShow"] >= overall["noShow"] * 1.2:
        return "Risque no-show élevé"
    if profile["loadFactor"] < overall["loadFactor"]:
        return "Sous-performantes à surveiller"
    return "Profil intermédiaire stable"


def train(faits: pd.DataFrame) -> dict[str, Any]:
    table = _destination_table(faits)
    X = StandardScaler().fit_transform(table[FEATURES].values)

    best_k, best_score, best_labels = 3, -1.0, None
    for k in range(3, min(7, len(table))):
        km = KMeans(n_clusters=k, random_state=42, n_init=10)
        labels = km.fit_predict(X)
        score = silhouette_score(X, labels)
        if score > best_score:
            best_k, best_score, best_labels = k, score, labels

    table["cluster"] = best_labels
    overall = {f: float(table[f].mean()) for f in FEATURES}

    clusters = []
    for cid in sorted(table["cluster"].unique()):
        sub = table[table["cluster"] == cid]
        profile = {f: float(sub[f].mean()) for f in FEATURES}
        clusters.append({
            "id": int(cid),
            "label": _label_cluster(profile, overall),
            "size": int(len(sub)),
            **{f: round(profile[f], 4) for f in FEATURES},
        })

    destinations = [
        {
            "destination": idx,
            "cluster": int(row["cluster"]),
            "nbVols": int(row["nbVols"]),
            **{f: round(float(row[f]), 4) for f in FEATURES},
        }
        for idx, row in table.iterrows()
    ]

    result = {
        "k": best_k,
        "silhouette": round(float(best_score), 4),
        "clusters": clusters,
        "destinations": destinations,
        "overall": {f: round(overall[f], 4) for f in FEATURES},
    }
    save_model("clustering", result, {"k": best_k, "silhouette": round(float(best_score), 4),
                                      "destinations": len(destinations)})
    return result


if __name__ == "__main__":
    r = train(load_snapshot("faitsvols"))
    print(f"[clustering] k={r['k']} silhouette={r['silhouette']} "
          f"destinations={len(r['destinations'])}")
