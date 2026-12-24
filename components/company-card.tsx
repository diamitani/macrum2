"use client"

import Link from "next/link"
import { ArrowLeftRight, ExternalLink, MoreHorizontal, Pencil, Trash } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { Business } from "@/context/business-context"
import type { Project } from "@/context/project-context"
import { currentHealth } from "@/lib/health"
import { SIDES, isOverdue, sideOf } from "@/lib/sides"
import { cn } from "@/lib/utils"

const VISIBLE_PROJECTS = 4

const STATUS_DOT: Record<Project["status"], string> = {
  planning: "bg-slate-400",
  "in-progress": "bg-blue-500",
  "in-review": "bg-amber-500",
  completed: "bg-emerald-500",
}

interface CompanyCardProps {
  company: Business
  projects: Project[]
  onMoveSide: (company: Business) => void
  onDelete: (company: Business) => void
}

export function CompanyCard({ company, projects, onMoveSide, onDelete }: CompanyCardProps) {
  const side = sideOf(company)
  const otherSide = side === "portfolio" ? "client" : "portfolio"
  const open = projects.filter((p) => p.status !== "completed")
  const overdue = open.filter(isOverdue).length
  const atRisk = open.filter((p) => ["at-risk", "off-track"].includes(currentHealth(p) ?? "")).length
  // Open work first, most recently touched at the top.
  const ordered = [...projects].sort(
    (a, b) =>
      Number(a.status === "completed") - Number(b.status === "completed") ||
      b.updatedAt.localeCompare(a.updatedAt),
  )
  const href = `/businesses/${company.id}`

  return (
    <Card className="flex h-full flex-col p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link href={href} className="font-semibold hover:underline">
            {company.name}
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge variant={company.status === "active" ? "default" : "secondary"}>
              {SIDES[side].statuses[company.status]}
            </Badge>
            <span>{open.length} open</span>
            {atRisk > 0 && <span className="font-medium text-amber-700 dark:text-amber-400">{atRisk} at risk</span>}
            {overdue > 0 && <span className="font-medium text-destructive">{overdue} overdue</span>}
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label={`Actions for ${company.name}`}>
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {company.website && (
              <DropdownMenuItem asChild>
                <a href={company.website} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Open website
                </a>
              </DropdownMenuItem>
            )}
            <DropdownMenuItem asChild>
              <Link href={`${href}/edit`}>
                <Pencil className="mr-2 h-4 w-4" />
                Edit
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onMoveSide(company)}>
              <ArrowLeftRight className="mr-2 h-4 w-4" />
              Move to {SIDES[otherSide].label}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive" onClick={() => onDelete(company)}>
              <Trash className="mr-2 h-4 w-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {company.description && (
        <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{company.description}</p>
      )}

      <ul className="mt-3 flex-1 space-y-1 border-t pt-3">
        {ordered.slice(0, VISIBLE_PROJECTS).map((project) => (
          <li key={project.id}>
            <Link
              href={`/projects/${project.id}`}
              className="flex items-center gap-2 rounded px-1 py-0.5 text-sm hover:bg-muted"
            >
              <span
                className={cn("h-2 w-2 shrink-0 rounded-full", STATUS_DOT[project.status])}
                title={project.status.replace("-", " ")}
              />
              <span className={cn("truncate", project.status === "completed" && "text-muted-foreground line-through")}>
                {project.name}
              </span>
            </Link>
          </li>
        ))}
        {projects.length === 0 && (
          <li>
            <Link
              href={`/projects/new?businessId=${company.id}`}
              className="px-1 text-sm text-muted-foreground hover:underline"
            >
              Add a first project
            </Link>
          </li>
        )}
        {projects.length > VISIBLE_PROJECTS && (
          <li>
            <Link href={href} className="px-1 text-xs text-muted-foreground hover:underline">
              {projects.length - VISIBLE_PROJECTS} more
            </Link>
          </li>
        )}
      </ul>
    </Card>
  )
}
