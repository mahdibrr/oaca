"""#5 — Score de risque de compétitivité par destination.

Pas une prévision : repose sur 2 points annuels (2024, 2026). On expose le
niveau actuel d'écart, sa trajectoire année-sur-année et le désavantage prix.
"""
from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

from ml.extract import load_snapshot
from ml.registry import save_model


def _minmax(s: pd.Series) -> pd.Series:
    lo, hi = s.min(), s.max()
    if hi - lo < 1e-9:
        return pd.Series(0.0, index=s.index)
    return (s - lo) / (hi - lo)


def train(tunisairvs: pd.DataFrame) -> dict[str, Any]:
    df = tunisairvs.copy()
    for col in ["EcartTauxRemplissage", "EcartTarifaire"]:
        df[col] = pd.to_numeric(df[col], errors="coerce")
    df["AnneeSource"] = pd.to_numeric(df["AnneeSource"], errors="coerce")
    df = df.dropna(subset=["EcartTauxRemplissage", "AnneeSource"])

    grp = df.groupby(["Destination", "AnneeSource"]).agg(
        ecart=("EcartTauxRemplissage", "mean"),
        ecartTarif=("EcartTarifaire", "mean"),
        region=("Region", "first"),
    ).reset_index()

    y_min, y_max = grp["AnneeSource"].min(), grp["AnneeSource"].max()
    rows = []
    for dest, sub in grp.groupby("Destination"):
        latest = sub[sub["AnneeSource"] == y_max]
        oldest = sub[sub["AnneeSource"] == y_min]
        if latest.empty:
            continue
        cur = float(latest["ecart"].iloc[0])
        prev = float(oldest["ecart"].iloc[0]) if not oldest.empty else cur
        rows.append({
            "destination": dest,
            "region": str(latest["region"].iloc[0]),
            "ecartActuel": round(cur, 4),
            "ecartPrecedent": round(prev, 4),
            "evolutionYoY": round(cur - prev, 4),
            "ecartTarifaire": round(float(latest["ecartTarif"].iloc[0]), 2)
            if pd.notna(latest["ecartTarif"].iloc[0]) else 0.0,
        })

    table = pd.DataFrame(rows)
    # Composantes de risque (1 = pire) :
    risk_gap = _minmax(-table["ecartActuel"])          # écart négatif = Tunisair en retard
    risk_trend = _minmax(-table["evolutionYoY"])       # évolution négative = on perd du terrain
    risk_price = _minmax(table["ecartTarifaire"])      # plus cher que le concurrent = risque

    table["score"] = (0.45 * risk_gap + 0.35 * risk_trend + 0.20 * risk_price) * 100
    table["score"] = table["score"].round(1)
    table["classe"] = np.where(table["score"] >= 66, "À risque",
                       np.where(table["score"] >= 33, "À surveiller", "Solide"))

    table = table.sort_values("score", ascending=False)
    destinations = table.to_dict(orient="records")

    result = {
        "anneeActuelle": int(y_max),
        "anneePrecedente": int(y_min),
        "destinations": destinations,
        "counts": {
            "À risque": int((table["classe"] == "À risque").sum()),
            "À surveiller": int((table["classe"] == "À surveiller").sum()),
            "Solide": int((table["classe"] == "Solide").sum()),
        },
    }
    save_model("competitiveness", result, {"destinations": len(destinations),
                                           **result["counts"]})
    return result


if __name__ == "__main__":
    r = train(load_snapshot("tunisairvs"))
    print(f"[competitiveness] {len(r['destinations'])} destinations — {r['counts']}")
