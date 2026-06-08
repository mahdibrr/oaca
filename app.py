from __future__ import annotations

import json
from pathlib import Path

from flask import Flask, abort, jsonify, render_template, request, send_from_directory

from data_service import collect_dashboard_data, pbix_client
from ml_api import ml_api
from report import report_api

FRONTEND_DIST = Path(__file__).parent / "static" / "dist"

app = Flask(__name__, static_folder="static")
app.register_blueprint(ml_api)
app.register_blueprint(report_api)


def error_response(exc: Exception, status: int = 503):
    return (
        jsonify(
            {
                "connected": False,
                "message": "PBIX non connecté. Ouvre analyse opérationelle.pbix dans Power BI Desktop puis recharge la page.",
                "error": str(exc),
                "pbix": pbix_client.status(),
            }
        ),
        status,
    )


def dax_args() -> dict[str, str]:
    return {
        "year": request.args.get("year", "all").strip(),
        "region": request.args.get("region", "all").strip(),
        "company": request.args.get("company", "all").strip(),
        "slot": request.args.get("slot", "all").strip(),
    }


# ── SPA routes ──────────────────────────────────────────────────────────────

@app.get("/")
def index():
    dist_index = FRONTEND_DIST / "index.html"
    if dist_index.exists():
        return send_from_directory(FRONTEND_DIST, "index.html")
    return render_template("index.html", pbix_info=json.dumps(pbix_client.status(), ensure_ascii=False))


@app.get("/assets/<path:filename>")
def spa_assets(filename: str):
    return send_from_directory(FRONTEND_DIST / "assets", filename)


@app.get("/<path:filename>")
def spa_root_files(filename: str):
    """Sert les fichiers à la racine du build (logo, favicon, etc.)."""
    target = FRONTEND_DIST / filename
    if target.is_file():
        return send_from_directory(FRONTEND_DIST, filename)
    abort(404)


# ── API ──────────────────────────────────────────────────────────────────────

@app.get("/api/filters")
def filters():
    try:
        years = pbix_client.query(
            """
            EVALUATE
            SELECTCOLUMNS(
                VALUES('vw_PBI_FaitsVols'[AnneeSource]),
                "value", 'vw_PBI_FaitsVols'[AnneeSource]
            )
            ORDER BY [value]
            """
        )
        regions = pbix_client.query(
            """
            EVALUATE
            SELECTCOLUMNS(
                VALUES('vw_PBI_FaitsVols'[Region]),
                "value", 'vw_PBI_FaitsVols'[Region]
            )
            ORDER BY [value]
            """
        )
        companies = pbix_client.query(
            """
            EVALUATE
            SELECTCOLUMNS(
                VALUES('vw_PBI_FaitsVols'[Compagnie]),
                "value", 'vw_PBI_FaitsVols'[Compagnie]
            )
            ORDER BY [value]
            """
        )
        slots = pbix_client.query(
            """
            EVALUATE
            SELECTCOLUMNS(
                SUMMARIZE(
                    'vw_PBI_FaitsVols',
                    'vw_PBI_FaitsVols'[CodePlage],
                    'vw_PBI_FaitsVols'[PlageHoraire]
                ),
                "value", 'vw_PBI_FaitsVols'[CodePlage],
                "label", 'vw_PBI_FaitsVols'[PlageHoraire]
            )
            ORDER BY [value]
            """
        )
        return jsonify(
            {
                "source": "PBIX",
                "pbix": pbix_client.status(),
                "years": years,
                "regions": regions,
                "companies": companies,
                "slots": slots,
            }
        )
    except Exception as exc:
        return error_response(exc)


@app.get("/api/dashboard")
def dashboard():
    try:
        return jsonify(collect_dashboard_data(dax_args()))
    except Exception as exc:
        return error_response(exc)


@app.get("/api/pbix")
def pbix():
    return jsonify(pbix_client.status())


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5050, debug=False)
