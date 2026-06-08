import { AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react'
import type { PbixStatus } from '@/types/api'

interface Props {
  pbix?: PbixStatus
  onRefresh?: () => void
}

export default function ConnectionBanner({ pbix, onRefresh }: Props) {
  if (!pbix) return null
  if (pbix.connected) return null

  return (
    <div className="flex items-start gap-3 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 mb-5">
      <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-amber-800">Power BI Desktop non connecté</p>
        <p className="text-xs text-amber-700 mt-0.5">
          Ouvrez <span className="font-medium">analyse opérationelle.pbix</span> dans Power BI Desktop puis rechargez.
        </p>
        {pbix.error && (
          <p className="text-2xs text-amber-600 mt-1 font-mono truncate">{pbix.error}</p>
        )}
      </div>
      {onRefresh && (
        <button
          onClick={onRefresh}
          className="shrink-0 flex items-center gap-1.5 text-xs font-medium text-amber-700 hover:text-amber-900 transition-colors"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Recharger
        </button>
      )}
    </div>
  )
}

export function StatusDot({ pbix }: { pbix?: PbixStatus }) {
  if (!pbix) return <span className="h-2 w-2 rounded-full bg-stone-300 inline-block" />
  return pbix.connected ? (
    <span className="flex items-center gap-1.5 text-xs text-green-700 font-medium">
      <CheckCircle2 className="h-3.5 w-3.5" />
      Connecté
    </span>
  ) : (
    <span className="flex items-center gap-1.5 text-xs text-amber-600 font-medium">
      <AlertTriangle className="h-3.5 w-3.5" />
      Déconnecté
    </span>
  )
}
