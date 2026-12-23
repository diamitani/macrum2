"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { PlusCircle, Search } from "lucide-react"
import { CompanyCard } from "@/components/company-card"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useBusinesses, type Business } from "@/context/business-context"
import { useClientContext } from "@/context/client-context"
import { useProjects, type Project } from "@/context/project-context"
import { SIDES, groupCompanies, newCompanyHref, sideOf, type CompanyStatus, type Side } from "@/lib/sides"

/** The company list used by both sections. Portfolio and Clients differ only by `side`. */
export function CompanySection({ side }: { side: Side }) {
  const info = SIDES[side]
  const { businesses, isLoading, updateBusiness, deleteBusiness } = useBusinesses()
  const { projects } = useProjects()
  const { clients: people } = useClientContext()
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState<CompanyStatus | "all">("all")
  const [toDelete, setToDelete] = useState<Business | null>(null)

  const projectsByCompany = useMemo(() => {
    const map = new Map<string, Project[]>()
    for (const project of projects) {
      map.set(project.businessId, [...(map.get(project.businessId) ?? []), project])
    }
    return map
  }, [projects])

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-48 w-full" />
        ))}
      </div>
    )
  }

  const companies = businesses.filter((b) => sideOf(b) === side)
  const q = query.trim().toLowerCase()
  const visible = companies.filter((company) => {
    if (status !== "all" && company.status !== status) return false
    if (!q) return true
    const text = [
      company.name,
      company.description,
      company.group,
      company.industry,
      ...(projectsByCompany.get(company.id) ?? []).map((p) => p.name),
    ]
    return text.some((value) => value?.toLowerCase().includes(q))
  })
  const attachedProjects = toDelete ? (projectsByCompany.get(toDelete.id)?.length ?? 0) : 0

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{info.label}</h1>
          <p className="text-muted-foreground">{info.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search companies or projects"
              className="pl-8"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <Select value={status} onValueChange={(value) => setStatus(value as CompanyStatus | "all")}>
            <SelectTrigger className="w-32" aria-label="Filter by status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {(Object.keys(info.statuses) as CompanyStatus[]).map((key) => (
                <SelectItem key={key} value={key}>
                  {info.statuses[key]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button asChild>
            <Link href={newCompanyHref(side)}>
              <PlusCircle className="mr-2 h-4 w-4" />
              Add {info.singular}
            </Link>
          </Button>
        </div>
      </div>

      {groupCompanies(visible).map(([group, members]) => (
        <section key={group} aria-label={group}>
          <h2 className="mb-3 text-sm font-semibold">
            {group} <span className="font-normal text-muted-foreground">{members.length}</span>
          </h2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {members.map((company) => (
              <CompanyCard
                key={company.id}
                company={company}
                projects={projectsByCompany.get(company.id) ?? []}
                onMoveSide={(c) => updateBusiness(c.id, { side: side === "portfolio" ? "client" : "portfolio" })}
                onDelete={setToDelete}
              />
            ))}
          </div>
        </section>
      ))}

      {visible.length === 0 && (
        <div className="rounded-lg border p-8 text-center">
          <h3 className="text-lg font-medium">
            {companies.length > 0 ? "Nothing matches" : `No ${side === "client" ? "clients" : "portfolio companies"} yet`}
          </h3>
          <p className="mt-2 text-sm text-muted-foreground">
            {companies.length > 0 ? (
              "Try a different search or status."
            ) : (
              <>
                Add one above, or load a file from{" "}
                <Link href="/settings" className="underline">
                  Settings, Import backup
                </Link>
                .
              </>
            )}
          </p>
          {side === "client" && companies.length === 0 && people.length > 0 && (
            <p className="mt-2 text-sm text-muted-foreground">
              Looking for people you saved earlier? They are in{" "}
              <Link href="/contacts" className="underline">
                People
              </Link>
              .
            </p>
          )}
        </div>
      )}

      <AlertDialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {toDelete?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This cannot be undone.
              {attachedProjects > 0 &&
                ` Its ${attachedProjects} project${attachedProjects === 1 ? "" : "s"} will stay in All projects without a company.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => toDelete && deleteBusiness(toDelete.id)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
