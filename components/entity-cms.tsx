"use client"

import { useMemo, useState } from "react"
import { Plus, Search } from "lucide-react"
import { MarkdownPreview } from "@/components/markdown-preview"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useEntityWorkspace } from "@/context/entity-workspace-context"
import { CMS_STATUSES, CMS_TYPES, type CmsEntry, type CmsStatus, type CmsType } from "@/lib/entity-cms"
import { ENTITY_LABEL, type EntityScope } from "@/lib/entity-scope"

/** Mini CMS for pages, briefs, SOPs, and docs attached to one company, project, or task. */
export function EntityCms({ entityType, entityId }: EntityScope) {
  const scope = { entityType, entityId }
  const { ready, pagesFor, filesFor, createPage, updatePage, removePage } = useEntityWorkspace()
  const pages = pagesFor(scope)
  const files = filesFor(scope)
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState<CmsStatus | "all">("all")
  const [type, setType] = useState<CmsType | "all">("all")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draftTitle, setDraftTitle] = useState("")

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return pages
      .filter((page) => (status === "all" ? true : page.status === status))
      .filter((page) => (type === "all" ? true : page.type === type))
      .filter(
        (page) =>
          !q ||
          page.title.toLowerCase().includes(q) ||
          page.slug.toLowerCase().includes(q) ||
          page.body.toLowerCase().includes(q) ||
          page.tags.some((tag) => tag.toLowerCase().includes(q)),
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }, [pages, query, status, type])

  const selected = pages.find((page) => page.id === selectedId) ?? filtered[0]

  const add = async () => {
    const created = await createPage(scope, draftTitle || "Untitled")
    setDraftTitle("")
    setSelectedId(created.id)
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <div className="space-y-3">
        <div className="flex gap-2">
          <Input
            value={draftTitle}
            onChange={(event) => setDraftTitle(event.target.value)}
            placeholder={`New ${ENTITY_LABEL[entityType]} page`}
            aria-label="New page title"
          />
          <Button size="icon" onClick={() => void add()} aria-label="Create page">
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            className="pl-8"
            placeholder="Search pages"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Select value={status} onValueChange={(value) => setStatus(value as CmsStatus | "all")}>
            <SelectTrigger aria-label="Filter by status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {CMS_STATUSES.map((value) => (
                <SelectItem key={value} value={value}>
                  {value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={type} onValueChange={(value) => setType(value as CmsType | "all")}>
            <SelectTrigger aria-label="Filter by type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              {CMS_TYPES.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {!ready ? (
          <p className="text-sm text-muted-foreground">Loading pages…</p>
        ) : filtered.length === 0 ? (
          <p className="rounded-lg border p-4 text-sm text-muted-foreground">No pages match.</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {filtered.map((page) => (
              <li key={page.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(page.id)}
                  className={`w-full px-3 py-2 text-left ${selected?.id === page.id ? "bg-muted" : "hover:bg-muted/50"}`}
                >
                  <p className="truncate text-sm font-medium">{page.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {page.type} · {page.status}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {selected ? (
        <PageEditor
          page={selected}
          files={files}
          onChange={(updates) => void updatePage(selected.id, updates)}
          onDelete={() => {
            if (confirm(`Delete "${selected.title}"?`)) {
              void removePage(selected.id)
              setSelectedId(null)
            }
          }}
        />
      ) : (
        <div className="rounded-lg border p-8 text-center text-sm text-muted-foreground">
          Create a page, brief, SOP, or doc for this {ENTITY_LABEL[entityType]}.
        </div>
      )}
    </div>
  )
}

function PageEditor({
  page,
  files,
  onChange,
  onDelete,
}: {
  page: CmsEntry
  files: { id: string; name: string }[]
  onChange: (updates: Partial<CmsEntry>) => void
  onDelete: () => void
}) {
  return (
    <div className="space-y-4 rounded-lg border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-semibold">{page.title}</h3>
          <p className="text-xs text-muted-foreground">Updated {new Date(page.updatedAt).toLocaleString()}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {page.status !== "published" && (
            <Button size="sm" onClick={() => onChange({ status: "published" })}>
              Publish
            </Button>
          )}
          {page.status === "published" && (
            <Button size="sm" variant="outline" onClick={() => onChange({ status: "draft" })}>
              Unpublish
            </Button>
          )}
          {page.status !== "archived" && (
            <Button size="sm" variant="outline" onClick={() => onChange({ status: "archived" })}>
              Archive
            </Button>
          )}
          <Button size="sm" variant="destructive" onClick={onDelete}>
            Delete
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`cms-title-${page.id}`}>Title</Label>
          <Input id={`cms-title-${page.id}`} value={page.title} onChange={(event) => onChange({ title: event.target.value })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`cms-slug-${page.id}`}>Slug</Label>
          <Input id={`cms-slug-${page.id}`} value={page.slug} onChange={(event) => onChange({ slug: event.target.value })} />
        </div>
        <div className="space-y-2">
          <Label>Type</Label>
          <Select value={page.type} onValueChange={(value) => onChange({ type: value as CmsType })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CMS_TYPES.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Status</Label>
          <Select value={page.status} onValueChange={(value) => onChange({ status: value as CmsStatus })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CMS_STATUSES.map((value) => (
                <SelectItem key={value} value={value}>
                  {value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`cms-tags-${page.id}`}>Tags</Label>
        <Input
          id={`cms-tags-${page.id}`}
          value={page.tags.join(", ")}
          onChange={(event) =>
            onChange({
              tags: event.target.value
                .split(",")
                .map((tag) => tag.trim())
                .filter(Boolean),
            })
          }
          placeholder="launch, internal"
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`cms-body-${page.id}`}>Markdown</Label>
          <Textarea
            id={`cms-body-${page.id}`}
            rows={14}
            value={page.body}
            onChange={(event) => onChange({ body: event.target.value })}
            placeholder="# Heading&#10;&#10;Write the brief, SOP, or page here."
          />
        </div>
        <div className="space-y-2">
          <Label>Live preview</Label>
          <div className="min-h-[18rem] rounded-md border p-3">
            <MarkdownPreview source={page.body} />
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label>Attached files</Label>
        {files.length === 0 ? (
          <p className="text-sm text-muted-foreground">Upload files on the Files tab, then attach them here.</p>
        ) : (
          <ul className="space-y-1">
            {files.map((file) => {
              const checked = page.fileIds.includes(file.id)
              return (
                <li key={file.id}>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        onChange({
                          fileIds: checked ? page.fileIds.filter((id) => id !== file.id) : [...page.fileIds, file.id],
                        })
                      }
                    />
                    {file.name}
                  </label>
                </li>
              )
            })}
          </ul>
        )}
        {page.fileIds.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {page.fileIds.map((id) => {
              const file = files.find((item) => item.id === id)
              return file ? (
                <Badge key={id} variant="secondary">
                  {file.name}
                </Badge>
              ) : null
            })}
          </div>
        )}
      </div>
    </div>
  )
}
