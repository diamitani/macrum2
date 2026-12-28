import { HealthBadge } from "@/components/health-badge"
import { cn } from "@/lib/utils"
import type { StatusSnapshot } from "@/lib/status-page"

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })

/** The page a client opens. Also used as the preview before publishing. */
export function StatusPageView({
  snapshot,
  publishedAt,
  embedded = false,
}: {
  snapshot: StatusSnapshot
  publishedAt?: string
  /** Shown inside another page, so headings sit one level lower. */
  embedded?: boolean
}) {
  const Title = embedded ? "h3" : "h1"
  const ProjectTitle = embedded ? "h4" : "h2"
  return (
    <article className="mx-auto w-full max-w-2xl">
      <Title className={cn("text-balance font-semibold tracking-tight", embedded ? "text-2xl" : "text-3xl")}>
        {snapshot.company}
      </Title>
      <p className="mt-2 text-sm text-muted-foreground">
        Project status{snapshot.from && ` from ${snapshot.from}`}
        {publishedAt && `, updated ${day(publishedAt)}`}
      </p>
      {snapshot.message && <p className="mt-6 whitespace-pre-wrap leading-relaxed">{snapshot.message}</p>}
      <ul className="mt-8 divide-y border-y">
        {snapshot.projects.map((project, index) => (
          <li key={index} className="py-6">
            <div className="flex flex-wrap items-center gap-3">
              <ProjectTitle className="text-lg font-semibold">{project.name}</ProjectTitle>
              {project.health && <HealthBadge health={project.health} />}
            </div>
            {project.note && <p className="mt-2 whitespace-pre-wrap leading-relaxed">{project.note}</p>}
            {project.total > 0 && (
              <div
                className="mt-4 h-2 overflow-hidden rounded-full bg-muted"
                role="img"
                aria-label={`${project.done} of ${project.total} tasks done`}
              >
                <div className="h-full bg-emerald-600" style={{ width: `${(project.done / project.total) * 100}%` }} />
              </div>
            )}
            <p className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
              <span>{project.stage}</span>
              {project.total > 0 && (
                <span>
                  {project.done} of {project.total} tasks done
                </span>
              )}
              {project.due && <span>Due {day(project.due)}</span>}
            </p>
          </li>
        ))}
      </ul>
    </article>
  )
}
