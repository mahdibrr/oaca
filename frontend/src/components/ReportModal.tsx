import { useEffect } from 'react'
import { X, FileText, Download, Loader2, AlertCircle, BarChart3 } from 'lucide-react'
import Markdown from './Markdown'
import { downloadMarkdown } from '@/hooks/useReport'
import type { ReportResult } from '@/types/ml'

interface ReportModalProps {
  open: boolean
  loading: boolean
  error?: string | null
  data?: ReportResult
  onClose: () => void
}

const FILTER_LABELS: Record<string, string> = {
  year: 'Année', region: 'Région', company: 'Compagnie', slot: 'Créneau',
}

export default function ReportModal({ open, loading, error, data, onClose }: ReportModalProps) {
  // Fermeture au clavier (Échap)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const activeFilters = data
    ? Object.entries(data.filtres).filter(([, v]) => v && v !== 'all')
    : []

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        {/* En-tête */}
        <div className="flex items-center gap-3 border-b border-stone-200 bg-gradient-to-r from-tu-red to-tu-dark px-5 py-4 text-white">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15">
            <FileText className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold">Rapport d'analyse IA</h2>
            <p className="text-2xs text-white/70">
              {loading ? 'Génération en cours…' : 'Tunisair Analytics'}
            </p>
          </div>
          {data && (
            <button
              onClick={() => downloadMarkdown(data.filename, data.markdown)}
              title="Télécharger en .md"
              className="flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-white/25"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Télécharger</span>
            </button>
          )}
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 transition-colors hover:bg-white/15"
            aria-label="Fermer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Filtres actifs */}
        {activeFilters.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-stone-100 bg-stone-50 px-5 py-2.5">
            <span className="text-2xs font-medium uppercase tracking-wide text-stone-400">Filtres :</span>
            {activeFilters.map(([k, v]) => (
              <span key={k} className="rounded-full bg-white px-2 py-0.5 text-2xs font-medium text-stone-600 ring-1 ring-stone-200">
                {FILTER_LABELS[k] ?? k} : {v}
              </span>
            ))}
          </div>
        )}

        {/* Corps */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {loading && (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-stone-400">
              <Loader2 className="h-7 w-7 animate-spin text-tu-red" />
              <p className="text-sm">L'IA analyse les données filtrées…</p>
              <p className="text-2xs">Cela peut prendre quelques secondes.</p>
            </div>
          )}

          {!loading && error && (
            <div className="flex items-start gap-2.5 rounded-xl bg-tu-pale px-4 py-3 text-sm text-tu-red">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium">Échec de la génération du rapport</p>
                <p className="mt-0.5 text-xs text-tu-red/80">{error}</p>
              </div>
            </div>
          )}

          {!loading && !error && data && (
            <>
              {/* Graphiques Matplotlib */}
              {data.charts?.length > 0 && (
                <div className="mb-6">
                  <div className="mb-3 flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-wide text-stone-400">
                    <BarChart3 className="h-3.5 w-3.5" />
                    Visualisations
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {data.charts.map((c, i) => (
                      <figure
                        key={i}
                        className="overflow-hidden rounded-xl border border-stone-200 bg-white p-2 shadow-sm"
                      >
                        <img src={c.image} alt={c.title} className="w-full" loading="lazy" />
                      </figure>
                    ))}
                  </div>
                </div>
              )}

              <Markdown source={data.markdown} />
            </>
          )}
        </div>
      </div>
    </div>
  )
}
