"""#4 — Sensibilité observée du load factor à l'écart tarifaire concurrent.

ATTENTION : modèle corrélationnel, pas causal. Un prix bas coïncide souvent
avec une promotion destinée à remplir un vol. À présenter comme une
« sensibilité observée », pas comme une prédiction causale.
"""
from __future__ import annotations

from typing import Any

import pandas as pd
from sklearn.linear_model import LinearRegression

from ml.extract import load_snapshot
from ml.registry import save_model


def train(tunisairvs: pd.DataFrame) -> dict[str, Any]:
    df = tunisairvs.copy()
    for col in ["LF_Tunisair", "EcartTarifaire", "PrixMoyenTunisair", "PrixMoyenConcurrent"]:
        df[col] = pd.to_numeric(df[col], errors="coerce")
    df["Region"] = df["Region"].astype(str)
    df["AnneeSource"] = df["AnneeSource"].astype(str)
    df = df.dropna(subset=["LF_Tunisair", "EcartTarifaire"])

    # Contrôle par région + année (effets fixes) pour limiter les confondants.
    design = pd.concat([
        df[["EcartTarifaire"]].reset_index(drop=True),
        pd.get_dummies(df["Region"], prefix="reg").reset_index(drop=True),
        pd.get_dummies(df["AnneeSource"], prefix="an").reset_index(drop=True),
    ], axis=1).astype(float)
    y = df["LF_Tunisair"].reset_index(drop=True)

    lr = LinearRegression().fit(design, y)
    coef = float(lr.coef_[0])
    r2 = float(lr.score(design, y))

    latest_year = df["AnneeSource"].max()
    recent = df[df["AnneeSource"] == latest_year]
    destinations = {}
    for _, row in recent.iterrows():
        destinations[str(row["Destination"])] = {
            "ecartTarifaire": round(float(row["EcartTarifaire"]), 2),
            "lfTunisair": round(float(row["LF_Tunisair"]), 4),
            "prixTunisair": round(float(row["PrixMoyenTunisair"]), 2)
            if pd.notna(row["PrixMoyenTunisair"]) else None,
            "prixConcurrent": round(float(row["PrixMoyenConcurrent"]), 2)
            if pd.notna(row["PrixMoyenConcurrent"]) else None,
            "region": str(row["Region"]),
        }

    bundle = {
        "coefEcartTarifaire": coef,
        "r2": round(r2, 4),
        "year": latest_year,
        "destinations": destinations,
    }
    save_model("elasticity", bundle, {"coefEcartTarifaire": round(coef, 6),
                                      "r2": round(r2, 4), "destinations": len(destinations)})
    return bundle


if __name__ == "__main__":
    b = train(load_snapshot("tunisairvs"))
    print(f"[elasticity] coef={b['coefEcartTarifaire']:.5f} R2={b['r2']} "
          f"destinations={len(b['destinations'])}")
