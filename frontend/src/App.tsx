import { useState, useCallback } from 'react'
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query'
import Layout, { type PageId } from '@/components/Layout'
import ConnectionBanner from '@/components/ConnectionBanner'
import FilterBar from '@/components/FilterBar'
import { PageLoader } from '@/components/Spinner'
import { useDashboard } from '@/hooks/useDashboard'
import { useFilters } from '@/hooks/useFilters'
import { useAuth } from '@/hooks/useAuth'
import type { ActiveFilters } from '@/types/api'

import Login from '@/pages/Login'
import Overview from '@/pages/Overview'
import Traffic from '@/pages/Traffic'
import Finance from '@/pages/Finance'
import Slots from '@/pages/Slots'
import Destinations from '@/pages/Destinations'
import Companies from '@/pages/Companies'
import Quality from '@/pages/Quality'
import Predictions from '@/pages/Predictions'

const DEFAULT_FILTERS: ActiveFilters = { year: 'all', region: 'all', company: 'all', slot: 'all' }

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
})

function Dashboard({ session, onLogout }: { session: { name: string; email: string }; onLogout: () => void }) {
  const [page, setPage] = useState<PageId>('overview')
  const [filters, setFilters] = useState<ActiveFilters>(DEFAULT_FILTERS)
  const qc = useQueryClient()

  const { data: filtersData, isLoading: filtersLoading } = useFilters()
  const { data, isLoading, isFetching } = useDashboard(filters)

  const refresh = useCallback(() => {
    qc.invalidateQueries({ queryKey: ['dashboard'] })
    qc.invalidateQueries({ queryKey: ['filters'] })
  }, [qc])

  const handlePageChange = useCallback((p: PageId) => {
    setPage(p)
  }, [])

  return (
    <Layout
      activePage={page}
      onPageChange={handlePageChange}
      onRefresh={refresh}
      pbix={data?.pbix ?? filtersData?.pbix}
      filters={filters}
      session={session}
      onLogout={onLogout}
    >
      <ConnectionBanner pbix={data?.pbix ?? filtersData?.pbix} onRefresh={refresh} />

      <div className="mb-5">
        <FilterBar
          filters={filtersData}
          active={filters}
          onChange={setFilters}
          loading={filtersLoading}
        />
      </div>

      {page === 'predictions' ? (
        <div key={page} className="page-enter">
          <Predictions />
        </div>
      ) : isLoading ? (
        <PageLoader />
      ) : !data ? (
        <div className="flex items-center justify-center h-48 text-sm text-stone-400">
          Impossible de charger les données. Vérifiez la connexion Power BI Desktop.
        </div>
      ) : (
        <div key={page} className="page-enter">
          {page === 'overview'     && <Overview     data={data} loading={isFetching} />}
          {page === 'traffic'      && <Traffic      data={data} loading={isFetching} />}
          {page === 'finance'      && <Finance      data={data} loading={isFetching} />}
          {page === 'slots'        && <Slots        data={data} loading={isFetching} />}
          {page === 'destinations' && <Destinations data={data} loading={isFetching} />}
          {page === 'companies'    && <Companies    data={data} loading={isFetching} />}
          {page === 'quality'      && <Quality      data={data} loading={isFetching} />}
        </div>
      )}
    </Layout>
  )
}

export default function App() {
  const { session, login, signup, logout } = useAuth()

  if (!session) {
    return <Login onLogin={login} onSignup={signup} />
  }

  return (
    <QueryClientProvider client={queryClient}>
      <Dashboard session={session} onLogout={logout} />
    </QueryClientProvider>
  )
}
