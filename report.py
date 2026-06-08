"""Blueprint Flask — génération du rapport IA narratif (/api/report).

Couvre les statistiques du tableau de bord (indépendant des modèles ML).
Utilise une API compatible OpenAI (configurée via .env).
"""
from __future__ import annotations

import json
import os
from datetime import datetime

from dotenv import load_dotenv
from flask import Blueprint, jsonify, request

from data_service import collect_dashboard_data
from report_charts import build_report_charts

load_dotenv()

report_api = Blueprint("report_api", __name__)

DEFAULT_MODEL = "gpt-oss:120b-cloud"
DEFAULT_BASE_URL = "https://ollama.com/v1"

SYSTEM_PROMPT = """Tu es analyste senior dans le secteur du transport aérien.
On te fournit, au format JSON, les données agrégées d'un tableau de bord Tunisair.

Rédige un RAPPORT D'ANALYSE en Markdown, en français, structuré ainsi :
# Rapport d'analyse — Tunisair
## Synthèse exécutive
## Indicateurs clés
## Évolution annuelle
## Destinations
## Compagnies & concurrence
## Créneaux horaires
## Qualité des données
## Recommandations

Règles STRICTES :
- N'utilise QUE les chiffres présents dans le JSON fourni. N'invente aucune valeur.
- Tous les montants monétaires sont en dinars tunisiens : note-les « TND », jamais « $ ».
- Le champ loadFactor (et tauxNoshow) est une proportion 0–1 : exprime-le en pourcentage.
- Si une donnée est absente, écris-le explicitement plutôt que d'estimer.
- Sois factuel et concis ; mets en gras les chiffres importants.
- Les recommandations doivent découler directement des données observées.
- Termine par la ligne : *Rapport généré par IA le <date> — vérifier les chiffres clés.*"""


def _compact(data: dict) -> dict:
    """Réduit les données du dashboard à un payload compact pour le LLM."""
    return {k: v for k, v in data.items() if k not in ("pbix", "source")}


@report_api.post("/api/report")
def generate_report():
    api_key = os.environ.get("OPENAI_API_KEY")
    if not api_key:
        return jsonify({
            "error": "no_api_key",
            "message": "Variable OPENAI_API_KEY absente. Renseignez le fichier .env "
                       "puis redémarrez le serveur.",
        }), 503

    model = os.environ.get("OPENAI_MODEL", DEFAULT_MODEL)
    base_url = os.environ.get("OPENAI_BASE_URL", DEFAULT_BASE_URL)

    body = request.get_json(silent=True) or {}
    filters = {k: str(body.get(k, "all")).strip() or "all" for k in ("year", "region", "company", "slot")}

    try:
        data = collect_dashboard_data(filters)
    except Exception as exc:
        return jsonify({
            "error": "pbix",
            "message": "Impossible de lire les données Power BI. Ouvrez le PBIX dans Power BI Desktop.",
            "detail": str(exc),
        }), 503

    now = datetime.now()
    payload = {
        "date": now.isoformat(timespec="minutes"),
        "filtres": filters,
        "donnees": _compact(data),
    }

    # Graphiques Matplotlib générés à partir des mêmes données (indépendant du LLM).
    try:
        charts = build_report_charts(data)
    except Exception:
        charts = []

    try:
        from openai import OpenAI
        client = OpenAI(api_key=api_key, base_url=base_url)
        completion = client.chat.completions.create(
            model=model,
            max_tokens=4096,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": "Génère le rapport à partir de ces données :\n\n"
                                            + json.dumps(payload, ensure_ascii=False, default=str)},
            ],
        )
        markdown = completion.choices[0].message.content or ""
    except Exception as exc:
        return jsonify({
            "error": "llm",
            "message": "Échec de la génération IA.",
            "detail": str(exc),
        }), 502

    if not markdown.strip():
        return jsonify({"error": "llm", "message": "Réponse IA vide."}), 502

    return jsonify({
        "markdown": markdown,
        "charts": charts,
        "filename": f"rapport_tunisair_{now:%Y%m%d_%H%M}.md",
        "filtres": filters,
    })
