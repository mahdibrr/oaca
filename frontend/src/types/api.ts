export interface PbixStatus {
  connected: boolean
  path?: string
  exists?: boolean
  port?: number
  catalog?: string
  tables?: string[]
  error?: string
}

export interface Summary {
  nbVols?: number
  totalPassagers?: number
  totalCapacite?: number
  loadFactor?: number
  tauxNoshow?: number
  chiffreAffaires?: number
  caParVol?: number
  prixMoyen?: number
  recetteManqueAGagner?: number
  surchargeFuel?: number
  partTunisair?: number
}

export interface YearRow {
  AnneeSource: number
  nbVols?: number
  totalPassagers?: number
  chiffreAffaires?: number
  loadFactor?: number
}

export interface MonthRow {
  AnneeSource: number
  Annee: number
  Mois: number
  mois: string
  totalPassagers?: number
  chiffreAffaires?: number
  loadFactor?: number
}

export interface SlotRow {
  CodePlage: string
  PlageHoraire: string
  nbVols?: number
  totalPassagers?: number
  chiffreAffaires?: number
  loadFactor?: number
}

export interface DestinationRow {
  Destination: string
  Region: string
  totalPassagers?: number
  chiffreAffaires?: number
  loadFactor?: number
  tauxNoshow?: number
}

export interface CompanyRow {
  Compagnie: string
  totalPassagers?: number
  chiffreAffaires?: number
  loadFactor?: number
  tauxNoshow?: number
}

export interface QualityRow {
  RaisonErreur: string
  nbErreurs?: number
}

export interface TunisairVsRow {
  Destination: string
  tauxTunisair?: number
  tauxConcurrent?: number
  ecart?: number
  meilleurConcurrent?: string
}

export interface DashboardData {
  source: string
  pbix: PbixStatus
  summary: Summary
  byYear: YearRow[]
  monthly: MonthRow[]
  slots: SlotRow[]
  destinations: DestinationRow[]
  companies: CompanyRow[]
  quality: QualityRow[]
  tunisairVs: TunisairVsRow[]
}

export interface FilterOption {
  value: string | number
  label?: string
}

export interface FiltersData {
  years: FilterOption[]
  regions: FilterOption[]
  companies: FilterOption[]
  slots: FilterOption[]
  pbix: PbixStatus
}

export interface ActiveFilters {
  year: string
  region: string
  company: string
  slot: string
}
