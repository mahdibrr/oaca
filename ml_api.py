"""Blueprint Flask — endpoints d'inférence IA (/api/ml/*).

L'inférence charge les artefacts .joblib persistés : ne dépend PAS de Power BI.
"""
from __future__ import annotations

from typing import Any

import numpy as np
from flask import Blueprint, jsonify, request

from ml.features import profile_to_frame
from ml.registry import MODELS_DIR, load_model, metadata, model_exists

ml_api = Blueprint("ml_api", __name__)

MODEL_NAMES = ["clustering", "loadfactor", "anomaly", "noshow", "elasticity", "competitiveness"]

_cache: dict[str, tuple[float, Any]] = {}


def _get_model(name: str) -> Any:
    """Charge un modèle avec cache invalidé sur la date de modification du fichier."""
    path = MODELS_DIR / f"{name}.joblib"
    if not path.exists():
        raise FileNotFoundError(name)
    mtime = path.stat().st_mtime
    cached = _cache.get(name)
    if cached and cached[0] == mtime:
        return cached[1]
    obj = load_model(name)
    _cache[name] = (mtime, obj)
    return obj


def _not_trained(name: str):
    return (
        jsonify({
            "error": "model_not_trained",
            "model": name,
            "message": "Modèle IA non entraîné. Exécutez `python -m ml.train_all` "
                       "avec Power BI Desktop ouvert.",
        }),
        503,
    )


def _predict_interval(bundle: dict, profile: dict) -> tuple[float, float]:
    """Prédiction moyenne + écart-type entre les arbres de la forêt."""
    pipeline = bundle["pipeline"]
    frame = profile_to_frame(profile, bundle["lookups"])
    prep = pipeline.named_steps["prep"]
    rf = pipeline.named_steps["rf"]
    transformed = prep.transform(frame)
    tree_preds = np.array([tree.predict(transformed)[0] for tree in rf.estimators_])
    return float(tree_preds.mean()), float(tree_preds.std())


@ml_api.get("/api/ml/status")
def ml_status():
    meta = metadata()
    return jsonify({
        "trained": all(model_exists(m) for m in MODEL_NAMES),
        "models": {
            m: {"exists": model_exists(m), **meta.get(m, {})} for m in MODEL_NAMES
        },
    })


@ml_api.get("/api/ml/options")
def ml_options():
    try:
        lk = _get_model("loadfactor")["lookups"]
    except FileNotFoundError:
        return _not_trained("loadfactor")
    # Destinations couvertes par le modèle d'élasticité (sous-ensemble) : seules
    # celles-ci sont valides pour le simulateur tarifaire /whatif/price.
    try:
        price_destinations = sorted(_get_model("elasticity")["destinations"].keys())
    except FileNotFoundError:
        price_destinations = []
    return jsonify({
        "destinations": lk["destinations"],
        "priceDestinations": price_destinations,
        "companies": lk["companies"],
        "slots": [{"value": s, "label": lk.get("slotLabels", {}).get(s, s)} for s in lk["slots"]],
        "months": lk["months"],
        "years": lk["years"],
    })


@ml_api.get("/api/ml/clusters")
def ml_clusters():
    try:
        return jsonify(_get_model("clustering"))
    except FileNotFoundError:
        return _not_trained("clustering")


@ml_api.get("/api/ml/anomalies")
def ml_anomalies():
    try:
        return jsonify(_get_model("anomaly"))
    except FileNotFoundError:
        return _not_trained("anomaly")


@ml_api.get("/api/ml/competitiveness")
def ml_competitiveness():
    try:
        return jsonify(_get_model("competitiveness"))
    except FileNotFoundError:
        return _not_trained("competitiveness")


@ml_api.post("/api/ml/predict/loadfactor")
def ml_predict_loadfactor():
    try:
        bundle = _get_model("loadfactor")
    except FileNotFoundError:
        return _not_trained("loadfactor")
    profile = request.get_json(silent=True) or {}
    mean, std = _predict_interval(bundle, profile)
    return jsonify({
        "loadFactor": round(mean, 4),
        "low": round(max(0.0, mean - 1.96 * std), 4),
        "high": round(min(1.3, mean + 1.96 * std), 4),
        "uncertainty": round(std, 4),
    })


@ml_api.post("/api/ml/predict/noshow")
def ml_predict_noshow():
    try:
        bundle = _get_model("noshow")
    except FileNotFoundError:
        return _not_trained("noshow")
    profile = request.get_json(silent=True) or {}
    mean, std = _predict_interval(bundle, profile)
    # Overbooking conseillé : no-show prédit borne haute, marge de prudence.
    recommended = max(0.0, mean - 0.5 * std)
    return jsonify({
        "noShow": round(mean, 4),
        "low": round(max(0.0, mean - 1.96 * std), 4),
        "high": round(min(1.0, mean + 1.96 * std), 4),
        "overbookingConseille": round(recommended, 4),
    })


@ml_api.post("/api/ml/whatif/price")
def ml_whatif_price():
    try:
        bundle = _get_model("elasticity")
    except FileNotFoundError:
        return _not_trained("elasticity")
    body = request.get_json(silent=True) or {}
    dest = str(body.get("destination", "")).strip()
    delta = float(body.get("deltaEcartTarifaire", 0))

    base = bundle["destinations"].get(dest)
    if base is None:
        return jsonify({"error": "unknown_destination", "destination": dest}), 404

    coef = bundle["coefEcartTarifaire"]
    predicted_lf = base["lfTunisair"] + coef * delta
    predicted_lf = max(0.0, min(1.0, predicted_lf))
    return jsonify({
        "destination": dest,
        "baseline": base,
        "deltaEcartTarifaire": delta,
        "nouvelEcartTarifaire": round(base["ecartTarifaire"] + delta, 2),
        "lfActuel": base["lfTunisair"],
        "lfPredit": round(predicted_lf, 4),
        "variationLf": round(predicted_lf - base["lfTunisair"], 4),
        "coef": coef,
        "r2": bundle["r2"],
    })
