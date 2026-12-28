"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronDown, ChevronRight, Plus } from "lucide-react"
import { useBusinesses } from "@/context/business-context"
import { useProjects } from "@/context/project-context"
import { SIDES, newCompanyHref, sideOf, type Side } from "@/lib/sides"
import { cn } from "@/lib/utils"

const OPEN_KEY = "macrum_tree_open"

/** Which companies are unfolded, remembered on this device. */
function useOpenCompanies(current?: string) {
  const [open, setOpen] = useState<string[]>([])
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(OPEN_KEY) ?? "[]")
      if (Array.isArray(saved)) setOpen((now) => [...new Set([...now, ...saved])])
    } catch {
      // Start folded.
    }
  }, [])
  // The company you are in is always unfolded when you arrive.
  useEffect(() => {
    if (current) setOpen((now) => (now.includes(current) ? now : [...now, current]))
  }, [current])
  const toggle = (id: string) => {
    const next = open.includes(id) ? open.filter((x) => x !== id) : [...open, id]
    setOpen(next)
    try {
      localStorage.setItem(OPEN_KEY, JSON.stringify(next))
    } catch {
      // Not remembered this time.
    }
  }
  return { open, toggle }
}

const ROW = "group flex h-8 items-center rounded-md pr-1 text-sm hover:bg-gray-200/70 dark:hover:bg-gray-800"
const ACTIVE = "bg-gray-200 font-medium dark:bg-gray-800"
const ICON =
  "flex h-6 w-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-gray-300/70 hover:text-foreground dark:hover:bg-gray-700"

/** One side of the workspace: its companies, and the projects inside each. */
export function WorkspaceTree({ side, onNavigate }: { side: Side; onNavigate?: () => void }) {
  const pathname = usePathname()
  const { businesses } = useBusinesses()
  const { projects } = useProjects()
  const [section, id] = pathname.split("/").slice(1)
  const current = section === "businesses" ? id : section === "projects" ? projects.find((p) => p.id === id)?.businessId : undefined
  const { open, toggle } = useOpenCompanies(current)

  // Parked and past companies stay on the list page, unless you are inside one.
  const companies = businesses
    .filter((b) => sideOf(b) === side && (b.status !== "inactive" || b.id === current))
    .sort((a, b) => a.name.localeCompare(b.name))

  return (
    <ul>
      {companies.map((company) => {
        const own = projects
          .filter((p) => p.businessId === company.id && (p.status !== "completed" || p.id === id))
          .sort((a, b) => a.name.localeCompare(b.name))
        const isOpen = open.includes(company.id)
        const active = pathname === `/businesses/${company.id}`
        return (
          <li key={company.id}>
            <div className={cn(ROW, "pl-1", active && ACTIVE)}>
              <button type="button" className={ICON} aria-expanded={isOpen} aria-label={`Projects in ${company.name}`} onClick={() => toggle(company.id)}>
                {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
              </button>
              <Link
                href={`/businesses/${company.id}`}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className="min-w-0 flex-1 truncate py-1.5 pl-1"
              >
                {company.name}
              </Link>
              <Link
                href={`/projects/new?businessId=${company.id}`}
                onClick={onNavigate}
                aria-label={`New project in ${company.name}`}
                title="New project"
                className={cn(ICON, "focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100")}
              >
                <Plus className="h-3.5 w-3.5" />
              </Link>
            </div>
            {isOpen && (
              <ul className="ml-4 border-l pl-2">
                {own.map((project) => {
                  const here = pathname === `/projects/${project.id}`
                  return (
                    <li key={project.id} className={cn(ROW, here && ACTIVE)}>
                      <Link
                        href={`/projects/${project.id}`}
                        onClick={onNavigate}
                        aria-current={here ? "page" : undefined}
                        className="min-w-0 flex-1 truncate py-1.5 pl-2"
                      >
                        {project.name}
                      </Link>
                    </li>
                  )
                })}
                {own.length === 0 && <li className="py-1.5 pl-2 text-xs text-muted-foreground">No open projects</li>}
              </ul>
            )}
          </li>
        )
      })}
      {companies.length === 0 && (
        <li>
          <Link href={newCompanyHref(side)} onClick={onNavigate} className={cn(ROW, "gap-2 pl-3 text-muted-foreground")}>
            <Plus className="h-3.5 w-3.5" />
            Add a {SIDES[side].singular}
          </Link>
        </li>
      )}
    </ul>
  )
}
