import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'
import type { DashboardData } from '@/types/api'
import ChartCard from '@/components/charts/ChartCard'
import KpiCard from '@/components/KpiCard'
import { fmtNumber, fmtPct, fmtShort, monthLabel } from '@/lib/format'
import { Users, BarChart2, Plane, TrendingUp } from 'lucide-react'

interface Props { data: DashboardData; loading?: boolean }

const tooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white border border-stone-200 rounded-xl shadow-card-md p-3 text-xs">
      <p className="font-semibold text-stone-700 mb-2">{label}</p>
      {payload.map((p: any) => (
        <div key={p.name} className="flex items-center gap-2 mb-1">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          <span className="text-stone-500">{p.name}:</span>
          <span className="font-medium text-stone-800 tabnum">{typeof p.value === 'number' && p.value < 2 ? fmtPct(p.value / 100) : fmtShort(p.value)}</span>
        </div>
      ))}
    </div>
  )
}

export default function Traffic({ data, loading }: Props) {
  const s = data.summary

  const byYear = (data.byYear ?? []).map(r => ({
    year: String(r.AnneeSource),
    passagers: r.totalPassagers ?? 0,
    vols: r.nbVols ?? 0,
    lf: ((r.loadFactor ?? 0) * 100),
  }))

  const monthly = (data.monthly ?? []).map(r => ({
    mois: monthLabel(r.mois),
    passagers: r.totalPassagers ?? 0,
    lf: ((r.loadFactor ?? 0) * 100),
    year: r.AnneeSource,
  }))

  // Group monthly by AnneeSource for multi-line chart
  const years = [...new Set(data.monthly?.map(r => r.AnneeSource) ?? [])]
  const months = [...new Set(data.monthly?.map(r => r.Mois) ?? [])].sort((a, b) => a - b)
  const monthNames = ['Jan','Fév','Mar','Avr','Mai','Jun','Jul','Aoû','Sep','Oct','Nov','Déc']

  const byMonthPivot = months.map(m => {
    const row: Record<string, number | string> = { mois: monthNames[(m - 1) % 12] }
    for (const y of years) {
      const found = data.monthly?.find(r => r.Mois === m && r.AnneeSource === y)
      row[String(y)] = found?.totalPassagers ?? 0
    }
    return row
  })

  const yearColors = ['#CC1417', '#2563EB', '#16A34A', '#D97706', '#7C3AED']

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <KpiCard label="Vols" icon={Plane} value={fmtNumber(s.nbVols)} color="default" loading={loading} />
        <KpiCard label="Passagers" icon={Users} value={fmtShort(s.totalPassagers)} sub="embarqués" color="blue" loading={loading} />
        <KpiCard label="Capacité" icon={TrendingUp} value={fmtShort(s.totalCapacite)} sub="sièges" color="default" loading={loading} />
        <KpiCard
          label="Load Factor" icon={BarChart2}
          value={fmtPct(s.loadFactor)}
          color={s.loadFactor != null && s.loadFactor >= 0.75 ? 'green' : 'amber'}
          loading={loading}
        />
      </div>

      <ChartCard title="Trafic Mensuel Comparatif" subtitle="par année source" height={300}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={byMonthPivot}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0ede8" vertical={false} />
            <XAxis dataKey="mois" tick={{ fontSize: 11, fill: '#78716C' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: '#78716C' }} axisLine={false} tickLine={false} tickFormatter={v => fmtShort(v)} width={50} />
            <Tooltip content={tooltip} />
            <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, color: '#78716C' }} />
            {years.map((y, i) => (
              <Line
                key={y}
                type="monotone"
                dataKey={String(y)}
                name={String(y)}
                stroke={yearColors[i % yearColors.length]}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Passagers par Année">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byYear} barCategoryGap="32%">
              <CartesianGrid strokeDasharray="3 3" stroke="#f0ede8" vertical={false} />
              <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#78716C' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#78716C' }} axisLine={false} tickLine={false} tickFormatter={v => fmtShort(v)} width={50} />
              <Tooltip content={tooltip} />
              <Bar dataKey="passagers" name="Passagers" fill="#2563EB" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Load Factor par Année" subtitle="%">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byYear} barCategoryGap="32%">
              <CartesianGrid strokeDasharray="3 3" stroke="#f0ede8" vertical={false} />
              <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#78716C' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#78716C' }} axisLine={false} tickLine={false} tickFormatter={v => v.toFixed(0) + '%'} domain={[0, 100]} width={40} />
              <Tooltip content={tooltip} />
              <Bar dataKey="lf" name="Load Factor %" fill="#16A34A" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  )
}
