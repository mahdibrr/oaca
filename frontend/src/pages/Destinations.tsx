import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from 'recharts'
import type { DashboardData } from '@/types/api'
import ChartCard from '@/components/charts/ChartCard'
import { fmtCA, fmtNumber, fmtPct, fmtShort } from '@/lib/format'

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
          <span className="font-medium text-stone-800 tabnum">{fmtShort(p.value)}</span>
        </div>
      ))}
    </div>
  )
}

export default function Destinations({ data, loading }: Props) {
  const dests = (data.destinations ?? []).map((d, i) => ({
    ...d,
    passagers: d.totalPassagers ?? 0,
    ca: d.chiffreAffaires ?? 0,
    lf: (d.loadFactor ?? 0) * 100,
    noshow: (d.tauxNoshow ?? 0) * 100,
    rank: i + 1,
  }))

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Top 10 — Passagers" subtitle="par destination">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dests} layout="vertical" margin={{ left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0ede8" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 10, fill: '#78716C' }} axisLine={false} tickLine={false} tickFormatter={v => fmtShort(v)} />
              <YAxis type="category" dataKey="Destination" tick={{ fontSize: 11, fill: '#78716C' }} axisLine={false} tickLine={false} width={70} />
              <Tooltip content={tooltip} />
              <Bar dataKey="passagers" name="Passagers" radius={[0, 4, 4, 0]}>
                {dests.map((d, i) => (
                  <Cell key={d.Destination} fill={i === 0 ? '#CC1417' : i < 3 ? '#E84144' : '#2563EB'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Top 10 — Chiffre d'Affaires" subtitle="TND">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dests} layout="vertical" margin={{ left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0ede8" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 10, fill: '#78716C' }} axisLine={false} tickLine={false} tickFormatter={v => fmtShort(v)} />
              <YAxis type="category" dataKey="Destination" tick={{ fontSize: 11, fill: '#78716C' }} axisLine={false} tickLine={false} width={70} />
              <Tooltip content={tooltip} />
              <Bar dataKey="ca" name="CA" radius={[0, 4, 4, 0]}>
                {dests.map((d, i) => (
                  <Cell key={d.Destination} fill={i === 0 ? '#16A34A' : '#22C55E'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <ChartCard title="Tableau Destinations" height="auto" subtitle="Top 10 par CA">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-stone-200">
                <th className="text-left py-2.5 px-2 text-stone-500 font-semibold">#</th>
                <th className="text-left py-2.5 px-2 text-stone-500 font-semibold">Destination</th>
                <th className="text-left py-2.5 px-2 text-stone-500 font-semibold">Région</th>
                <th className="text-right py-2.5 px-2 text-stone-500 font-semibold">Passagers</th>
                <th className="text-right py-2.5 px-2 text-stone-500 font-semibold">CA (TND)</th>
                <th className="text-right py-2.5 px-2 text-stone-500 font-semibold">Load Factor</th>
                <th className="text-right py-2.5 px-2 text-stone-500 font-semibold">Noshow</th>
              </tr>
            </thead>
            <tbody>
              {dests.map((d) => (
                <tr key={d.Destination} className="border-b border-stone-50 hover:bg-stone-50 transition-colors">
                  <td className="py-2.5 px-2 text-stone-400 tabnum">{d.rank}</td>
                  <td className="py-2.5 px-2 font-semibold text-stone-800">{d.Destination}</td>
                  <td className="py-2.5 px-2">
                    <span className="badge badge-blue">{d.Region}</span>
                  </td>
                  <td className="py-2.5 px-2 text-right tabnum text-stone-700">{fmtShort(d.passagers)}</td>
                  <td className="py-2.5 px-2 text-right tabnum text-stone-700">{fmtCA(d.ca)}</td>
                  <td className="py-2.5 px-2 text-right tabnum">
                    <span className={`font-semibold ${d.lf >= 75 ? 'text-green-600' : d.lf >= 60 ? 'text-amber-600' : 'text-tu-red'}`}>
                      {d.lf.toFixed(1)}%
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-right tabnum">
                    <span className={`font-semibold ${d.noshow > 8 ? 'text-tu-red' : d.noshow > 5 ? 'text-amber-600' : 'text-green-600'}`}>
                      {d.noshow.toFixed(1)}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  )
}
