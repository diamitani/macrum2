"use client"

import { createContext, useContext, useEffect, useState } from "react"
import { useAuth } from "@/context/auth-context"
import { apiFetch } from "@/lib/api-fetch"

/** Optional extras that need keys on the server. Buttons for them stay hidden until they work. */
interface Features {
  ai: boolean
  twenty: boolean
}
const NONE: Features = { ai: false, twenty: false }
const FeaturesContext = createContext<Features>(NONE)

export function FeaturesProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const userId = user?.id
  const [features, setFeatures] = useState(NONE)

  useEffect(() => {
    setFeatures(NONE)
    if (!userId) return
    let current = true
    apiFetch("/api/features")
      .then((res) => (res.ok ? res.json() : NONE))
      .then((next: Features) => current && setFeatures(next))
      .catch(() => {})
    return () => {
      current = false
    }
  }, [userId])

  return <FeaturesContext.Provider value={features}>{children}</FeaturesContext.Provider>
}

export const useFeatures = () => useContext(FeaturesContext)
