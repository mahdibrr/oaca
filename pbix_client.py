from __future__ import annotations

import math
import os
import re
import threading
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path
from typing import Any

import clr


ADOMD_CANDIDATES = [
    Path(r"C:\Program Files\Microsoft.NET\ADOMD.NET\150\Microsoft.AnalysisServices.AdomdClient.dll"),
    Path(r"C:\Program Files\Microsoft SQL Server Management Studio 22\Release\Common7\IDE\Microsoft.AnalysisServices.AdomdClient.dll"),
    Path(r"C:\Program Files\Microsoft.NET\ADOMD.NET\100\Microsoft.AnalysisServices.AdomdClient.dll"),
]


class PBIXConnectionError(RuntimeError):
    pass


class PBIXClient:
    def __init__(self, pbix_path: Path):
        self.pbix_path = pbix_path
        self._lock = threading.RLock()
        self._adomd_loaded = False

    def _load_adomd(self) -> None:
        if self._adomd_loaded:
            return
        for candidate in ADOMD_CANDIDATES:
            if candidate.exists():
                clr.AddReference(str(candidate))
                self._adomd_loaded = True
                return
        raise PBIXConnectionError("ADOMD.NET introuvable. Installez ADOMD.NET ou SSMS.")

    def _workspace_port_files(self) -> list[Path]:
        local_app_data = Path(os.environ.get("LOCALAPPDATA", ""))
        roots = [
            local_app_data / "Microsoft" / "Power BI Desktop" / "AnalysisServicesWorkspaces",
            local_app_data / "Microsoft" / "Power BI Desktop Store App" / "AnalysisServicesWorkspaces",
        ]
        files: list[Path] = []
        for root in roots:
            if root.exists():
                files.extend(root.rglob("msmdsrv.port.txt"))
        return sorted(files, key=lambda p: p.stat().st_mtime, reverse=True)

    def _read_port(self, path: Path) -> int:
        raw = path.read_bytes()
        text = raw.decode("utf-16-le", errors="ignore")
        digits = "".join(re.findall(r"\d+", text))
        if not digits:
            text = raw.decode("utf-8", errors="ignore")
            digits = "".join(re.findall(r"\d+", text))
        if not digits:
            raise PBIXConnectionError(f"Port Power BI illisible: {path}")
        return int(digits)

    def workspace(self) -> dict[str, Any]:
        port_files = self._workspace_port_files()
        if not port_files:
            raise PBIXConnectionError("Aucun workspace Power BI local detecte. Ouvrez le PBIX dans Power BI Desktop.")
        port_file = port_files[0]
        port = self._read_port(port_file)
        return {"port": port, "portFile": str(port_file), "workspace": str(port_file.parents[1])}

    def _connect(self, include_catalog: bool = True):
        self._load_adomd()
        from Microsoft.AnalysisServices.AdomdClient import AdomdConnection

        info = self.workspace()
        base = f"Data Source=localhost:{info['port']}"
        if include_catalog:
            catalog = self.catalog()
            base += f";Initial Catalog={catalog}"
        conn = AdomdConnection(base)
        conn.Open()
        return conn

    def catalog(self) -> str:
        self._load_adomd()
        from Microsoft.AnalysisServices.AdomdClient import AdomdConnection

        info = self.workspace()
        conn = AdomdConnection(f"Data Source=localhost:{info['port']}")
        conn.Open()
        try:
            dataset = conn.GetSchemaDataSet("DBSCHEMA_CATALOGS", None)
            table = dataset.Tables[0]
            if table.Rows.Count == 0:
                raise PBIXConnectionError("Aucun catalogue Power BI detecte.")
            return str(table.Rows[0]["CATALOG_NAME"])
        finally:
            conn.Close()

    def status(self) -> dict[str, Any]:
        try:
            info = self.workspace()
            catalog = self.catalog()
            tables = self.tables()
            return {
                "connected": True,
                "path": str(self.pbix_path),
                "exists": self.pbix_path.exists(),
                "size": self.pbix_path.stat().st_size if self.pbix_path.exists() else 0,
                "modified": datetime.fromtimestamp(self.pbix_path.stat().st_mtime).isoformat(timespec="minutes")
                if self.pbix_path.exists()
                else None,
                "port": info["port"],
                "portFile": info["portFile"],
                "workspace": info["workspace"],
                "catalog": catalog,
                "source": "PBIX local ouvert via Power BI Desktop",
                "tables": tables,
            }
        except Exception as exc:
            return {
                "connected": False,
                "path": str(self.pbix_path),
                "exists": self.pbix_path.exists(),
                "error": str(exc),
                "source": "PBIX non connecte",
            }

    def tables(self) -> list[str]:
        with self._lock:
            conn = self._connect(include_catalog=True)
            try:
                cmd = conn.CreateCommand()
                cmd.CommandText = "SELECT [Name], [IsHidden] FROM $SYSTEM.TMSCHEMA_TABLES ORDER BY [Name]"
                reader = cmd.ExecuteReader()
                names: list[str] = []
                try:
                    while reader.Read():
                        hidden = bool(reader.GetValue(1))
                        if not hidden:
                            names.append(str(reader.GetValue(0)))
                finally:
                    reader.Close()
                return names
            finally:
                conn.Close()

    def query(self, dax: str) -> list[dict[str, Any]]:
        with self._lock:
            conn = self._connect(include_catalog=True)
            try:
                cmd = conn.CreateCommand()
                cmd.CommandText = dax
                reader = cmd.ExecuteReader()
                try:
                    columns = [clean_column(reader.GetName(i)) for i in range(reader.FieldCount)]
                    results: list[dict[str, Any]] = []
                    while reader.Read():
                        item = {}
                        for i, column in enumerate(columns):
                            item[column] = normalize_value(reader.GetValue(i))
                        results.append(item)
                    return results
                finally:
                    reader.Close()
            finally:
                conn.Close()


def clean_column(name: str) -> str:
    name = name.strip()
    if name.startswith("[") and name.endswith("]"):
        return name[1:-1]
    if "[" in name and name.endswith("]"):
        return name.split("[", 1)[1][:-1]
    return name


def normalize_value(v: Any) -> Any:
    if v is None:
        return None
    if isinstance(v, Decimal):
        return float(v)
    if isinstance(v, (datetime, date)):
        return v.isoformat()
    if hasattr(v, "ToString") and v.GetType().FullName in {"System.Decimal", "System.Double", "System.Single"}:
        out = float(v.ToString())
        return None if math.isnan(out) else out
    if hasattr(v, "ToString") and v.GetType().FullName in {"System.Int16", "System.Int32", "System.Int64"}:
        return int(v.ToString())
    if hasattr(v, "ToString"):
        text = v.ToString()
        if text == "":
            return None
        return text
    return v


def dax_string(text: str) -> str:
    return '"' + text.replace('"', '""') + '"'


def fact_filters(args: dict[str, str]) -> list[str]:
    filters: list[str] = []
    year = args.get("year", "all")
    region = args.get("region", "all")
    company = args.get("company", "all")
    slot = args.get("slot", "all")
    if year and year != "all":
        filters.append(f"TREATAS({{{int(year)}}}, 'vw_PBI_FaitsVols'[AnneeSource])")
    if region and region != "all":
        filters.append(f"TREATAS({{{dax_string(region)}}}, 'vw_PBI_FaitsVols'[Region])")
    if company and company != "all":
        filters.append(f"TREATAS({{{dax_string(company)}}}, 'vw_PBI_FaitsVols'[Compagnie])")
    if slot and slot != "all":
        filters.append(f"TREATAS({{{dax_string(slot)}}}, 'vw_PBI_FaitsVols'[CodePlage])")
    return filters


def quality_filters(args: dict[str, str], table: str) -> list[str]:
    year = args.get("year", "all")
    if year and year != "all":
        return [f"TREATAS({{{int(year)}}}, '{table}'[AnneeSource])"]
    return []


def filter_args(filters: list[str]) -> str:
    return ",\n        " + ",\n        ".join(filters) if filters else ""

