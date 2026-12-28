import { generateId } from "@/lib/utils"
import { CMS_STORE, canUseIndexedDb, idbDelete, idbGetAll, idbPut } from "@/lib/entity-idb"
import { matchesScope, type EntityScope, type EntityType } from "@/lib/entity-scope"

export const CMS_META_KEY = "macrum_entity_cms"

export type CmsStatus = "draft" | "review" | "published" | "archived"
export type CmsType = "page" | "brief" | "sop" | "update" | "landing" | "doc"

export const CMS_TYPES: { value: CmsType; label: string }[] = [
  { value: "page", label: "Page" },
  { value: "brief", label: "Brief" },
  { value: "sop", label: "SOP" },
  { value: "update", label: "Update" },
  { value: "landing", label: "Landing copy" },
  { value: "doc", label: "Doc" },
]

export const CMS_STATUSES: CmsStatus[] = ["draft", "review", "published", "archived"]

export interface CmsEntry {
  id: string
  userId: string
  entityType: EntityType
  entityId: string
  title: string
  slug: string
  type: CmsType
  status: CmsStatus
  tags: string[]
  body: string
  fileIds: string[]
  createdAt: string
  updatedAt: string
}

export function slugify(title: string): string {
  const slug = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return slug || "page"
}

function readCache(): CmsEntry[] {
  if (typeof window === "undefined") return []
  try {
    const raw = localStorage.getItem(CMS_META_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as CmsEntry[]) : []
  } catch {
    return []
  }
}

function writeCache(items: CmsEntry[]) {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(CMS_META_KEY, JSON.stringify(items))
  } catch {
    // IndexedDB remains the source of truth when localStorage is full.
  }
}

export async function loadCmsEntries(userId: string): Promise<CmsEntry[]> {
  if (!canUseIndexedDb()) return readCache().filter((item) => item.userId === userId)
  const stored = await idbGetAll<CmsEntry>(CMS_STORE)
  const mine = stored.filter((item) => item.userId === userId)
  const source = mine.length > 0 ? mine : readCache().filter((item) => item.userId === userId)
  if (mine.length === 0 && source.length > 0) {
    for (const entry of source) await idbPut(CMS_STORE, entry)
  }
  const others = readCache().filter((item) => item.userId !== userId)
  writeCache([...others, ...source])
  return source
}

export function uniqueSlug(entries: CmsEntry[], scope: EntityScope, title: string, ignoreId?: string): string {
  const base = slugify(title)
  const taken = new Set(
    entries.filter((entry) => matchesScope(entry, scope) && entry.id !== ignoreId).map((entry) => entry.slug),
  )
  if (!taken.has(base)) return base
  let n = 2
  while (taken.has(`${base}-${n}`)) n += 1
  return `${base}-${n}`
}

export async function saveCmsEntry(entry: CmsEntry): Promise<CmsEntry> {
  const next = { ...entry, updatedAt: new Date().toISOString() }
  if (canUseIndexedDb()) await idbPut(CMS_STORE, next)
  writeCache([...readCache().filter((item) => item.id !== next.id), next])
  return next
}

export function newCmsEntry(userId: string, scope: EntityScope, title: string, existing: CmsEntry[]): CmsEntry {
  const now = new Date().toISOString()
  return {
    id: generateId(),
    userId,
    entityType: scope.entityType,
    entityId: scope.entityId,
    title: title.trim() || "Untitled",
    slug: uniqueSlug(existing, scope, title),
    type: "page",
    status: "draft",
    tags: [],
    body: "",
    fileIds: [],
    createdAt: now,
    updatedAt: now,
  }
}

export async function deleteCmsEntry(id: string): Promise<void> {
  if (canUseIndexedDb()) await idbDelete(CMS_STORE, id)
  writeCache(readCache().filter((item) => item.id !== id))
}

export async function purgeCmsForScope(userId: string, scope: EntityScope): Promise<void> {
  if (canUseIndexedDb()) {
    const stored = await idbGetAll<CmsEntry>(CMS_STORE)
    for (const entry of stored) {
      if (entry.userId === userId && matchesScope(entry, scope)) await idbDelete(CMS_STORE, entry.id)
    }
  }
  writeCache(readCache().filter((item) => !(item.userId === userId && matchesScope(item, scope))))
}
