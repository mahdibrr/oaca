"""Feature engineering partagé pour les modèles supervisés."""
from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder, StandardScaler

# Features des modèles supervisés (load factor, no-show)
CATEGORICAL = ["Destination", "Region", "Compagnie", "CodePlage", "Mois", "AnneeSource", "EstWeekend"]
NUMERIC = ["CapaciteSieges"]


def make_preprocessor() -> ColumnTransformer:
    """Encodage one-hot des catégorielles + standardisation des numériques."""
    return ColumnTransformer(
        transformers=[
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), CATEGORICAL),
            ("num", StandardScaler(), NUMERIC),
        ]
    )


def _coerce(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    for col in CATEGORICAL:
        df[col] = df[col].astype(str).str.strip()
    df["CapaciteSieges"] = pd.to_numeric(df["CapaciteSieges"], errors="coerce")
    return df


def prepare_supervised(df: pd.DataFrame) -> pd.DataFrame:
    """Nettoie le snapshot et calcule les cibles loadFactor / noShow par vol."""
    df = _coerce(df)
    for col in ["PassagersEmbarques", "CapaciteSieges", "Noshow", "BilletsVendus"]:
        df[col] = pd.to_numeric(df[col], errors="coerce")

    df = df[df["CapaciteSieges"] > 0].copy()

    df["loadFactor"] = (df["PassagersEmbarques"] / df["CapaciteSieges"]).clip(0, 1.3)

    denom = df["Noshow"].fillna(0) + df["PassagersEmbarques"].fillna(0)
    df["noShow"] = np.where(denom > 0, df["Noshow"].fillna(0) / denom, 0.0)
    df["noShow"] = df["noShow"].clip(0, 1)

    return df.dropna(subset=["loadFactor"])


def build_lookups(df: pd.DataFrame) -> dict[str, Any]:
    """Tables de correspondance pour reconstruire un vol à partir d'un profil partiel."""
    df = _coerce(df)
    dest_region = df.groupby("Destination")["Region"].agg(lambda s: s.mode().iloc[0]).to_dict()
    dest_capacity = (
        pd.to_numeric(df["CapaciteSieges"], errors="coerce")
        .groupby(df["Destination"])
        .median()
        .to_dict()
    )
    slot_labels = (
        df.dropna(subset=["CodePlage"])
        .groupby("CodePlage")["PlageHoraire"]
        .agg(lambda s: s.mode().iloc[0] if not s.mode().empty else "")
        .to_dict()
    )
    return {
        "destRegion": dest_region,
        "destCapacity": dest_capacity,
        "medianCapacity": float(pd.to_numeric(df["CapaciteSieges"], errors="coerce").median()),
        "destinations": sorted(df["Destination"].dropna().unique().tolist()),
        "companies": sorted(df["Compagnie"].dropna().unique().tolist()),
        "slots": sorted(df["CodePlage"].dropna().unique().tolist()),
        "slotLabels": slot_labels,
        "months": sorted(pd.to_numeric(df["Mois"], errors="coerce").dropna().astype(int).unique().tolist()),
        "years": sorted(pd.to_numeric(df["AnneeSource"], errors="coerce").dropna().astype(int).unique().tolist()),
    }


def profile_to_frame(profile: dict[str, Any], lookups: dict[str, Any]) -> pd.DataFrame:
    """Transforme un profil d'inférence {destination, compagnie, slot, mois, annee}
    en une ligne DataFrame prête pour pipeline.predict()."""
    dest = str(profile.get("destination", "")).strip()
    region = lookups["destRegion"].get(dest, "INCONNUE")
    capacity = lookups["destCapacity"].get(dest, lookups["medianCapacity"])
    year = profile.get("annee") or (lookups["years"][-1] if lookups["years"] else 2026)
    row = {
        "Destination": dest,
        "Region": region,
        "Compagnie": str(profile.get("compagnie", "")).strip(),
        "CodePlage": str(profile.get("slot", "")).strip(),
        "Mois": str(int(profile.get("mois", 1))),
        "AnneeSource": str(int(year)),
        "EstWeekend": str(profile.get("estWeekend", "False")),
        "CapaciteSieges": float(capacity) if capacity else lookups["medianCapacity"],
    }
    return pd.DataFrame([row])
