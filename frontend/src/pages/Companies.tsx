import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
  PieChart, Pie,
} from 'recharts'
import type { DashboardData } from '@/types/api'
import ChartCard from '@/components/charts/ChartCard'
import KpiCard from '@/components/KpiCard'
import { fmtCA, fmtPct, fmtShort } from '@/lib/format'
import { Building2 } from 'lucide-react'

interface Props { data: DashboardData; loading?: boolean }

const RADIAN = Math.PI / 180
const renderLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent, name }: any) => {
  if (percent < 0.04) return null
  const r = innerRadius + (outerRadius - innerRadius) * 0.5
  const x = cx + r * Math.cos(-midAngle * RADIAN)
  const y = cy + r * Math.sin(-midAngle * RADIAN)
  return (
    <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize={10} fontWeight={600}>
      {name.length > 8 ? name.slice(0, 8) : name}
    </text>
  )
}

const tooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white border border-stone-200 rounded-xl shadow-card-md p-3 text-xs">
      <p className="font-semibold text-stone-700 mb-2">{label ?? payload[0].name}</p>
      {payload.map((p: any) => (
        <div key={p.name} className="flex items-center gap-2 mb-1">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color ?? p.fill }} />
          <span className="text-stone-500">{p.name}:</span>
          <span className="font-medium text-stone-800 tabnum">{fmtShort(p.value)}</span>
        </div>
      ))}
    </div>
  )
}

const COMPANY_COLORS = ['#CC1417','#2563EB','#16A34A','#D97706','#7C3AED','#0891B2','#EA580C','#4B5563']

export default function Companies({ data, loading }: Props) {
  const s = data.summary
  const companies = (data.companies ?? []).map((c, i) => ({
    ...c,
    passagers: c.totalPassagers ?? 0,
    ca: c.chiffreAffaires ?? 0,
    lf: ((c.loadFactor ?? 0) * 100),
    noshow: ((c.tauxNoshow ?? 0) * 100),
    color: c.Compagnie === 'TUNISAIR' ? '#CC1417' : COMPANY_COLORS[i % COMPANY_COLORS.length],
  }))

  const tunisair = companies.find(c => c.Compagnie === 'TUNISAIR')

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <KpiCard label="Part de Marché TUNISAIR" icon={Building2} value={fmtPct(s.partTunisair)} color="red" loading={loading} />
        {tunisair && (
          <>
            <KpiCard label="Passagers TUNISAIR" value={fmtShort(tunisair.passagers)} sub="embarqués" color="default" loading={loading} />
            <KpiCard label="Load Factor TUNISAIR" value={tunisair.lf.toFixed(1) + ' %'} color={tunisair.lf >= 75 ? 'green' : 'amber'} loading={loading} />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Top 10 Compagnies" subtitle="par passagers" height={320}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={companies} layout="vertical" margin={{ left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0ede8" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 10, fill: '#78716C' }} axisLine={false} tickLine={false} tickFormatter={v => fmtShort(v)} />
              <YAxis type="category" dataKey="Compagnie" tick={{ fontSize: 10, fill: '#78716C' }} axisLine={false} tickLine={false} width={75} />
              <Tooltip content={tooltip} />
              <Bar dataKey="passagers" name="Passagers" radius={[0, 4, 4, 0]}>
                {companies.map((c) => (
                  <Cell key={c.Compagnie} fill={c.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Part de Marché" subtitle="répartition passagers" height={320}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={companies}
                dataKey="passagers"
                nameKey="Compagnie"
                cx="50%"
                cy="50%"
                outerRadius={110}
                innerRadius={50}
                labelLine={false}
                label={renderLabel}
              >
                {companies.map((c) => (
                  <Cell key={c.Compagnie} fill={c.color} />
                ))}
              </Pie>
              <Tooltip content={tooltip} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Tunisair vs Concurrents */}
      {data.tunisairVs && data.tunisairVs.length > 0 && (
        <ChartCard title="TUNISAIR vs Concurrents" subtitle="Load Factor par destination" height={300}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.tunisairVs.map(r => ({
              dest: r.Destination,
              tunisair: ((r.tauxTunisair ?? 0) * 100),
              concurrent: ((r.tauxConcurrent ?? 0) * 100),
            }))} barGap={2} barCategoryGap="28%">
              <CartesianGrid strokeDasharray="3 3" stroke="#f0ede8" vertical={false} />
              <XAxis dataKey="dest" tick={{ fontSize: 10, fill: '#78716C' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#78716C' }} axisLine={false} tickLine={false} tickFormatter={v => v.toFixed(0) + '%'} domain={[0, 100]} width={40} />
              <Tooltip formatter={(v: any) => v.toFixed(1) + '%'} contentStyle={{ borderRadius: 12, border: '1px solid #e7e5e4', fontSize: 11 }} />
              <Bar dataKey="tunisair" name="TUNISAIR" fill="#CC1417" radius={[3, 3, 0, 0]} />
              <Bar dataKey="concurrent" name="Concurrent" fill="#94A3B8" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      )}
    </div>
  )
}
