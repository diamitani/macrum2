import { generateId } from "@/lib/utils"
import { CMS_STORE, FILES_STORE, canUseIndexedDb, idbDelete, idbGet, idbGetAll, idbPut } from "@/lib/entity-idb"
import { matchesScope, type EntityScope, type EntityType } from "@/lib/entity-scope"

export const FILE_META_KEY = "macrum_entity_files"
export const MAX_FILE_BYTES = 25 * 1024 * 1024

export interface EntityFileMeta {
  id: string
  userId: string
  entityType: EntityType
  entityId: string
  name: string
  mime: string
  size: number
  tags: string[]
  createdAt: string
  updatedAt: string
}

interface StoredFile extends EntityFileMeta {
  blob: Blob
}

function readMetaCache(): EntityFileMeta[] {
  if (typeof window === "undefined") return []
  try {
    const raw = localStorage.getItem(FILE_META_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as EntityFileMeta[]) : []
  } catch {
    return []
  }
}

function writeMetaCache(items: EntityFileMeta[]) {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(FILE_META_KEY, JSON.stringify(items))
  } catch {
    // Quota or private mode: IndexedDB still holds the files.
  }
}

function metaOf(file: StoredFile): EntityFileMeta {
  const { blob: _blob, ...meta } = file
  return meta
}

export async function loadFileMeta(userId: string): Promise<EntityFileMeta[]> {
  if (!canUseIndexedDb()) return readMetaCache().filter((item) => item.userId === userId)
  const stored = await idbGetAll<StoredFile>(FILES_STORE)
  const mine = stored.filter((item) => item.userId === userId).map(metaOf)
  const others = readMetaCache().filter((item) => item.userId !== userId)
  writeMetaCache([...others, ...mine])
  return mine
}

export async function saveUploadedFile(
  userId: string,
  scope: EntityScope,
  file: File,
): Promise<EntityFileMeta> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error(`"${file.name}" is larger than 25 MB.`)
  }
  const now = new Date().toISOString()
  const record: StoredFile = {
    id: generateId(),
    userId,
    entityType: scope.entityType,
    entityId: scope.entityId,
    name: file.name,
    mime: file.type || "application/octet-stream",
    size: file.size,
    tags: [],
    createdAt: now,
    updatedAt: now,
    blob: file,
  }
  await idbPut(FILES_STORE, record)
  const meta = metaOf(record)
  writeMetaCache([...readMetaCache().filter((item) => item.id !== meta.id), meta])
  return meta
}

const fileWrites = new Map<string, Promise<unknown>>()

export async function updateFileMeta(
  id: string,
  updates: Partial<Pick<EntityFileMeta, "name" | "tags">>,
): Promise<EntityFileMeta | undefined> {
  const previous = fileWrites.get(id) ?? Promise.resolve()
  const run = previous.then(async () => {
    const stored = await idbGet<StoredFile>(FILES_STORE, id)
    if (!stored) return undefined
    const next: StoredFile = {
      ...stored,
      name: updates.name?.trim() || stored.name,
      tags: updates.tags ?? stored.tags,
      updatedAt: new Date().toISOString(),
    }
    await idbPut(FILES_STORE, next)
    const meta = metaOf(next)
    writeMetaCache(readMetaCache().map((item) => (item.id === id ? meta : item)))
    return meta
  })
  const queued = run.finally(() => {
    if (fileWrites.get(id) === queued) fileWrites.delete(id)
  })
  fileWrites.set(id, queued)
  return run
}

export async function readFileBlob(id: string): Promise<{ meta: EntityFileMeta; blob: Blob } | undefined> {
  const stored = await idbGet<StoredFile>(FILES_STORE, id)
  if (!stored) return undefined
  return { meta: metaOf(stored), blob: stored.blob }
}

export async function deleteStoredFile(id: string): Promise<void> {
  await idbDelete(FILES_STORE, id)
  writeMetaCache(readMetaCache().filter((item) => item.id !== id))
}

export async function purgeFilesForScope(userId: string, scope: EntityScope): Promise<void> {
  if (!canUseIndexedDb()) {
    writeMetaCache(readMetaCache().filter((item) => !(item.userId === userId && matchesScope(item, scope))))
    return
  }
  const stored = await idbGetAll<StoredFile>(FILES_STORE)
  const gone = stored.filter((item) => item.userId === userId && matchesScope(item, scope))
  for (const file of gone) await idbDelete(FILES_STORE, file.id)
  writeMetaCache(readMetaCache().filter((item) => !(item.userId === userId && matchesScope(item, scope))))
}

export function previewKind(mime: string, name: string): "image" | "pdf" | "text" | "none" {
  if (mime.startsWith("image/")) return "image"
  if (mime === "application/pdf" || name.toLowerCase().endsWith(".pdf")) return "pdf"
  if (
    mime.startsWith("text/") ||
    mime === "application/json" ||
    /\.(txt|md|csv|json|log)$/i.test(name)
  ) {
    return "text"
  }
  return "none"
}

export { CMS_STORE }
