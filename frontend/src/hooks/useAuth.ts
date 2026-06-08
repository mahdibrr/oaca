import { useCallback, useEffect, useState } from 'react'

// ── Auth démo (100 % côté client, localStorage) ───────────────────────────────
// ⚠️ Démonstration uniquement : aucune sécurité réelle. Les mots de passe sont
// stockés en clair dans le navigateur. À remplacer par une vraie API d'auth.

const USERS_KEY = 'tu_demo_users'
const SESSION_KEY = 'tu_demo_session'

export interface DemoUser {
  name: string
  email: string
  password: string
}

export interface Session {
  name: string
  email: string
}

function readUsers(): DemoUser[] {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY) ?? '[]')
  } catch {
    return []
  }
}

function writeUsers(users: DemoUser[]) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users))
}

function readSession(): Session | null {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null')
  } catch {
    return null
  }
}

export function useAuth() {
  const [session, setSession] = useState<Session | null>(() => readSession())

  // Synchronise la session entre onglets
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === SESSION_KEY) setSession(readSession())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const signup = useCallback((name: string, email: string, password: string): string | null => {
    const cleanEmail = email.trim().toLowerCase()
    if (!name.trim()) return 'Veuillez saisir votre nom.'
    if (!cleanEmail) return 'Veuillez saisir un e-mail.'
    if (password.length < 4) return 'Le mot de passe doit contenir au moins 4 caractères.'

    const users = readUsers()
    if (users.some(u => u.email === cleanEmail)) {
      return 'Un compte existe déjà avec cet e-mail.'
    }
    users.push({ name: name.trim(), email: cleanEmail, password })
    writeUsers(users)

    const next: Session = { name: name.trim(), email: cleanEmail }
    localStorage.setItem(SESSION_KEY, JSON.stringify(next))
    setSession(next)
    return null
  }, [])

  const login = useCallback((email: string, password: string): string | null => {
    const cleanEmail = email.trim().toLowerCase()
    const user = readUsers().find(u => u.email === cleanEmail)
    if (!user || user.password !== password) {
      return 'E-mail ou mot de passe incorrect.'
    }
    const next: Session = { name: user.name, email: user.email }
    localStorage.setItem(SESSION_KEY, JSON.stringify(next))
    setSession(next)
    return null
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(SESSION_KEY)
    setSession(null)
  }, [])

  return { session, signup, login, logout }
}
