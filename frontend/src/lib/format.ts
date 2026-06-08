export function fmtNumber(v: number | null | undefined, decimals = 0): string {
  if (v == null || isNaN(v)) return '—'
  return new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(v)
}

export function fmtPct(v: number | null | undefined, decimals = 1): string {
  if (v == null || isNaN(v)) return '—'
  return (v * 100).toFixed(decimals) + ' %'
}

export function fmtCA(v: number | null | undefined): string {
  if (v == null || isNaN(v)) return '—'
  if (v >= 1_000_000) return (v / 1_000_000).toFixed(1) + ' M TND'
  if (v >= 1_000) return (v / 1_000).toFixed(0) + ' K TND'
  return fmtNumber(v) + ' TND'
}

export function fmtCAFull(v: number | null | undefined): string {
  if (v == null || isNaN(v)) return '—'
  return fmtNumber(v, 0) + ' TND'
}

export function fmtShort(v: number | null | undefined): string {
  if (v == null || isNaN(v)) return '—'
  if (v >= 1_000_000) return (v / 1_000_000).toFixed(2) + 'M'
  if (v >= 1_000) return (v / 1_000).toFixed(0) + 'K'
  return fmtNumber(v)
}

export function monthLabel(mois: string): string {
  const [year, month] = mois.split('-')
  const d = new Date(Number(year), Number(month) - 1, 1)
  return d.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' })
}
