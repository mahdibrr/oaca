import { useMutation } from '@tanstack/react-query'
import type { ActiveFilters } from '@/types/api'
import type { ReportResult } from '@/types/ml'

async function generateReport(filters: ActiveFilters): Promise<ReportResult> {
  const res = await fetch('/api/report', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(filters),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.message || `HTTP ${res.status}`)
  }
  return res.json()
}

export function downloadMarkdown(filename: string, markdown: string) {
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export function useReport() {
  // Le rapport n'est plus téléchargé automatiquement : il s'affiche dans une
  // fenêtre modale (voir ReportModal). Le téléchargement reste possible
  // manuellement via downloadMarkdown depuis la modale.
  return useMutation({
    mutationFn: (filters: ActiveFilters) => generateReport(filters),
  })
}
