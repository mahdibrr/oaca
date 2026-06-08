import { useQuery } from '@tanstack/react-query'
import type { FiltersData } from '@/types/api'

async function fetchFilters(): Promise<FiltersData> {
  const res = await fetch('/api/filters')
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

export function useFilters() {
  return useQuery({
    queryKey: ['filters'],
    queryFn: fetchFilters,
    staleTime: 60_000,
    retry: 1,
  })
}
