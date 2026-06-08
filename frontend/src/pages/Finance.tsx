import {
  BarChart, Bar, AreaChart, Area, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'
import type { DashboardData } from '@/types/api'
import ChartCard from '@/components/charts/ChartCard'
import KpiCard from '@/components/KpiCard'
import { fmtCA, fmtNumber, fmtShort, monthLabel } from '@/lib/format'
import { DollarSign, Target, Receipt, TrendingDown, Fuel } from 'lucide-react'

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
          <span className="font-medium text-stone-800 tabnum">{fmtCA(p.value)}</span>
        </div>
      ))}
    </div>
  )
}

export default function Finance({ data, loading }: Props) {
  const s = data.summary

  const byYear = (data.byYear ?? []).map(r => ({
    year: String(r.AnneeSource),
    ca: r.chiffreAffaires ?? 0,
  }))

  const monthly = (data.monthly ?? []).map(r => ({
    mois: monthLabel(r.mois),
    ca: r.chiffreAffaires ?? 0,
    lf: r.loadFactor ?? 0,
  }))

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <KpiCard label="Chiffre d'Affaires" icon={DollarSign} value={fmtCA(s.chiffreAffaires)} color="green" loading={loading} />
        <KpiCard label="CA par Vol" icon={Target} value={fmtCA(s.caParVol)} color="default" loading={loading} />
        <KpiCard label="Prix Moyen" icon={Receipt} value={fmtCA(s.prixMoyen)} sub="/ passager" color="default" loading={loading} />
        <KpiCard label="Recette Manquée" icon={TrendingDown} value={fmtCA(s.recetteManqueAGagner)} color="amber" loading={loading} />
        <KpiCard label="Surcharge Fuel" icon={Fuel} value={fmtCA(s.surchargeFuel)} color="default" loading={loading} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Chiffre d'Affaires par Année" subtitle="TND">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byYear} barCategoryGap="32%">
              <CartesianGrid strokeDasharray="3 3" stroke="#f0ede8" vertical={false} />
              <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#78716C' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#78716C' }} axisLine={false} tickLine={false} tickFormatter={v => fmtShort(v)} width={55} />
              <Tooltip content={tooltip} />
              <Bar dataKey="ca" name="Chiffre d'Affaires" fill="#16A34A" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Évolution CA Mensuel" subtitle="TND">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={monthly}>
              <defs>
                <linearGradient id="gradCA" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#16A34A" stopOpacity={0.18} />
                  <stop offset="100%" stopColor="#16A34A" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0ede8" vertical={false} />
              <XAxis dataKey="mois" tick={{ fontSize: 10, fill: '#78716C' }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
              <YAxis tick={{ fontSize: 11, fill: '#78716C' }} axisLine={false} tickLine={false} tickFormatter={v => fmtShort(v)} width={55} />
              <Tooltip content={tooltip} />
              <Area type="monotone" dataKey="ca" name="CA" stroke="#16A34A" strokeWidth={2} fill="url(#gradCA)" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Revenue composition - stacked */}
      {s.surchargeFuel != null && s.chiffreAffaires != null && (
        <ChartCard title="Composition Revenus" subtitle="Surcharge fuel vs Hors surcharge" height={120}>
          <div className="flex items-center gap-4 h-full">
            <div className="flex-1">
              <div className="flex h-6 rounded-full overflow-hidden">
                <div
                  className="bg-amber-500 h-full transition-all"
                  style={{ width: `${((s.surchargeFuel ?? 0) / (s.chiffreAffaires ?? 1)) * 100}%` }}
                />
                <div className="bg-green-500 h-full flex-1" />
              </div>
              <div className="flex gap-6 mt-3 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-amber-500 inline-block" />
                  <span className="text-stone-500">Surcharge fuel:</span>
                  <span className="font-semibold tabnum">{fmtCA(s.surchargeFuel)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-green-500 inline-block" />
                  <span className="text-stone-500">Hors surcharge:</span>
                  <span className="font-semibold tabnum">{fmtCA((s.chiffreAffaires ?? 0) - (s.surchargeFuel ?? 0))}</span>
                </div>
              </div>
            </div>
          </div>
        </ChartCard>
      )}
    </div>
  )
}
