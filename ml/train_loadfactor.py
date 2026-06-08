"""#1 — Modèle de scoring du load factor (régression supervisée)."""
from __future__ import annotations

import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

from ml.extract import load_snapshot
from ml.features import CATEGORICAL, NUMERIC, build_lookups, make_preprocessor, prepare_supervised
from ml.registry import save_model


def train(faits: pd.DataFrame) -> dict:
    df = prepare_supervised(faits)
    X = df[CATEGORICAL + NUMERIC]
    y = df["loadFactor"]

    X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2, random_state=42)
    pipe = Pipeline([
        ("prep", make_preprocessor()),
        ("rf", RandomForestRegressor(
            n_estimators=200, min_samples_leaf=3, random_state=42, n_jobs=-1)),
    ])
    pipe.fit(X_tr, y_tr)
    pred = pipe.predict(X_te)
    metrics = {
        "mae": round(float(mean_absolute_error(y_te, pred)), 4),
        "r2": round(float(r2_score(y_te, pred)), 4),
        "n": int(len(df)),
        "mean": round(float(y.mean()), 4),
    }

    bundle = {"pipeline": pipe, "lookups": build_lookups(faits), "target": "loadFactor"}
    save_model("loadfactor", bundle, metrics)
    return metrics


if __name__ == "__main__":
    m = train(load_snapshot("faitsvols"))
    print(f"[loadfactor] MAE={m['mae']} R2={m['r2']} n={m['n']}")
