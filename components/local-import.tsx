"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/use-toast"
import { useCloud } from "@/context/cloud-context"
import { KINDS, LEGACY_KEYS, countItems, readBackup, type Store } from "@/lib/records"

const LATER_KEY = "macrum_import_later"

/** Before accounts existed, data sat in this browser. Offers to move it into the account. */
export function LocalImport() {
  const { setItems, flush } = useCloud()
  const [found, setFound] = useState<Store | null>(null)
  const [isMoving, setIsMoving] = useState(false)

  useEffect(() => {
    try {
      // Left over from the old pretend login.
      localStorage.removeItem("macrum_auth")
      localStorage.removeItem("macrum_user")
      if (sessionStorage.getItem(LATER_KEY)) return
      const raw: Record<string, unknown> = {}
      for (const kind of KINDS) {
        const value = localStorage.getItem(LEGACY_KEYS[kind])
        if (value) raw[LEGACY_KEYS[kind]] = JSON.parse(value)
      }
      const store = readBackup(raw)
      if (countItems(store) > 0) setFound(store)
    } catch {
      // Unreadable or blocked storage: nothing to offer.
    }
  }, [])

  if (!found) return null
  const move = async () => {
    setIsMoving(true)
    for (const kind of KINDS) {
      // What is already in the account wins.
      setItems(kind, (prev) => [...prev, ...found[kind].filter((item) => !prev.some((p) => p.id === item.id))])
    }
    if (await flush()) {
      for (const kind of KINDS) localStorage.removeItem(LEGACY_KEYS[kind])
      setFound(null)
      toast({ title: "Moved to your account", description: "You can now see it on any device you sign in on." })
    }
    setIsMoving(false)
  }

  return (
    <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-100">
      <p className="min-w-60 flex-1">
        This browser holds {countItems(found)} items from before you had an account. Move them in so they follow you to
        other devices.
      </p>
      <Button size="sm" onClick={move} disabled={isMoving}>
        {isMoving ? "Moving..." : "Move to my account"}
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => {
          sessionStorage.setItem(LATER_KEY, "1")
          setFound(null)
        }}
      >
        Not now
      </Button>
    </div>
  )
}
