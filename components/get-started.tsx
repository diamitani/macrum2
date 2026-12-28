"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { SIDES, SIDE_KEYS, newCompanyHref } from "@/lib/sides"
import { cn } from "@/lib/utils"

/** First visit: the dashboard has nothing to show until there is a company. */
export function GetStarted() {
  return (
    <div className="mx-auto max-w-3xl py-6 md:py-12">
      <h1 className="text-3xl font-bold tracking-tight">Start with one company</h1>
      <p className="mt-2 text-muted-foreground">
        Then add its projects and tasks. Everything due across all your companies lands on one list.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {SIDE_KEYS.map((side) => (
          <div key={side} className="rounded-lg border p-6">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <span className={cn("h-3 w-3 rounded-full", SIDES[side].accent)} />
              {SIDES[side].label}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{SIDES[side].description}</p>
            <Button asChild className="mt-6">
              <Link href={newCompanyHref(side)}>Add a {SIDES[side].singular}</Link>
            </Button>
          </div>
        ))}
      </div>
      <p className="mt-8 text-sm text-muted-foreground">
        Have a Macrum backup file?{" "}
        <Link href="/settings#data" className="underline">
          Import it in Settings
        </Link>
        .
      </p>
    </div>
  )
}
