export interface MlModelMeta {
  exists: boolean
  trained_at?: string
  metrics?: Record<string, number | string>
}

export interface MlStatus {
  trained: boolean
  models: Record<string, MlModelMeta>
}

export interface SlotOption {
  value: string
  label: string
}

export interface MlOptions {
  destinations: string[]
  priceDestinations: string[]
  companies: string[]
  slots: SlotOption[]
  months: number[]
  years: number[]
}

export interface ClusterProfile {
  id: number
  label: string
  size: number
  loadFactor: number
  noShow: number
  caParVol: number
  partTunisair: number
  yoyGrowth: number
}

export interface ClusterDest {
  destination: string
  cluster: number
  nbVols: number
  loadFactor: number
  noShow: number
  caParVol: number
  partTunisair: number
  yoyGrowth: number
}

export interface ClustersResult {
  k: number
  silhouette: number
  clusters: ClusterProfile[]
  destinations: ClusterDest[]
  overall: Record<string, number>
}

export interface Anomaly {
  destination: string
  compagnie: string
  region: string
  nbVols: number
  score: number
  reason: string
  metrics: { caParVol: number; loadFactor: number; noShow: number; prixMoyen: number }
  deviations: Record<string, number>
}

export interface AnomaliesResult {
  anomalies: Anomaly[]
  totalRoutes: number
  flagged: number
}

export interface FlightProfile {
  destination: string
  compagnie: string
  slot: string
  mois: number
}

export interface LoadFactorPrediction {
  loadFactor: number
  low: number
  high: number
  uncertainty: number
}

export interface NoShowPrediction {
  noShow: number
  low: number
  high: number
  overbookingConseille: number
}

export interface WhatIfBaseline {
  ecartTarifaire: number
  lfTunisair: number
  prixTunisair: number | null
  prixConcurrent: number | null
  region: string
}

export interface WhatIfResult {
  destination: string
  baseline: WhatIfBaseline
  deltaEcartTarifaire: number
  nouvelEcartTarifaire: number
  lfActuel: number
  lfPredit: number
  variationLf: number
  coef: number
  r2: number
}

export interface CompetitivenessDest {
  destination: string
  region: string
  ecartActuel: number
  ecartPrecedent: number
  evolutionYoY: number
  ecartTarifaire: number
  score: number
  classe: string
}

export interface CompetitivenessResult {
  anneeActuelle: number
  anneePrecedente: number
  destinations: CompetitivenessDest[]
  counts: Record<string, number>
}

export interface ReportChart {
  title: string
  image: string // data URI PNG (généré par Matplotlib)
}

export interface ReportResult {
  markdown: string
  charts: ReportChart[]
  filename: string
  filtres: Record<string, string>
}
