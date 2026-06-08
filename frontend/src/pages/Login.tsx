import { useState } from 'react'
import { Plane, Mail, Lock, User, Eye, EyeOff, AlertCircle, ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'

type Mode = 'login' | 'signup'

interface LoginProps {
  onLogin: (email: string, password: string) => string | null
  onSignup: (name: string, email: string, password: string) => string | null
}

export default function Login({ onLogin, onSignup }: LoginProps) {
  const [mode, setMode] = useState<Mode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const err = mode === 'login'
      ? onLogin(email, password)
      : onSignup(name, email, password)
    setError(err)
  }

  const switchMode = (m: Mode) => {
    setMode(m)
    setError(null)
  }

  return (
    <div className="flex min-h-screen bg-stone-100">
      {/* Volet gauche — branding */}
      <div className="relative hidden lg:flex w-1/2 flex-col justify-between overflow-hidden bg-tu-red p-12 text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-10"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 30%, white 0, transparent 40%), radial-gradient(circle at 80% 70%, white 0, transparent 35%)',
          }}
        />
        <div className="relative flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
            <Plane className="h-5 w-5" />
          </div>
          <span className="text-lg font-semibold tracking-tight">TUNISAIR Analytics</span>
        </div>

        <div className="relative">
          <h1 className="text-4xl font-bold leading-tight">
            Pilotez vos données<br />opérationnelles.
          </h1>
          <p className="mt-4 max-w-md text-sm text-white/80">
            Trafic, finance, créneaux horaires, qualité des données et prédictions IA —
            le tout dans un tableau de bord unifié alimenté par Power BI.
          </p>
        </div>

        <div className="relative text-xs text-white/60">
          © {new Date().getFullYear()} Tunisair · Démonstration
        </div>
      </div>

      {/* Volet droit — formulaire */}
      <div className="flex w-full flex-col items-center justify-center px-6 lg:w-1/2">
        <div className="w-full max-w-sm">
          {/* En-tête mobile */}
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-tu-red text-white">
              <Plane className="h-4.5 w-4.5" />
            </div>
            <span className="text-base font-semibold text-stone-800">TUNISAIR Analytics</span>
          </div>

          <h2 className="text-2xl font-bold text-stone-900">
            {mode === 'login' ? 'Connexion' : 'Créer un compte'}
          </h2>
          <p className="mt-1 text-sm text-stone-500">
            {mode === 'login'
              ? 'Accédez à votre tableau de bord analytique.'
              : 'Rejoignez la plateforme en quelques secondes.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            {mode === 'signup' && (
              <Field
                icon={User}
                type="text"
                placeholder="Nom complet"
                value={name}
                onChange={setName}
                autoComplete="name"
              />
            )}

            <Field
              icon={Mail}
              type="email"
              placeholder="Adresse e-mail"
              value={email}
              onChange={setEmail}
              autoComplete="email"
            />

            <div className="relative">
              <Field
                icon={Lock}
                type={showPwd ? 'text' : 'password'}
                placeholder="Mot de passe"
                value={password}
                onChange={setPassword}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              />
              <button
                type="button"
                onClick={() => setShowPwd(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                tabIndex={-1}
                aria-label={showPwd ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              >
                {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-lg bg-tu-pale px-3 py-2 text-xs text-tu-red">
                <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-tu-red py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-tu-dark"
            >
              {mode === 'login' ? 'Se connecter' : "S'inscrire"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-stone-500">
            {mode === 'login' ? (
              <>
                Pas encore de compte ?{' '}
                <button
                  onClick={() => switchMode('signup')}
                  className="font-semibold text-tu-red hover:underline"
                >
                  Inscrivez-vous
                </button>
              </>
            ) : (
              <>
                Déjà inscrit ?{' '}
                <button
                  onClick={() => switchMode('login')}
                  className="font-semibold text-tu-red hover:underline"
                >
                  Connectez-vous
                </button>
              </>
            )}
          </p>

          <p className="mt-8 text-center text-2xs text-stone-400">
            Mode démonstration — données stockées localement dans votre navigateur.
          </p>
        </div>
      </div>
    </div>
  )
}

interface FieldProps {
  icon: typeof Mail
  type: string
  placeholder: string
  value: string
  onChange: (v: string) => void
  autoComplete?: string
}

function Field({ icon: Icon, type, placeholder, value, onChange, autoComplete }: FieldProps) {
  return (
    <div className="relative">
      <Icon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
      <input
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
        autoComplete={autoComplete}
        className={cn(
          'w-full rounded-lg border border-stone-200 bg-white py-2.5 pl-10 pr-10 text-sm text-stone-900',
          'placeholder:text-stone-400 focus:border-tu-red focus:outline-none focus:ring-2 focus:ring-tu-red/20',
        )}
      />
    </div>
  )
}
