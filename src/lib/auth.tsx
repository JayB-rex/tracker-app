import { Session } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useState } from 'react'
import { AppState, Platform } from 'react-native'

import { supabase } from './supabase'

type AuthContextValue = { session: Session | null; loading: boolean }

const AuthContext = createContext<AuthContextValue>({ session: null, loading: true })

export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })

    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
    })

    // On phones, only refresh tokens while the app is in the foreground
    let appSub: { remove: () => void } | undefined
    if (Platform.OS !== 'web') {
      appSub = AppState.addEventListener('change', (state) => {
        if (state === 'active') supabase.auth.startAutoRefresh()
        else supabase.auth.stopAutoRefresh()
      })
    }

    return () => {
      sub.subscription.unsubscribe()
      appSub?.remove()
    }
  }, [])

  return <AuthContext.Provider value={{ session, loading }}>{children}</AuthContext.Provider>
}
