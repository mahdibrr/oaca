import { type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useEffect, useRef, useState } from 'react'

interface KpiCardProps {
  label: string
  value: string
  sub?: string
  icon?: LucideIcon
  trend?: number
  color?: 'red' | 'green' | 'blue' | 'amber' | 'purple' | 'default'
  loading?: boolean
}

const colorMap = {
  red: { icon: 'text-tu-red bg-tu-pale', accent: 'border-tu-red/20' },
  green: { icon: 'text-green-600 bg-green-50', accent: 'border-green-200' },
  blue: { icon: 'text-blue-600 bg-blue-50', accent: 'border-blue-200' },
  amber: { icon: 'text-amber-600 bg-amber-50', accent: 'border-amber-200' },
  purple: { icon: 'text-purple-600 bg-purple-50', accent: 'border-purple-200' },
  default: { icon: 'text-stone-500 bg-stone-100', accent: 'border-stone-200' },
}

function useCountUp(target: string, duration = 800) {
  const [display, setDisplay] = useState(target)
  const prev = useRef(target)

  useEffect(() => {
    if (prev.current === target) return
    prev.current = target

    const numMatch = target.match(/([\d\s,.]+)/)
    if (!numMatch) { setDisplay(target); return }

    const rawNum = parseFloat(numMatch[1].replace(/[\s ]/g, '').replace(',', '.'))
    if (isNaN(rawNum)) { setDisplay(target); return }

    const suffix = target.slice(numMatch.index! + numMatch[0].length)
    const prefix = target.slice(0, numMatch.index)
    const start = performance.now()

    const step = (now: number) => {
      const t = Math.min((now - start) / duration, 1)
      const ease = 1 - Math.pow(1 - t, 3)
      const cur = rawNum * ease
      const formatted = new Intl.NumberFormat('fr-FR', {
        maximumFractionDigits: rawNum < 10 ? 2 : 0,
      }).format(cur)
      setDisplay(prefix + formatted + suffix)
      if (t < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }, [target, duration])

  return display
}

export default function KpiCard({ label, value, sub, icon: Icon, trend, color = 'default', loading }: KpiCardProps) {
  const colors = colorMap[color]
  const displayValue = useCountUp(value)

  return (
    <div className={cn(
      'card p-5 flex flex-col gap-3 hover:shadow-card-hover transition-shadow duration-200',
      colors.accent,
    )}>
      <div className="flex items-start justify-between">
        <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider leading-none">{label}</span>
        {Icon && (
          <span className={cn('p-1.5 rounded-lg', colors.icon)}>
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>

      {loading ? (
        <div className="h-8 w-24 bg-stone-100 animate-pulse rounded-md" />
      ) : (
        <div className="kpi-value text-2xl font-bold tabnum tracking-tight text-stone-900 leading-none">
          {displayValue}
        </div>
      )}

      <div className="flex items-center gap-2">
        {sub && <span className="text-xs text-stone-500">{sub}</span>}
        {trend != null && (
          <span className={cn('text-xs font-medium tabnum', trend >= 0 ? 'text-green-600' : 'text-tu-red')}>
            {trend >= 0 ? '↑' : '↓'} {Math.abs(trend * 100).toFixed(1)}%
          </span>
        )}
      </div>
    </div>
  )
}
