import {
  LayoutDashboard,
  TrendingUp,
  DollarSign,
  Clock,
  MapPin,
  Building2,
  ShieldCheck,
  RefreshCw,
  Sparkles,
  FileText,
  LogOut,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { StatusDot } from './ConnectionBanner'
import ReportModal from './ReportModal'
import type { PbixStatus, ActiveFilters } from '@/types/api'
import { useReport } from '@/hooks/useReport'
import { useState, useEffect } from 'react'

export type PageId = 'overview' | 'traffic' | 'finance' | 'slots' | 'destinations' | 'companies' | 'quality' | 'predictions'

interface NavItem {
  id: PageId
  label: string
  icon: LucideIcon
}

const NAV: NavItem[] = [
  { id: 'overview',     label: 'Tableau de Bord',   icon: LayoutDashboard },
  { id: 'traffic',      label: 'Trafic',             icon: TrendingUp },
  { id: 'finance',      label: 'Finance',            icon: DollarSign },
  { id: 'slots',        label: 'Créneaux Horaires',  icon: Clock },
  { id: 'destinations', label: 'Destinations',       icon: MapPin },
  { id: 'companies',    label: 'Compagnies',          icon: Building2 },
  { id: 'quality',      label: 'Qualité Données',    icon: ShieldCheck },
  { id: 'predictions',  label: 'Prédictions IA',     icon: Sparkles },
]

interface LayoutProps {
  activePage: PageId
  onPageChange: (p: PageId) => void
  onRefresh: () => void
  pbix?: PbixStatus
  filters: ActiveFilters
  session: { name: string; email: string }
  onLogout: () => void
  children: React.ReactNode
}

function useClock() {
  const [time, setTime] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  return time.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

export default function Layout({ activePage, onPageChange, onRefresh, pbix, filters, session, onLogout, children }: LayoutProps) {
  const clock = useClock()
  const report = useReport()
  const [reportOpen, setReportOpen] = useState(false)

  const openReport = () => {
    setReportOpen(true)
    report.mutate(filters)
  }

  const closeReport = () => {
    setReportOpen(false)
    report.reset()
  }

  return (
    <div className="flex h-screen overflow-hidden bg-stone-100">
      {/* Sidebar */}
      <aside className="w-56 shrink-0 flex flex-col bg-white border-r border-stone-200 z-20">
        {/* Brand */}
        <div className="h-14 flex items-center px-4 border-b border-stone-200">
          <div className="flex flex-col gap-0.5">
            <img
              src="/tunisair-logo.png"
              alt="TUNISAIR"
              className="h-8 w-auto object-contain object-left"
            />
            <span className="text-2xs text-stone-400 leading-none tracking-wide">Analytics</span>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-3 px-2">
          {NAV.map(item => {
            const active = activePage === item.id
            return (
              <button
                key={item.id}
                onClick={() => onPageChange(item.id)}
                className={cn(
                  'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 mb-0.5',
                  active
                    ? 'bg-tu-red text-white shadow-sm'
                    : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900',
                )}
              >
                <item.icon className={cn('h-4 w-4 shrink-0', active ? 'text-white' : 'text-stone-400')} />
                {item.label}
              </button>
            )
          })}
        </nav>

        {/* User + status */}
        <div className="p-3 border-t border-stone-200">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-tu-pale text-xs font-semibold text-tu-red">
              {session.name.trim().charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-medium text-stone-800" title={session.name}>
                {session.name}
              </div>
              <div className="truncate text-2xs text-stone-400" title={session.email}>
                {session.email}
              </div>
            </div>
            <button
              onClick={onLogout}
              className="p-1 rounded-md text-stone-400 hover:text-tu-red hover:bg-tu-pale transition-colors"
              title="Se déconnecter"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex items-center justify-between">
            <StatusDot pbix={pbix} />
            <button
              onClick={onRefresh}
              className="p-1 rounded-md text-stone-400 hover:text-tu-red hover:bg-tu-pale transition-colors"
              title="Actualiser"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
          {pbix?.connected && (
            <div className="mt-2 text-2xs text-stone-400 truncate" title={pbix.catalog}>
              {pbix.catalog ?? 'Power BI Desktop'}
            </div>
          )}
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Topbar */}
        <header className="h-14 shrink-0 bg-white border-b border-stone-200 flex items-center px-6 gap-4 z-10">
          <div className="flex-1">
            <h1 className="text-sm font-semibold text-stone-800">
              {NAV.find(n => n.id === activePage)?.label ?? 'Tableau de Bord'}
            </h1>
            <p className="text-2xs text-stone-400 mt-0.5">
              Données Power BI Desktop en temps réel
            </p>
          </div>
          <button
            onClick={openReport}
            disabled={report.isPending}
            title="Générer un rapport IA sur les données filtrées"
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
              report.isPending
                ? 'bg-stone-100 text-stone-400'
                : 'bg-tu-red text-white hover:bg-tu-red/90',
            )}
          >
            <FileText className="h-3.5 w-3.5" />
            {report.isPending ? 'Génération…' : 'Rapport IA'}
          </button>
          <div className="text-xs font-mono text-stone-400 tabnum">{clock}</div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <div className="p-6 page-enter">
            {children}
          </div>
        </main>
      </div>

      {/* Rapport IA en fenêtre modale */}
      <ReportModal
        open={reportOpen}
        loading={report.isPending}
        error={report.isError ? String(report.error) : null}
        data={report.data}
        onClose={closeReport}
      />
    </div>
  )
}
