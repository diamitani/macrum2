"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import { useAuth } from "@/context/auth-context"
import { toast } from "@/components/ui/use-toast"
import { emptyStore, KINDS, type Item, type Kind, type Store } from "@/lib/records"
import { supabase } from "@/lib/supabase"

/**
 * Loads the signed-in person's records and saves changes back.
 * Only records that changed are sent, so two open devices do not overwrite each other's work.
 */
export type SaveState = "saved" | "saving" | "error"
type Setter<T> = (next: T[] | ((prev: T[]) => T[])) => void

interface CloudContextType {
  store: Store
  isLoading: boolean
  loadFailed: boolean
  saveState: SaveState
  setItems: (kind: Kind, next: Item[] | ((prev: Item[]) => Item[])) => void
  /** Saves anything waiting. Resolves false if it could not. */
  flush: () => Promise<boolean>
  reload: () => Promise<void>
}

const CloudContext = createContext<CloudContextType | undefined>(undefined)
const PAGE = 1000
const BATCH = 200
type Known = Record<Kind, Map<string, string>>
const emptyKnown = () => Object.fromEntries(KINDS.map((kind) => [kind, new Map()])) as Known

async function fetchAll(): Promise<Store> {
  const store = emptyStore()
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase()
      .from("macrum_records")
      .select("kind, id, data")
      .order("created_at")
      .order("kind")
      .order("id")
      .range(from, from + PAGE - 1)
    if (error) throw error
    for (const row of data) store[row.kind as Kind]?.push({ ...(row.data as object), id: row.id })
    if (data.length < PAGE) return store
  }
}

export function CloudProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [store, setStore] = useState<Store>(emptyStore)
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saveState, setSaveState] = useState<SaveState>("saved")

  const storeRef = useRef(store)
  /** What the database has, as text, per record. Comparing against it finds what still needs saving. */
  const known = useRef<Known>(emptyKnown())
  const activeUser = useRef<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const saving = useRef<Promise<boolean> | null>(null)
  const failures = useRef(0)
  const edits = useRef(0)

  const pending = useCallback(() => {
    const upserts: { kind: Kind; id: string; data: Item; text: string }[] = []
    const removals: { kind: Kind; id: string }[] = []
    for (const kind of KINDS) {
      const seen = new Set<string>()
      for (const item of storeRef.current[kind]) {
        seen.add(item.id)
        const text = JSON.stringify(item)
        if (known.current[kind].get(item.id) !== text) upserts.push({ kind, id: item.id, data: item, text })
      }
      for (const id of known.current[kind].keys()) if (!seen.has(id)) removals.push({ kind, id })
    }
    return { upserts, removals }
  }, [])

  const flush = useCallback(async (): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    // One save at a time, in order.
    while (saving.current) await saving.current
    const owner = activeUser.current
    if (!owner) return true

    const run = async () => {
      try {
        const { upserts, removals } = pending()
        for (let i = 0; i < upserts.length; i += BATCH) {
          const batch = upserts.slice(i, i + BATCH)
          const { error } = await supabase()
            .from("macrum_records")
            .upsert(batch.map(({ kind, id, data }) => ({ user_id: owner, kind, id, data })))
          if (error) throw error
          if (activeUser.current !== owner) return true
          for (const { kind, id, text } of batch) known.current[kind].set(id, text)
        }
        for (const kind of KINDS) {
          const ids = removals.filter((r) => r.kind === kind).map((r) => r.id)
          for (let i = 0; i < ids.length; i += BATCH) {
            const batch = ids.slice(i, i + BATCH)
            const { error } = await supabase()
              .from("macrum_records")
              .delete()
              .eq("user_id", owner)
              .eq("kind", kind)
              .in("id", batch)
            if (error) throw error
            if (activeUser.current !== owner) return true
            for (const id of batch) known.current[kind].delete(id)
          }
        }
        failures.current = 0
        const left = pending()
        const clean = left.upserts.length + left.removals.length === 0
        setSaveState(clean ? "saved" : "saving")
        if (!clean) schedule(300)
        return true
      } catch (error) {
        console.error("Could not save:", error)
        if (failures.current === 0) {
          toast({
            title: "Not saved yet",
            description: "Macrum could not reach your account. Keep this tab open and it will try again.",
            variant: "destructive",
          })
        }
        failures.current += 1
        setSaveState("error")
        schedule(Math.min(60_000, 2000 * 2 ** failures.current))
        return false
      }
    }
    const current = run()
    saving.current = current
    const ok = await current
    saving.current = null
    return ok
    // `schedule` only calls flush later, through the ref below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending])

  const flushRef = useRef(flush)
  flushRef.current = flush
  const schedule = (ms: number) => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => void flushRef.current(), ms)
  }

  const replace = useCallback((next: Store) => {
    storeRef.current = next
    known.current = emptyKnown()
    for (const kind of KINDS) for (const item of next[kind]) known.current[kind].set(item.id, JSON.stringify(item))
    setStore(next)
  }, [])

  const reload = useCallback(async () => {
    const owner = activeUser.current
    if (!owner) return
    // Never replace edits that have not been saved.
    if (!(await flushRef.current())) return
    const before = edits.current
    try {
      const next = await fetchAll()
      if (activeUser.current !== owner || edits.current !== before) return
      replace(next)
      setLoadedFor(owner)
      setLoadFailed(false)
    } catch (error) {
      console.error("Could not load records:", error)
      if (activeUser.current === owner) setLoadFailed(true)
    }
  }, [replace])

  // Load on sign-in, clear on sign-out.
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current)
    activeUser.current = userId
    replace(emptyStore())
    setLoadedFor(null)
    setLoadFailed(false)
    setSaveState("saved")
    failures.current = 0
    if (userId) void reload()
  }, [userId, reload, replace])

  // Save before the tab goes to the background; pick up other devices' changes when it comes back.
  useEffect(() => {
    const onVisibility = () => {
      if (!activeUser.current) return
      if (document.visibilityState === "hidden") void flushRef.current()
      else void reload()
    }
    const onUnload = (event: BeforeUnloadEvent) => {
      const { upserts, removals } = pending()
      if (activeUser.current && upserts.length + removals.length > 0) event.preventDefault()
    }
    const onOnline = () => void flushRef.current()
    document.addEventListener("visibilitychange", onVisibility)
    window.addEventListener("beforeunload", onUnload)
    window.addEventListener("online", onOnline)
    return () => {
      document.removeEventListener("visibilitychange", onVisibility)
      window.removeEventListener("beforeunload", onUnload)
      window.removeEventListener("online", onOnline)
    }
  }, [pending, reload])

  const setItems = useCallback<CloudContextType["setItems"]>((kind, next) => {
    const prev = storeRef.current[kind]
    const value = typeof next === "function" ? next(prev) : next
    if (value === prev) return
    storeRef.current = { ...storeRef.current, [kind]: value }
    edits.current += 1
    setStore(storeRef.current)
    setSaveState("saving")
    schedule(300)
  }, [])

  const isLoading = !userId || loadedFor !== userId
  const value = useMemo(
    () => ({ store, isLoading, loadFailed, saveState, setItems, flush, reload }),
    [store, isLoading, loadFailed, saveState, setItems, flush, reload],
  )
  return <CloudContext.Provider value={value}>{children}</CloudContext.Provider>
}

export function useCloud() {
  const context = useContext(CloudContext)
  if (!context) throw new Error("useCloud must be used within a CloudProvider")
  return context
}

/** Works like useState for one kind of record, except that it is saved to the person's account. */
export function useCloudList<T extends Item>(kind: Kind): [T[], Setter<T>, boolean] {
  const { store, setItems, isLoading } = useCloud()
  const set = useCallback<Setter<T>>(
    (next) => setItems(kind, next as unknown as Item[] | ((prev: Item[]) => Item[])),
    [kind, setItems],
  )
  return [store[kind] as unknown as T[], set, isLoading]
}
