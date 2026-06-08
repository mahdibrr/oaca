import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from 'recharts'
import type { DashboardData } from '@/types/api'
import ChartCard from '@/components/charts/ChartCard'
import KpiCard from '@/components/KpiCard'
import { fmtNumber } from '@/lib/format'
import { ShieldCheck, AlertCircle } from 'lucide-react'

interface Props { data: DashboardData; loading?: boolean }

export default function Quality({ data, loading }: Props) {
  const quality = (data.quality ?? []).map((q, i) => ({
    raison: q.RaisonErreur,
    erreurs: q.nbErreurs ?? 0,
    color: i === 0 ? '#CC1417' : i < 3 ? '#E84144' : '#D97706',
  }))

  const totalErreurs = quality.reduce((acc, q) => acc + q.erreurs, 0)

  const tooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null
    return (
      <div className="bg-white border border-stone-200 rounded-xl shadow-card-md p-3 text-xs">
        <p className="font-semibold text-stone-700 mb-2 max-w-[200px] whitespace-normal">{label}</p>
        <p className="text-stone-500">Erreurs: <span className="font-bold text-tu-red tabnum">{fmtNumber(payload[0].value)}</span></p>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <KpiCard
          label="Total Erreurs ETL" icon={AlertCircle}
          value={fmtNumber(totalErreurs)}
          color={totalErreurs === 0 ? 'green' : 'red'}
          loading={loading}
        />
        <KpiCard
          label="Types d'Erreurs" icon={ShieldCheck}
          value={String(quality.length)}
          sub="catégories"
          color="default" loading={loading}
        />
        <KpiCard
          label="Erreur Principale" icon={AlertCircle}
          value={quality[0]?.erreurs != null ? fmtNumber(quality[0].erreurs) : '—'}
          sub={quality[0]?.raison?.slice(0, 20) ?? ''}
          color={quality[0]?.erreurs ? 'amber' : 'green'}
          loading={loading}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Erreurs par Raison" subtitle="top erreurs ETL" height={320}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={quality} layout="vertical" margin={{ left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0ede8" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 10, fill: '#78716C' }} axisLine={false} tickLine={false} />
              <YAxis
                type="category"
                dataKey="raison"
                tick={{ fontSize: 10, fill: '#78716C' }}
                axisLine={false}
                tickLine={false}
                width={140}
                tickFormatter={v => v?.length > 18 ? v.slice(0, 18) + '…' : v}
              />
              <Tooltip content={tooltip} />
              <Bar dataKey="erreurs" name="Erreurs" radius={[0, 4, 4, 0]}>
                {quality.map((q) => (
                  <Cell key={q.raison} fill={q.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Détail Qualité Données" height={320}>
          {quality.length === 0 ? (
            <div className="flex items-center justify-center h-full text-sm text-green-600 font-medium gap-2">
              <ShieldCheck className="h-5 w-5" />
              Aucune erreur détectée
            </div>
          ) : (
            <div className="overflow-auto h-full">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-stone-200">
                    <th className="text-left py-2.5 text-stone-500 font-semibold">Raison d'Erreur</th>
                    <th className="text-right py-2.5 text-stone-500 font-semibold">Nb Erreurs</th>
                    <th className="text-right py-2.5 text-stone-500 font-semibold">% Total</th>
                  </tr>
                </thead>
                <tbody>
                  {quality.map((q) => (
                    <tr key={q.raison} className="border-b border-stone-50 hover:bg-stone-50 transition-colors">
                      <td className="py-2.5 text-stone-700 font-medium max-w-[220px]">
                        <div className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full shrink-0" style={{ background: q.color }} />
                          <span className="truncate">{q.raison}</span>
                        </div>
                      </td>
                      <td className="py-2.5 text-right tabnum font-bold" style={{ color: q.color }}>{fmtNumber(q.erreurs)}</td>
                      <td className="py-2.5 text-right tabnum text-stone-500">
                        {totalErreurs > 0 ? ((q.erreurs / totalErreurs) * 100).toFixed(1) + '%' : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ChartCard>
      </div>
    </div>
  )
}
