"use client"

import { createContext, useContext, useEffect, useMemo, useState } from "react"
import type { User } from "@supabase/supabase-js"
import { supabase } from "@/lib/supabase"

interface AuthContextType {
  user: User | null
  /** True until we know whether someone is signed in. */
  isLoading: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    // Fires once with the saved session, then on every sign-in, refresh and sign-out.
    const { data } = supabase().auth.onAuthStateChange((_event, session) => {
      // Token refreshes hand back a new object for the same person; keep the old one so data is not reloaded.
      setUser((prev) =>
        prev && session?.user && prev.id === session.user.id && prev.updated_at === session.user.updated_at
          ? prev
          : (session?.user ?? null),
      )
      setIsLoading(false)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const value = useMemo(() => ({ user, isLoading }), [user, isLoading])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error("useAuth must be used within an AuthProvider")
  return context
}

export function displayName(user: User | null): string {
  const name = user?.user_metadata?.name ?? user?.user_metadata?.full_name
  return typeof name === "string" ? name : ""
}
