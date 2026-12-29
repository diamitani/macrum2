"use client"

import { createContext, useContext, useEffect, useRef, useState } from "react"
import { toast } from "@/components/ui/use-toast"
import { useAuth } from "@/context/auth-context"
import { supabase } from "@/lib/supabase"

/** The parts of Macrum you can switch off. Nothing is deleted; it is only out of sight. */
export const PARTS = [
  { key: "portfolio", label: "Portfolio", hint: "Companies and products you own" },
  { key: "client", label: "Clients", hint: "Companies you do work for" },
  { key: "crm", label: "CRM", hint: "People, deals and follow-ups" },
  { key: "calendar", label: "Calendar", hint: "Your time and goals" },
  { key: "agents", label: "Agent team", hint: "Agents and their work" },
  { key: "notebook", label: "Notebook", hint: "Free-form notes" },
] as const
export type Part = (typeof PARTS)[number]["key"]

interface PrefsContextType {
  shows: (part: Part) => boolean
  setShown: (part: Part, on: boolean) => void
}

const PrefsContext = createContext<PrefsContextType | undefined>(undefined)

export function PrefsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const [hidden, setHidden] = useState<string[]>([])
  // Newest choice, and the saves still on their way. Saves go one at a time so an older one cannot land last.
  const latest = useRef<string[]>([])
  const pending = useRef(0)
  const queue = useRef(Promise.resolve())

  useEffect(() => {
    if (pending.current > 0) return
    const saved = user?.user_metadata?.macrum_hidden
    latest.current = Array.isArray(saved) ? saved.filter((v): v is string => typeof v === "string") : []
    setHidden(latest.current)
  }, [user])

  const setShown = (part: Part, on: boolean) => {
    const before = latest.current
    const next = on ? before.filter((p) => p !== part) : [...new Set([...before, part])]
    // Macrum needs at least one side to put companies in.
    if (next.includes("portfolio") && next.includes("client")) {
      toast({ title: "Keep one side on", description: "Portfolio or Clients has to stay." })
      return
    }
    latest.current = next
    setHidden(next)
    pending.current++
    queue.current = queue.current.then(async () => {
      const { error } = await supabase().auth.updateUser({ data: { macrum_hidden: latest.current } })
      pending.current--
      if (error) toast({ title: "That did not save", description: "Flip the switch again.", variant: "destructive" })
    })
  }

  return (
    <PrefsContext.Provider value={{ shows: (part) => !hidden.includes(part), setShown }}>{children}</PrefsContext.Provider>
  )
}

export function usePrefs() {
  const context = useContext(PrefsContext)
  if (!context) throw new Error("usePrefs must be used within a PrefsProvider")
  return context
}
