"""Extraction des données Power BI vers des snapshots parquet.

À exécuter avec Power BI Desktop ouvert. Les snapshots permettent ensuite
d'entraîner et de servir les modèles sans dépendre de la connexion DAX.
"""
from __future__ import annotations

from pathlib import Path

import pandas as pd

from pbix_client import PBIXClient

WEBSITE_DIR = Path(__file__).resolve().parents[1]
ETL_ROOT = WEBSITE_DIR.parent
PBIX_PATH = ETL_ROOT / "powerbi" / "analyse opérationelle.pbix"
SNAPSHOT_DIR = WEBSITE_DIR / "data" / "snapshots"

FAITS_SNAPSHOT = SNAPSHOT_DIR / "faitsvols.parquet"
TUNISAIRVS_SNAPSHOT = SNAPSHOT_DIR / "tunisairvs.parquet"


def _client() -> PBIXClient:
    return PBIXClient(PBIX_PATH)


def extract_faitsvols(client: PBIXClient | None = None) -> pd.DataFrame:
    client = client or _client()
    rows = client.query("EVALUATE 'vw_PBI_FaitsVols'")
    df = pd.DataFrame(rows)
    df.columns = [c.split("[")[-1].rstrip("]") if "[" in c else c for c in df.columns]
    return df


def extract_tunisairvs(client: PBIXClient | None = None) -> pd.DataFrame:
    client = client or _client()
    rows = client.query("EVALUATE 'vw_PBI_TunisairVsConcurrent'")
    df = pd.DataFrame(rows)
    df.columns = [c.split("[")[-1].rstrip("]") if "[" in c else c for c in df.columns]
    return df


def extract_all(verbose: bool = True) -> dict[str, pd.DataFrame]:
    """Extrait toutes les tables et écrit les snapshots parquet."""
    SNAPSHOT_DIR.mkdir(parents=True, exist_ok=True)
    client = _client()

    faits = extract_faitsvols(client)
    faits.to_parquet(FAITS_SNAPSHOT, index=False)
    if verbose:
        print(f"[extract] faitsvols : {len(faits)} lignes -> {FAITS_SNAPSHOT}")

    tunisairvs = extract_tunisairvs(client)
    tunisairvs.to_parquet(TUNISAIRVS_SNAPSHOT, index=False)
    if verbose:
        print(f"[extract] tunisairvs : {len(tunisairvs)} lignes -> {TUNISAIRVS_SNAPSHOT}")

    return {"faitsvols": faits, "tunisairvs": tunisairvs}


def load_snapshot(name: str) -> pd.DataFrame:
    """Charge un snapshot parquet déjà extrait (inférence, Power BI peut être fermé)."""
    path = {"faitsvols": FAITS_SNAPSHOT, "tunisairvs": TUNISAIRVS_SNAPSHOT}[name]
    if not path.exists():
        raise FileNotFoundError(
            f"Snapshot '{name}' absent ({path}). Exécutez `python -m ml.train_all` "
            "avec Power BI Desktop ouvert."
        )
    return pd.read_parquet(path)


if __name__ == "__main__":
    extract_all()
