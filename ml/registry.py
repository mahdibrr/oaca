"""Registre des modèles : persistance joblib + métadonnées."""
from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path
from typing import Any

import joblib

WEBSITE_DIR = Path(__file__).resolve().parents[1]
MODELS_DIR = WEBSITE_DIR / "models"
METADATA_PATH = MODELS_DIR / "metadata.json"


def _model_path(name: str) -> Path:
    return MODELS_DIR / f"{name}.joblib"


def save_model(name: str, obj: Any, metrics: dict[str, Any] | None = None) -> None:
    """Sérialise un modèle et met à jour metadata.json."""
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(obj, _model_path(name))

    meta = _read_metadata()
    meta[name] = {
        "trained_at": datetime.now().isoformat(timespec="seconds"),
        "metrics": metrics or {},
    }
    METADATA_PATH.write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")


def load_model(name: str) -> Any:
    path = _model_path(name)
    if not path.exists():
        raise FileNotFoundError(
            f"Modèle '{name}' introuvable ({path}). Exécutez `python -m ml.train_all`."
        )
    return joblib.load(path)


def model_exists(name: str) -> bool:
    return _model_path(name).exists()


def _read_metadata() -> dict[str, Any]:
    if METADATA_PATH.exists():
        try:
            return json.loads(METADATA_PATH.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            return {}
    return {}


def metadata() -> dict[str, Any]:
    """Métadonnées de tous les modèles (date d'entraînement, métriques)."""
    return _read_metadata()
