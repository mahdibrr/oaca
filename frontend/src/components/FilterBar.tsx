import { Filter } from 'lucide-react'
import type { FiltersData, ActiveFilters } from '@/types/api'
import { cn } from '@/lib/utils'

interface Props {
  filters?: FiltersData
  active: ActiveFilters
  onChange: (f: ActiveFilters) => void
  loading?: boolean
}

function Select({
  label, value, onChange, options, loading,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
  loading?: boolean
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-2xs font-semibold text-stone-500 uppercase tracking-wider">{label}</label>
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        disabled={loading}
        className={cn(
          'h-8 rounded-lg border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-700',
          'focus:outline-none focus:ring-2 focus:ring-tu-red/20 focus:border-tu-red/40',
          'disabled:opacity-50 disabled:cursor-not-allowed transition-colors min-w-[130px]',
        )}
      >
        <option value="all">Tous</option>
        {options.map(o => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  )
}

export default function FilterBar({ filters, active, onChange, loading }: Props) {
  const years = filters?.years?.map(y => ({ value: String(y.value), label: String(y.value) })) ?? []
  const regions = filters?.regions?.map(r => ({ value: String(r.value), label: String(r.value) })) ?? []
  const companies = filters?.companies?.map(c => ({ value: String(c.value), label: String(c.value) })) ?? []
  const slots = filters?.slots?.map(s => ({ value: String(s.value), label: s.label ?? String(s.value) })) ?? []

  const isFiltered = active.year !== 'all' || active.region !== 'all' || active.company !== 'all' || active.slot !== 'all'

  return (
    <div className="flex items-end gap-4 flex-wrap">
      <div className="flex items-center gap-1.5 text-xs font-medium text-stone-500 pb-1.5">
        <Filter className="h-3.5 w-3.5" />
        Filtres
      </div>
      <Select
        label="Année"
        value={active.year}
        onChange={v => onChange({ ...active, year: v })}
        options={years}
        loading={loading}
      />
      <Select
        label="Région"
        value={active.region}
        onChange={v => onChange({ ...active, region: v })}
        options={regions}
        loading={loading}
      />
      <Select
        label="Compagnie"
        value={active.company}
        onChange={v => onChange({ ...active, company: v })}
        options={companies}
        loading={loading}
      />
      <Select
        label="Créneau"
        value={active.slot}
        onChange={v => onChange({ ...active, slot: v })}
        options={slots}
        loading={loading}
      />
      {isFiltered && (
        <button
          onClick={() => onChange({ year: 'all', region: 'all', company: 'all', slot: 'all' })}
          className="pb-1.5 text-xs text-tu-red font-medium hover:underline"
        >
          Réinitialiser
        </button>
      )}
    </div>
  )
}
