import { useQuery } from '@tanstack/react-query'
import type { DashboardData, ActiveFilters } from '@/types/api'

async function fetchDashboard(filters: ActiveFilters): Promise<DashboardData> {
  const params = new URLSearchParams()
  if (filters.year !== 'all') params.set('year', filters.year)
  if (filters.region !== 'all') params.set('region', filters.region)
  if (filters.company !== 'all') params.set('company', filters.company)
  if (filters.slot !== 'all') params.set('slot', filters.slot)
  const res = await fetch(`/api/dashboard?${params}`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

export function useDashboard(filters: ActiveFilters) {
  return useQuery({
    queryKey: ['dashboard', filters],
    queryFn: () => fetchDashboard(filters),
    staleTime: 30_000,
    retry: 1,
  })
}
