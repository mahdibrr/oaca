import {
  PieChart, Pie, Cell, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'
import type { DashboardData } from '@/types/api'
import ChartCard from '@/components/charts/ChartCard'
import { fmtNumber, fmtPct, fmtShort } from '@/lib/format'

interface Props { data: DashboardData; loading?: boolean }

const SLOT_COLORS = ['#CC1417', '#2563EB', '#16A34A', '#D97706', '#7C3AED', '#0891B2']

const tooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null
  const p = payload[0]
  return (
    <div className="bg-white border border-stone-200 rounded-xl shadow-card-md p-3 text-xs">
      <p className="font-semibold text-stone-700 mb-1">{p.name}</p>
      <p className="text-stone-500">Vols: <span className="font-medium text-stone-800 tabnum">{fmtNumber(p.value)}</span></p>
    </div>
  )
}

const barTooltip = ({ active, payload, label }: any) => {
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

const RADIAN = Math.PI / 180
const renderLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }: any) => {
  if (percent < 0.05) return null
  const r = innerRadius + (outerRadius - innerRadius) * 0.5
  const x = cx + r * Math.cos(-midAngle * RADIAN)
  const y = cy + r * Math.sin(-midAngle * RADIAN)
  return (
    <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight={600}>
      {(percent * 100).toFixed(0)}%
    </text>
  )
}

export default function Slots({ data, loading }: Props) {
  const slots = (data.slots ?? []).map((s, i) => ({
    name: s.PlageHoraire ?? s.CodePlage,
    vols: s.nbVols ?? 0,
    passagers: s.totalPassagers ?? 0,
    ca: s.chiffreAffaires ?? 0,
    lf: ((s.loadFactor ?? 0) * 100),
    color: SLOT_COLORS[i % SLOT_COLORS.length],
  }))

  const totalVols = slots.reduce((acc, s) => acc + s.vols, 0)

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Distribution par Créneau" subtitle="Part des vols">
          <div className="flex items-center gap-4 h-full">
            <div style={{ flex: '0 0 180px', height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={slots}
                    dataKey="vols"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={85}
                    innerRadius={48}
                    labelLine={false}
                    label={renderLabel}
                  >
                    {slots.map((s, i) => (
                      <Cell key={s.name} fill={SLOT_COLORS[i % SLOT_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip content={tooltip} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 space-y-2 min-w-0">
              {slots.map((s, i) => (
                <div key={s.name} className="flex items-center gap-2 text-xs">
                  <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ background: SLOT_COLORS[i % SLOT_COLORS.length] }} />
                  <span className="text-stone-600 truncate flex-1">{s.name}</span>
                  <span className="font-semibold tabnum text-stone-800">{fmtNumber(s.vols)}</span>
                  <span className="text-stone-400 tabnum">{totalVols > 0 ? ((s.vols / totalVols) * 100).toFixed(0) + '%' : ''}</span>
                </div>
              ))}
            </div>
          </div>
        </ChartCard>

        {/* Stats table */}
        <ChartCard title="Statistiques par Créneau" height={280}>
          <div className="overflow-auto h-full">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-stone-100">
                  <th className="text-left py-1.5 text-stone-500 font-semibold">Créneau</th>
                  <th className="text-right py-1.5 text-stone-500 font-semibold">Vols</th>
                  <th className="text-right py-1.5 text-stone-500 font-semibold">Passagers</th>
                  <th className="text-right py-1.5 text-stone-500 font-semibold">LF</th>
                </tr>
              </thead>
              <tbody>
                {slots.map((s, i) => (
                  <tr key={s.name} className="border-b border-stone-50 hover:bg-stone-50">
                    <td className="py-2">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full" style={{ background: SLOT_COLORS[i % SLOT_COLORS.length] }} />
                        <span className="text-stone-700 font-medium">{s.name}</span>
                      </div>
                    </td>
                    <td className="py-2 text-right tabnum text-stone-700">{fmtNumber(s.vols)}</td>
                    <td className="py-2 text-right tabnum text-stone-700">{fmtShort(s.passagers)}</td>
                    <td className="py-2 text-right tabnum">
                      <span className={`font-semibold ${s.lf >= 75 ? 'text-green-600' : s.lf >= 60 ? 'text-amber-600' : 'text-tu-red'}`}>
                        {s.lf.toFixed(1)}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>

      <ChartCard title="Passagers par Créneau Horaire" height={260}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={slots} barCategoryGap="32%">
            <CartesianGrid strokeDasharray="3 3" stroke="#f0ede8" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#78716C' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: '#78716C' }} axisLine={false} tickLine={false} tickFormatter={v => fmtShort(v)} width={50} />
            <Tooltip content={barTooltip} />
            <Bar dataKey="passagers" name="Passagers" radius={[4, 4, 0, 0]}>
              {slots.map((s, i) => (
                <Cell key={s.name} fill={SLOT_COLORS[i % SLOT_COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  )
}
