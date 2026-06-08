import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, Legend,
} from 'recharts'
import type { DashboardData } from '@/types/api'
import KpiCard from '@/components/KpiCard'
import ChartCard from '@/components/charts/ChartCard'
import { fmtCA, fmtNumber, fmtPct, fmtShort, monthLabel } from '@/lib/format'
import {
  Plane, Users, BarChart2, TrendingDown, DollarSign,
  Target, Receipt, Fuel, Building2, AlertCircle,
} from 'lucide-react'

const COLORS = {
  red: '#CC1417', redLight: '#E84144',
  blue: '#2563EB', green: '#16A34A',
  amber: '#D97706', stone: '#78716C',
}

interface Props { data: DashboardData; loading?: boolean }

export default function Overview({ data, loading }: Props) {
  const s = data.summary

  const byYearData = (data.byYear ?? []).map(r => ({
    year: String(r.AnneeSource),
    vols: r.nbVols ?? 0,
    passagers: r.totalPassagers ?? 0,
    ca: r.chiffreAffaires ?? 0,
    lf: (r.loadFactor ?? 0) * 100,
  }))

  const monthlyData = (data.monthly ?? []).map(r => ({
    mois: monthLabel(r.mois),
    passagers: r.totalPassagers ?? 0,
    ca: r.chiffreAffaires ?? 0,
    lf: (r.loadFactor ?? 0) * 100,
    year: r.AnneeSource,
  }))

  const customTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null
    return (
      <div className="bg-white border border-stone-200 rounded-xl shadow-card-md p-3 text-xs">
        <p className="font-semibold text-stone-700 mb-2">{label}</p>
        {payload.map((p: any) => (
          <div key={p.name} className="flex items-center gap-2 mb-1">
            <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
            <span className="text-stone-500">{p.name}:</span>
            <span className="font-medium text-stone-800 tabnum">{fmtShort(p.value)}</span>
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* KPI row 1 */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <KpiCard
          label="Vols" icon={Plane}
          value={fmtNumber(s.nbVols)} sub="opérations"
          color="default" loading={loading}
        />
        <KpiCard
          label="Passagers" icon={Users}
          value={fmtShort(s.totalPassagers)} sub="embarqués"
          color="blue" loading={loading}
        />
        <KpiCard
          label="Load Factor" icon={BarChart2}
          value={fmtPct(s.loadFactor)} sub="remplissage"
          color={s.loadFactor != null && s.loadFactor >= 0.75 ? 'green' : s.loadFactor != null && s.loadFactor >= 0.6 ? 'amber' : 'red'}
          loading={loading}
        />
        <KpiCard
          label="Taux Noshow" icon={AlertCircle}
          value={fmtPct(s.tauxNoshow)}
          color={s.tauxNoshow != null && s.tauxNoshow > 0.08 ? 'red' : s.tauxNoshow != null && s.tauxNoshow > 0.05 ? 'amber' : 'green'}
          loading={loading}
        />
        <KpiCard
          label="Part Tunisair" icon={Building2}
          value={fmtPct(s.partTunisair)} sub="du marché"
          color="red" loading={loading}
        />
      </div>

      {/* KPI row 2 */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <KpiCard
          label="Chiffre d'Affaires" icon={DollarSign}
          value={fmtCA(s.chiffreAffaires)}
          color="green" loading={loading}
        />
        <KpiCard
          label="CA par Vol" icon={Target}
          value={fmtCA(s.caParVol)}
          color="default" loading={loading}
        />
        <KpiCard
          label="Prix Moyen" icon={Receipt}
          value={fmtCA(s.prixMoyen)} sub="/ passager"
          color="default" loading={loading}
        />
        <KpiCard
          label="Recette Manquée" icon={TrendingDown}
          value={fmtCA(s.recetteManqueAGagner)}
          color="amber" loading={loading}
        />
        <KpiCard
          label="Surcharge Fuel" icon={Fuel}
          value={fmtCA(s.surchargeFuel)}
          color="default" loading={loading}
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Évolution par Année" subtitle="Passagers & Vols">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byYearData} barGap={4} barCategoryGap="28%">
              <CartesianGrid strokeDasharray="3 3" stroke="#f0ede8" vertical={false} />
              <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#78716C' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#78716C' }} axisLine={false} tickLine={false} tickFormatter={v => fmtShort(v)} width={50} />
              <Tooltip content={customTooltip} />
              <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, color: '#78716C' }} />
              <Bar dataKey="passagers" name="Passagers" fill={COLORS.blue} radius={[4, 4, 0, 0]} />
              <Bar dataKey="vols" name="Vols" fill={COLORS.stone} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Tendance Mensuelle" subtitle="Passagers">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={monthlyData}>
              <defs>
                <linearGradient id="gradPass" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={COLORS.red} stopOpacity={0.18} />
                  <stop offset="100%" stopColor={COLORS.red} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0ede8" vertical={false} />
              <XAxis dataKey="mois" tick={{ fontSize: 10, fill: '#78716C' }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
              <YAxis tick={{ fontSize: 11, fill: '#78716C' }} axisLine={false} tickLine={false} tickFormatter={v => fmtShort(v)} width={50} />
              <Tooltip content={customTooltip} />
              <Area
                type="monotone" dataKey="passagers" name="Passagers"
                stroke={COLORS.red} strokeWidth={2}
                fill="url(#gradPass)" dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  )
}
