"""Génération de graphiques Matplotlib pour le rapport IA.

Produit des PNG encodés en base64 (data URI) à partir des données agrégées du
tableau de bord. Backend non interactif (Agg) — aucune fenêtre ouverte.
"""
from __future__ import annotations

import base64
import io
from typing import Any

import matplotlib

matplotlib.use("Agg")  # backend sans affichage, obligatoire côté serveur

import matplotlib.pyplot as plt
from matplotlib.ticker import FuncFormatter

# Palette Tunisair
TU_RED = "#CC1417"
TU_DARK = "#A50F12"
TU_LIGHT = "#E84144"
STONE_700 = "#44403C"
STONE_400 = "#A8A29E"
STONE_200 = "#E7E5E4"
BLUE = "#2563EB"

plt.rcParams.update({
    "font.size": 9,
    "font.family": "DejaVu Sans",
    "axes.edgecolor": STONE_200,
    "axes.labelcolor": STONE_700,
    "text.color": STONE_700,
    "xtick.color": STONE_700,
    "ytick.color": STONE_700,
    "axes.titlecolor": "#1C1917",
    "figure.facecolor": "white",
    "axes.facecolor": "white",
})


def _fig_to_data_uri(fig) -> str:
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=110, bbox_inches="tight", facecolor="white")
    plt.close(fig)
    buf.seek(0)
    encoded = base64.b64encode(buf.read()).decode("ascii")
    return f"data:image/png;base64,{encoded}"


def _thousands(x, _pos):
    if abs(x) >= 1_000_000:
        return f"{x / 1_000_000:.1f} M"
    if abs(x) >= 1_000:
        return f"{x / 1_000:.0f} k"
    return f"{x:.0f}"


def _num(v: Any) -> float:
    try:
        return float(v)
    except (TypeError, ValueError):
        return 0.0


def _style_axes(ax):
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.grid(axis="y", color=STONE_200, linewidth=0.7, alpha=0.8)
    ax.set_axisbelow(True)


# ── Graphiques individuels ────────────────────────────────────────────────────

def _chart_monthly(monthly: list[dict]) -> dict | None:
    rows = [r for r in monthly if r.get("mois")]
    if len(rows) < 2:
        return None
    rows = sorted(rows, key=lambda r: str(r.get("mois")))
    labels = [str(r["mois"]) for r in rows]
    passengers = [_num(r.get("totalPassagers")) for r in rows]

    fig, ax = plt.subplots(figsize=(6.4, 3.0))
    ax.plot(labels, passengers, color=TU_RED, linewidth=2.2, marker="o",
            markersize=4, markerfacecolor="white", markeredgecolor=TU_RED, markeredgewidth=1.5)
    ax.fill_between(range(len(labels)), passengers, color=TU_RED, alpha=0.08)
    ax.set_title("Évolution mensuelle du trafic passagers", fontweight="bold", loc="left", pad=10)
    ax.yaxis.set_major_formatter(FuncFormatter(_thousands))
    ax.tick_params(axis="x", rotation=45, labelsize=7.5)
    _style_axes(ax)
    fig.tight_layout()
    return {"title": "Évolution mensuelle du trafic", "image": _fig_to_data_uri(fig)}


def _chart_destinations(destinations: list[dict]) -> dict | None:
    rows = [r for r in destinations if r.get("Destination")]
    if not rows:
        return None
    rows = sorted(rows, key=lambda r: _num(r.get("chiffreAffaires")), reverse=True)[:10]
    rows.reverse()  # plus grand en haut
    labels = [str(r["Destination"]) for r in rows]
    ca = [_num(r.get("chiffreAffaires")) for r in rows]

    fig, ax = plt.subplots(figsize=(6.4, 3.4))
    bars = ax.barh(labels, ca, color=TU_RED, height=0.66)
    bars[-1].set_color(TU_DARK)
    ax.set_title("Top destinations par chiffre d'affaires (TND)", fontweight="bold", loc="left", pad=10)
    ax.xaxis.set_major_formatter(FuncFormatter(_thousands))
    ax.tick_params(axis="y", labelsize=8)
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.grid(axis="x", color=STONE_200, linewidth=0.7, alpha=0.8)
    ax.set_axisbelow(True)
    fig.tight_layout()
    return {"title": "Top destinations", "image": _fig_to_data_uri(fig)}


def _chart_slots(slots: list[dict]) -> dict | None:
    rows = [r for r in slots if r.get("PlageHoraire") or r.get("CodePlage")]
    if not rows:
        return None
    rows = sorted(rows, key=lambda r: str(r.get("CodePlage", "")))
    labels = [str(r.get("PlageHoraire") or r.get("CodePlage")) for r in rows]
    lf = [_num(r.get("loadFactor")) * 100 for r in rows]

    fig, ax = plt.subplots(figsize=(6.4, 3.0))
    bars = ax.bar(labels, lf, color=BLUE, width=0.55)
    for b, v in zip(bars, lf):
        ax.text(b.get_x() + b.get_width() / 2, v + 1, f"{v:.1f}%",
                ha="center", va="bottom", fontsize=8, color=STONE_700)
    ax.set_title("Taux de remplissage par créneau horaire", fontweight="bold", loc="left", pad=10)
    ax.set_ylabel("Load factor (%)")
    ax.set_ylim(0, max(lf) * 1.18 if lf else 100)
    ax.tick_params(axis="x", labelsize=8)
    _style_axes(ax)
    fig.tight_layout()
    return {"title": "Remplissage par créneau", "image": _fig_to_data_uri(fig)}


def _chart_tunisair_vs(tunisair_vs: list[dict]) -> dict | None:
    rows = [r for r in tunisair_vs if r.get("Destination")]
    if not rows:
        return None
    rows = sorted(rows, key=lambda r: _num(r.get("ecart")))[:10]
    labels = [str(r["Destination"]) for r in rows]
    tunisair = [_num(r.get("tauxTunisair")) * 100 for r in rows]
    concurrent = [_num(r.get("tauxConcurrent")) * 100 for r in rows]

    x = range(len(labels))
    w = 0.4
    fig, ax = plt.subplots(figsize=(6.4, 3.4))
    ax.bar([i - w / 2 for i in x], tunisair, width=w, label="Tunisair", color=TU_RED)
    ax.bar([i + w / 2 for i in x], concurrent, width=w, label="Meilleur concurrent", color=STONE_400)
    ax.set_title("Remplissage Tunisair vs concurrent (%)", fontweight="bold", loc="left", pad=10)
    ax.set_xticks(list(x))
    ax.set_xticklabels(labels, rotation=45, ha="right", fontsize=7.5)
    ax.legend(frameon=False, fontsize=8, loc="upper right")
    _style_axes(ax)
    fig.tight_layout()
    return {"title": "Tunisair vs concurrent", "image": _fig_to_data_uri(fig)}


def build_report_charts(data: dict) -> list[dict]:
    """Construit la liste des graphiques (titre + data URI PNG) à partir des données."""
    builders = [
        (_chart_monthly, data.get("monthly", [])),
        (_chart_destinations, data.get("destinations", [])),
        (_chart_slots, data.get("slots", [])),
        (_chart_tunisair_vs, data.get("tunisairVs", [])),
    ]
    charts: list[dict] = []
    for builder, payload in builders:
        try:
            chart = builder(payload)
        except Exception:
            chart = None  # un graphique défaillant ne casse pas le rapport
        if chart:
            charts.append(chart)
    return charts
