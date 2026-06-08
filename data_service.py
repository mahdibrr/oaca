"""Service de données partagé : connexion PBIX + collecte du tableau de bord.

Centralisé ici pour être réutilisé par app.py (dashboard) et report.py (rapport IA).
"""
from __future__ import annotations

from pathlib import Path
from typing import Any

from pbix_client import PBIXClient, fact_filters, filter_args, quality_filters

ROOT = Path(__file__).resolve().parents[1]
PBIX_PATH = ROOT / "powerbi" / "analyse opérationelle.pbix"

pbix_client = PBIXClient(PBIX_PATH)


def first_row(dax: str) -> dict[str, Any]:
    data = pbix_client.query(dax)
    return data[0] if data else {}


def collect_dashboard_data(args: dict[str, str]) -> dict[str, Any]:
    """Exécute les requêtes DAX du tableau de bord et renvoie les données agrégées."""
    filters_dax = fact_filters(args)
    filters_text = filter_args(filters_dax)
    year_filter_text = filter_args(quality_filters(args, "vw_PBI_QualiteDonnees"))
    tunisair_filter_text = filter_args(quality_filters(args, "vw_PBI_TunisairVsConcurrent"))

    summary = first_row(
        f"""
        EVALUATE
        CALCULATETABLE(
            ROW(
                "nbVols", COUNTROWS('vw_PBI_FaitsVols'),
                "totalPassagers", SUM('vw_PBI_FaitsVols'[PassagersEmbarques]),
                "totalCapacite", SUM('vw_PBI_FaitsVols'[CapaciteSieges]),
                "loadFactor", DIVIDE(SUM('vw_PBI_FaitsVols'[PassagersEmbarques]), SUM('vw_PBI_FaitsVols'[CapaciteSieges])),
                "tauxNoshow", DIVIDE(
                    SUM('vw_PBI_FaitsVols'[Noshow]),
                    SUM('vw_PBI_FaitsVols'[PassagersEmbarques]) + SUM('vw_PBI_FaitsVols'[Noshow])
                ),
                "chiffreAffaires", SUM('vw_PBI_FaitsVols'[ChiffreAffairesTND]),
                "caParVol", DIVIDE(SUM('vw_PBI_FaitsVols'[ChiffreAffairesTND]), COUNTROWS('vw_PBI_FaitsVols')),
                "prixMoyen", DIVIDE(SUM('vw_PBI_FaitsVols'[ChiffreAffairesTND]), SUM('vw_PBI_FaitsVols'[PassagersEmbarques])),
                "recetteManqueAGagner", SUM('vw_PBI_FaitsVols'[RecetteManqueAGagner]),
                "surchargeFuel", SUM('vw_PBI_FaitsVols'[RecetteSurchargeFuel]),
                "partTunisair",
                    DIVIDE(
                        CALCULATE(SUM('vw_PBI_FaitsVols'[PassagersEmbarques]), 'vw_PBI_FaitsVols'[Compagnie] = "TUNISAIR"),
                        SUM('vw_PBI_FaitsVols'[PassagersEmbarques])
                    )
            )
            {filters_text}
        )
        """
    )

    by_year = pbix_client.query(
        f"""
        EVALUATE
        SUMMARIZECOLUMNS(
            'vw_PBI_FaitsVols'[AnneeSource]
            {filters_text},
            "nbVols", COUNTROWS('vw_PBI_FaitsVols'),
            "totalPassagers", SUM('vw_PBI_FaitsVols'[PassagersEmbarques]),
            "chiffreAffaires", SUM('vw_PBI_FaitsVols'[ChiffreAffairesTND]),
            "loadFactor", DIVIDE(SUM('vw_PBI_FaitsVols'[PassagersEmbarques]), SUM('vw_PBI_FaitsVols'[CapaciteSieges]))
        )
        ORDER BY 'vw_PBI_FaitsVols'[AnneeSource]
        """
    )

    monthly = pbix_client.query(
        f"""
        EVALUATE
        SUMMARIZECOLUMNS(
            'vw_PBI_FaitsVols'[AnneeSource],
            'vw_PBI_FaitsVols'[Annee],
            'vw_PBI_FaitsVols'[Mois]
            {filters_text},
            "totalPassagers", SUM('vw_PBI_FaitsVols'[PassagersEmbarques]),
            "chiffreAffaires", SUM('vw_PBI_FaitsVols'[ChiffreAffairesTND]),
            "loadFactor", DIVIDE(SUM('vw_PBI_FaitsVols'[PassagersEmbarques]), SUM('vw_PBI_FaitsVols'[CapaciteSieges]))
        )
        ORDER BY 'vw_PBI_FaitsVols'[Annee], 'vw_PBI_FaitsVols'[Mois], 'vw_PBI_FaitsVols'[AnneeSource]
        """
    )
    for row in monthly:
        row["mois"] = f"{int(row.get('Annee', 0)):04d}-{int(row.get('Mois', 0)):02d}"

    slots = pbix_client.query(
        f"""
        EVALUATE
        SUMMARIZECOLUMNS(
            'vw_PBI_FaitsVols'[CodePlage],
            'vw_PBI_FaitsVols'[PlageHoraire]
            {filters_text},
            "nbVols", COUNTROWS('vw_PBI_FaitsVols'),
            "totalPassagers", SUM('vw_PBI_FaitsVols'[PassagersEmbarques]),
            "chiffreAffaires", SUM('vw_PBI_FaitsVols'[ChiffreAffairesTND]),
            "loadFactor", DIVIDE(SUM('vw_PBI_FaitsVols'[PassagersEmbarques]), SUM('vw_PBI_FaitsVols'[CapaciteSieges]))
        )
        ORDER BY 'vw_PBI_FaitsVols'[CodePlage]
        """
    )

    destinations = pbix_client.query(
        f"""
        EVALUATE
        TOPN(
            10,
            SUMMARIZECOLUMNS(
                'vw_PBI_FaitsVols'[Destination],
                'vw_PBI_FaitsVols'[Region]
                {filters_text},
                "totalPassagers", SUM('vw_PBI_FaitsVols'[PassagersEmbarques]),
                "chiffreAffaires", SUM('vw_PBI_FaitsVols'[ChiffreAffairesTND]),
                "loadFactor", DIVIDE(SUM('vw_PBI_FaitsVols'[PassagersEmbarques]), SUM('vw_PBI_FaitsVols'[CapaciteSieges])),
                "tauxNoshow", DIVIDE(
                    SUM('vw_PBI_FaitsVols'[Noshow]),
                    SUM('vw_PBI_FaitsVols'[PassagersEmbarques]) + SUM('vw_PBI_FaitsVols'[Noshow])
                )
            ),
            [chiffreAffaires], DESC
        )
        ORDER BY [chiffreAffaires] DESC
        """
    )

    companies = pbix_client.query(
        f"""
        EVALUATE
        TOPN(
            10,
            SUMMARIZECOLUMNS(
                'vw_PBI_FaitsVols'[Compagnie]
                {filters_text},
                "totalPassagers", SUM('vw_PBI_FaitsVols'[PassagersEmbarques]),
                "chiffreAffaires", SUM('vw_PBI_FaitsVols'[ChiffreAffairesTND]),
                "loadFactor", DIVIDE(SUM('vw_PBI_FaitsVols'[PassagersEmbarques]), SUM('vw_PBI_FaitsVols'[CapaciteSieges])),
                "tauxNoshow", DIVIDE(
                    SUM('vw_PBI_FaitsVols'[Noshow]),
                    SUM('vw_PBI_FaitsVols'[PassagersEmbarques]) + SUM('vw_PBI_FaitsVols'[Noshow])
                )
            ),
            [totalPassagers], DESC
        )
        ORDER BY [totalPassagers] DESC
        """
    )

    quality = pbix_client.query(
        f"""
        EVALUATE
        SUMMARIZECOLUMNS(
            'vw_PBI_QualiteDonnees'[RaisonErreur]
            {year_filter_text},
            "nbErreurs", SUM('vw_PBI_QualiteDonnees'[NbErreurs])
        )
        ORDER BY [nbErreurs] DESC
        """
    )

    tunisair_vs = pbix_client.query(
        f"""
        EVALUATE
        TOPN(
            12,
            SUMMARIZECOLUMNS(
                'vw_PBI_TunisairVsConcurrent'[Destination]
                {tunisair_filter_text},
                "tauxTunisair", AVERAGE('vw_PBI_TunisairVsConcurrent'[TauxTunisair]),
                "tauxConcurrent", AVERAGE('vw_PBI_TunisairVsConcurrent'[TauxConcurrent]),
                "ecart", AVERAGE('vw_PBI_TunisairVsConcurrent'[EcartTauxRemplissage]),
                "meilleurConcurrent", MAX('vw_PBI_TunisairVsConcurrent'[MeilleurConcurrent])
            ),
            [ecart], ASC
        )
        ORDER BY [ecart] ASC
        """
    )

    return {
        "source": "PBIX",
        "pbix": pbix_client.status(),
        "summary": summary,
        "byYear": by_year,
        "monthly": monthly,
        "slots": slots,
        "destinations": destinations,
        "companies": companies,
        "quality": quality,
        "tunisairVs": tunisair_vs,
    }
