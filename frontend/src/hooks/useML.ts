import { useMutation, useQuery } from '@tanstack/react-query'
import type {
  AnomaliesResult, ClustersResult, CompetitivenessResult, FlightProfile,
  LoadFactorPrediction, MlOptions, MlStatus, NoShowPrediction, WhatIfResult,
} from '@/types/ml'

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.message || `HTTP ${res.status}`)
  }
  return res.json()
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.message || `HTTP ${res.status}`)
  }
  return res.json()
}

export function useMlStatus() {
  return useQuery({ queryKey: ['ml', 'status'], queryFn: () => getJson<MlStatus>('/api/ml/status') })
}

export function useMlOptions(enabled = true) {
  return useQuery({
    queryKey: ['ml', 'options'],
    queryFn: () => getJson<MlOptions>('/api/ml/options'),
    enabled,
    staleTime: Infinity,
  })
}

export function useClusters(enabled = true) {
  return useQuery({
    queryKey: ['ml', 'clusters'],
    queryFn: () => getJson<ClustersResult>('/api/ml/clusters'),
    enabled,
  })
}

export function useAnomalies(enabled = true) {
  return useQuery({
    queryKey: ['ml', 'anomalies'],
    queryFn: () => getJson<AnomaliesResult>('/api/ml/anomalies'),
    enabled,
  })
}

export function useCompetitiveness(enabled = true) {
  return useQuery({
    queryKey: ['ml', 'competitiveness'],
    queryFn: () => getJson<CompetitivenessResult>('/api/ml/competitiveness'),
    enabled,
  })
}

export function useLoadFactorPredict() {
  return useMutation({
    mutationFn: (p: FlightProfile) => postJson<LoadFactorPrediction>('/api/ml/predict/loadfactor', p),
  })
}

export function useNoShowPredict() {
  return useMutation({
    mutationFn: (p: FlightProfile) => postJson<NoShowPrediction>('/api/ml/predict/noshow', p),
  })
}

export function useWhatIfPrice() {
  return useMutation({
    mutationFn: (p: { destination: string; deltaEcartTarifaire: number }) =>
      postJson<WhatIfResult>('/api/ml/whatif/price', p),
  })
}
