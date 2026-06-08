import { cn } from '@/lib/utils'

interface Props {
  title: string
  subtitle?: string
  className?: string
  children: React.ReactNode
  height?: number | 'auto'
}

export default function ChartCard({ title, subtitle, className, children, height = 260 }: Props) {
  return (
    <div className={cn('card', className)}>
      <div className="card-header">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-stone-800">{title}</h3>
          {subtitle && <span className="text-xs text-stone-400">{subtitle}</span>}
        </div>
      </div>
      <div className="p-4" style={height !== 'auto' ? { height } : undefined}>
        {children}
      </div>
    </div>
  )
}
