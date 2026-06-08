import { useMemo, useState } from 'react'
import {
  ScatterChart, Scatter, XAxis, YAxis, ZAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts'
import {
  Sparkles, Plane, AlertTriangle, Layers, DollarSign, Trophy, Info,
} from 'lucide-react'
import ChartCard from '@/components/charts/ChartCard'
import Spinner from '@/components/Spinner'
import { fmtNumber, fmtPct } from '@/lib/format'
import {
  useAnomalies, useClusters, useCompetitiveness, useLoadFactorPredict,
  useMlOptions, useMlStatus, useNoShowPredict, useWhatIfPrice,
} from '@/hooks/useML'
import type { FlightProfile } from '@/types/ml'

const CLUSTER_COLORS = ['#CC1417', '#2563EB', '#16A34A', '#D97706', '#7C3AED', '#0891B2']
const MONTHS: Record<number, string> = { 1: 'Janvier', 2: 'Février', 3: 'Mars' }

function monthName(m: number) { return MONTHS[m] ?? `Mois ${m}` }

// ── champ select réutilisable ────────────────────────────────────────────────
function Select({ label, value, onChange, options }: {
  label: string
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-medium text-stone-500">{label}</span>
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className="border border-stone-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-tu-red/30"
      >
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  )
}

function Gauge({ value, label, color = '#CC1417' }: { value: number; label: string; color?: string }) {
  const pct = Math.min(100, Math.max(0, value * 100))
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between">
        <span className="text-xs text-stone-500">{label}</span>
        <span className="text-lg font-bold tabnum text-stone-900">{pct.toFixed(1)} %</span>
      </div>
      <div className="h-2.5 rounded-full bg-stone-100 overflow-hidden">
        <div className="h-full rounded-full transition-all duration-500"
             style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  )
}

function MethodNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 text-2xs text-stone-500 bg-stone-50 rounded-lg p-2.5">
      <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-stone-400" />
      <span>{children}</span>
    </div>
  )
}

// ── #1 + #2 — simulateur de vol ───────────────────────────────────────────────
function FlightSimulator() {
  const { data: options } = useMlOptions()
  const lf = useLoadFactorPredict()
  const ns = useNoShowPredict()
  const [profile, setProfile] = useState<FlightProfile>({
    destination: '', compagnie: '', slot: '', mois: 1,
  })

  const defaults = useMemo<FlightProfile | null>(() => {
    if (!options) return null
    return {
      destination: options.destinations[0] ?? '',
      compagnie: options.companies.includes('TUNISAIR') ? 'TUNISAIR' : options.companies[0] ?? '',
      slot: options.slots[0]?.value ?? '',
      mois: options.months[0] ?? 1,
    }
  }, [options])

  const current = profile.destination ? profile : (defaults ?? profile)
  const ready = Boolean(current.destination && current.compagnie && current.slot)

  function run() {
    lf.mutate(current)
    ns.mutate(current)
  }

  if (!options) return <div className="card p-6"><Spinner /></div>

  return (
    <ChartCard title="Simulateur de vol — Load Factor & No-show" subtitle="modèles #1 et #2"
               height="auto">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <Select label="Destination" value={current.destination}
                onChange={v => setProfile({ ...current, destination: v })}
                options={options.destinations.map(d => ({ value: d, label: d }))} />
        <Select label="Compagnie" value={current.compagnie}
                onChange={v => setProfile({ ...current, compagnie: v })}
                options={options.companies.map(c => ({ value: c, label: c }))} />
        <Select label="Créneau" value={current.slot}
                onChange={v => setProfile({ ...current, slot: v })}
                options={options.slots} />
        <Select label="Mois" value={String(current.mois)}
                onChange={v => setProfile({ ...current, mois: Number(v) })}
                options={options.months.map(m => ({ value: String(m), label: monthName(m) }))} />
      </div>

      <button onClick={run} disabled={!ready || lf.isPending}
              className="bg-tu-red text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-tu-red/90 disabled:opacity-50 transition-colors">
        {lf.isPending ? 'Calcul…' : 'Prédire'}
      </button>

      {(lf.data || ns.data) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5">
          <div className="border border-stone-200 rounded-xl p-4 space-y-3">
            <h4 className="text-sm font-semibold text-stone-700">Taux de remplissage prédit</h4>
            {lf.data && <>
              <Gauge value={lf.data.loadFactor} label="Load factor estimé" />
              <p className="text-xs text-stone-500">
                Fourchette : {fmtPct(lf.data.low)} – {fmtPct(lf.data.high)}
              </p>
            </>}
          </div>
          <div className="border border-stone-200 rounded-xl p-4 space-y-3">
            <h4 className="text-sm font-semibold text-stone-700">No-show & overbooking</h4>
            {ns.data && <>
              <Gauge value={ns.data.noShow} label="Taux de no-show estimé" color="#D97706" />
              <p className="text-xs text-stone-500">
                Overbooking conseillé : <span className="font-semibold text-stone-700">
                {fmtPct(ns.data.overbookingConseille)}</span>
              </p>
            </>}
          </div>
        </div>
      )}

      <div className="mt-4">
        <MethodNote>
          Modèles de <b>scoring transversal</b> entraînés sur 13 038 vols. Ils estiment
          le profil attendu d'un vol selon ses caractéristiques — ce n'est pas une prévision
          calendaire (l'historique ne couvre que le 1er trimestre 2024 et 2026).
        </MethodNote>
      </div>
    </ChartCard>
  )
}

// ── #6 — clustering ──────────────────────────────────────────────────────────
function ClusterSection() {
  const { data, isLoading, error } = useClusters()
  if (isLoading) return <div className="card p-6"><Spinner /></div>
  if (error || !data) return <ErrorCard msg={String(error)} />

  const points = data.clusters.map((c, i) => ({
    name: c.label,
    color: CLUSTER_COLORS[i % CLUSTER_COLORS.length],
    data: data.destinations
      .filter(d => d.cluster === c.id)
      .map(d => ({ x: d.caParVol, y: d.loadFactor * 100, z: d.nbVols, destination: d.destination })),
  }))

  return (
    <ChartCard title="Clustering des destinations" subtitle={`${data.destinations.length} destinations · k=${data.k}`}
               height="auto">
      <div style={{ height: 300 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 10, right: 20, bottom: 30, left: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
            <XAxis type="number" dataKey="x" name="CA / vol" tick={{ fontSize: 11 }}
                   label={{ value: 'CA par vol (TND)', position: 'bottom', fontSize: 11 }} />
            <YAxis type="number" dataKey="y" name="Load factor" unit="%" tick={{ fontSize: 11 }} />
            <ZAxis type="number" dataKey="z" range={[40, 400]} name="vols" />
            <Tooltip cursor={{ strokeDasharray: '3 3' }}
                     formatter={(v: any, n: any) => [typeof v === 'number' ? v.toFixed(0) : v, n]}
                     content={({ payload }: any) => {
                       if (!payload?.length) return null
                       const p = payload[0].payload
                       return (
                         <div className="bg-white border border-stone-200 rounded-lg shadow-card-md p-2 text-xs">
                           <p className="font-semibold">{p.destination}</p>
                           <p>CA/vol : {fmtNumber(p.x)} TND</p>
                           <p>Load factor : {p.y.toFixed(1)} %</p>
                           <p>{p.z} vols</p>
                         </div>
                       )
                     }} />
            <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
            {points.map(p => (
              <Scatter key={p.name} name={p.name} data={p.data} fill={p.color} />
            ))}
          </ScatterChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">
        {data.clusters.map((c, i) => (
          <div key={c.id} className="border border-stone-200 rounded-xl p-3">
            <div className="flex items-center gap-2 mb-2">
              <span className="h-3 w-3 rounded-full" style={{ background: CLUSTER_COLORS[i % CLUSTER_COLORS.length] }} />
              <span className="text-sm font-semibold text-stone-800">{c.label}</span>
            </div>
            <div className="text-xs text-stone-500 space-y-0.5">
              <p>{c.size} destinations</p>
              <p>Load factor moyen : {fmtPct(c.loadFactor)}</p>
              <p>CA/vol moyen : {fmtNumber(c.caParVol)} TND</p>
              <p>Croissance 2024→2026 : {fmtPct(c.yoyGrowth)}</p>
            </div>
          </div>
        ))}
      </div>
    </ChartCard>
  )
}

// ── #3 — anomalies ───────────────────────────────────────────────────────────
function AnomalySection() {
  const { data, isLoading, error } = useAnomalies()
  if (isLoading) return <div className="card p-6"><Spinner /></div>
  if (error || !data) return <ErrorCard msg={String(error)} />

  return (
    <ChartCard title="Routes atypiques détectées"
               subtitle={`${data.flagged} signalées sur ${data.totalRoutes} routes`} height="auto">
      {data.anomalies.length === 0 ? (
        <p className="text-sm text-stone-400">Aucune anomalie détectée.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-2xs uppercase text-stone-400 border-b border-stone-200">
                <th className="py-2 pr-3">Destination</th>
                <th className="py-2 pr-3">Compagnie</th>
                <th className="py-2 pr-3">Région</th>
                <th className="py-2 pr-3">Vols</th>
                <th className="py-2">Raison</th>
              </tr>
            </thead>
            <tbody>
              {data.anomalies.map((a, i) => (
                <tr key={i} className="border-b border-stone-100">
                  <td className="py-2 pr-3 font-medium text-stone-800">{a.destination}</td>
                  <td className="py-2 pr-3 text-stone-600">{a.compagnie}</td>
                  <td className="py-2 pr-3 text-stone-500">{a.region}</td>
                  <td className="py-2 pr-3 tabnum text-stone-600">{a.nbVols}</td>
                  <td className="py-2 text-stone-600">
                    <span className="inline-flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                      {a.reason}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-3">
        <MethodNote>
          Isolation Forest sur les écarts <b>normalisés par région</b> : signale les routes
          dont la recette, le remplissage ou le no-show s'écartent fortement de leur région.
        </MethodNote>
      </div>
    </ChartCard>
  )
}

// ── #4 — simulateur tarifaire ─────────────────────────────────────────────────
function PriceWhatIf() {
  const { data: options } = useMlOptions()
  const whatif = useWhatIfPrice()
  const [destination, setDestination] = useState('')
  const [delta, setDelta] = useState(0)

  // Le modèle d'élasticité ne couvre qu'un sous-ensemble de destinations.
  const priceDests = options?.priceDestinations ?? []
  const dest = destination || priceDests[0] || ''

  if (!options) return <div className="card p-6"><Spinner /></div>

  return (
    <ChartCard title="Simulateur tarifaire — sensibilité observée" subtitle="modèle #4" height="auto">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-3">
          <Select label="Destination" value={dest} onChange={setDestination}
                  options={priceDests.map(d => ({ value: d, label: d }))} />
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-stone-500">
              Variation de l'écart tarifaire vs concurrent : {delta > 0 ? '+' : ''}{delta} TND
            </span>
            <input type="range" min={-200} max={200} step={10} value={delta}
                   onChange={e => setDelta(Number(e.target.value))}
                   className="accent-tu-red" />
          </label>
          <button onClick={() => whatif.mutate({ destination: dest, deltaEcartTarifaire: delta })}
                  disabled={whatif.isPending}
                  className="bg-tu-red text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-tu-red/90 disabled:opacity-50 transition-colors">
            {whatif.isPending ? 'Calcul…' : 'Simuler'}
          </button>
        </div>
        <div className="border border-stone-200 rounded-xl p-4">
          {whatif.isError && <p className="text-sm text-tu-red">{String(whatif.error)}</p>}
          {whatif.data ? (
            <div className="space-y-2 text-sm">
              <Gauge value={whatif.data.lfPredit} label="Load factor simulé" color="#2563EB" />
              <p className="text-xs text-stone-500">
                Actuel : {fmtPct(whatif.data.lfActuel)} → simulé : {fmtPct(whatif.data.lfPredit)}
                {' '}({whatif.data.variationLf >= 0 ? '+' : ''}{(whatif.data.variationLf * 100).toFixed(2)} pt)
              </p>
              <p className="text-xs text-stone-500">
                Écart tarifaire : {whatif.data.baseline.ecartTarifaire} → {whatif.data.nouvelEcartTarifaire} TND
              </p>
            </div>
          ) : (
            <p className="text-sm text-stone-400">Choisissez une destination et une variation.</p>
          )}
        </div>
      </div>
      <div className="mt-4">
        <MethodNote>
          <b>Sensibilité observée, pas causale.</b> Un prix bas coïncide souvent avec une
          promotion destinée à remplir un vol : la relation mesurée est une corrélation
          (R² faible). À utiliser comme ordre de grandeur, non comme garantie.
        </MethodNote>
      </div>
    </ChartCard>
  )
}

// ── #5 — compétitivité ───────────────────────────────────────────────────────
const CLASS_STYLE: Record<string, string> = {
  'À risque': 'bg-red-50 text-tu-red',
  'À surveiller': 'bg-amber-50 text-amber-700',
  'Solide': 'bg-green-50 text-green-700',
}

function CompetitivenessSection() {
  const { data, isLoading, error } = useCompetitiveness()
  if (isLoading) return <div className="card p-6"><Spinner /></div>
  if (error || !data) return <ErrorCard msg={String(error)} />

  return (
    <ChartCard title="Score de risque de compétitivité"
               subtitle={`évolution ${data.anneePrecedente} → ${data.anneeActuelle}`} height="auto">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-2xs uppercase text-stone-400 border-b border-stone-200">
              <th className="py-2 pr-3">Destination</th>
              <th className="py-2 pr-3">Région</th>
              <th className="py-2 pr-3">Écart actuel</th>
              <th className="py-2 pr-3">Évolution YoY</th>
              <th className="py-2 pr-3">Score</th>
              <th className="py-2">Classe</th>
            </tr>
          </thead>
          <tbody>
            {data.destinations.map((d, i) => (
              <tr key={i} className="border-b border-stone-100">
                <td className="py-2 pr-3 font-medium text-stone-800">{d.destination}</td>
                <td className="py-2 pr-3 text-stone-500">{d.region}</td>
                <td className="py-2 pr-3 tabnum text-stone-600">{fmtPct(d.ecartActuel)}</td>
                <td className={`py-2 pr-3 tabnum font-medium ${d.evolutionYoY >= 0 ? 'text-green-600' : 'text-tu-red'}`}>
                  {d.evolutionYoY >= 0 ? '↑' : '↓'} {fmtPct(Math.abs(d.evolutionYoY))}
                </td>
                <td className="py-2 pr-3 tabnum font-semibold text-stone-800">{d.score.toFixed(0)}</td>
                <td className="py-2">
                  <span className={`text-2xs font-medium px-2 py-0.5 rounded-full ${CLASS_STYLE[d.classe] ?? ''}`}>
                    {d.classe}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3">
        <MethodNote>
          Score <b>relatif</b> (0–100) combinant le niveau d'écart de remplissage face au
          meilleur concurrent, sa trajectoire {data.anneePrecedente}→{data.anneeActuelle} et
          le désavantage tarifaire. Repose sur 2 points annuels — ce n'est pas une prévision.
        </MethodNote>
      </div>
    </ChartCard>
  )
}

function ErrorCard({ msg }: { msg: string }) {
  return (
    <div className="card p-5 border-amber-200">
      <p className="text-sm text-amber-700">{msg || 'Erreur de chargement du modèle.'}</p>
    </div>
  )
}

// ── page ─────────────────────────────────────────────────────────────────────
export default function Predictions() {
  const { data: status, isLoading } = useMlStatus()

  if (isLoading) return <div className="card p-10"><Spinner /></div>

  if (!status?.trained) {
    return (
      <div className="card p-8 text-center space-y-3">
        <Sparkles className="h-8 w-8 text-tu-red mx-auto" />
        <h2 className="text-lg font-semibold text-stone-800">Modèles IA non entraînés</h2>
        <p className="text-sm text-stone-500 max-w-md mx-auto">
          Exécutez <code className="bg-stone-100 px-1.5 py-0.5 rounded">python -m ml.train_all</code>
          {' '}avec Power BI Desktop ouvert, puis rechargez la page.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-xs text-stone-400">
        <Plane className="h-3.5 w-3.5" />
        <span>6 modèles entraînés — prédictions servies hors connexion Power BI.</span>
      </div>

      <FlightSimulator />

      <div className="grid grid-cols-1 gap-5">
        <ClusterSection />
        <AnomalySection />
        <PriceWhatIf />
        <CompetitivenessSection />
      </div>

      <p className="text-2xs text-stone-400 flex items-center gap-1.5 pt-2">
        <Layers className="h-3 w-3" /> Clustering
        <Trophy className="h-3 w-3 ml-2" /> Compétitivité
        <DollarSign className="h-3 w-3 ml-2" /> Sensibilité prix
        <AlertTriangle className="h-3 w-3 ml-2" /> Anomalies
      </p>
    </div>
  )
}
