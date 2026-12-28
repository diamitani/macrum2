"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { toast } from "@/components/ui/use-toast"
import { useAuth } from "@/context/auth-context"
import {
  deleteCmsEntry,
  loadCmsEntries,
  newCmsEntry,
  purgeCmsForScope,
  saveCmsEntry,
  uniqueSlug,
  type CmsEntry,
} from "@/lib/entity-cms"
import {
  deleteStoredFile,
  loadFileMeta,
  purgeFilesForScope,
  readFileBlob,
  saveUploadedFile,
  updateFileMeta,
  type EntityFileMeta,
} from "@/lib/entity-files"
import { matchesScope, type EntityScope } from "@/lib/entity-scope"

interface EntityWorkspaceType {
  ready: boolean
  files: EntityFileMeta[]
  pages: CmsEntry[]
  filesFor: (scope: EntityScope) => EntityFileMeta[]
  pagesFor: (scope: EntityScope) => CmsEntry[]
  uploadFiles: (scope: EntityScope, list: FileList | File[]) => Promise<void>
  renameFile: (id: string, name: string) => Promise<void>
  tagFile: (id: string, tags: string[]) => Promise<void>
  updateFile: (id: string, updates: { name?: string; tags?: string[] }) => Promise<void>
  removeFile: (id: string) => Promise<void>
  downloadFile: (id: string) => Promise<void>
  openFile: (id: string) => Promise<{ meta: EntityFileMeta; blob: Blob; url: string } | undefined>
  createPage: (scope: EntityScope, title: string) => Promise<CmsEntry>
  updatePage: (id: string, updates: Partial<CmsEntry>) => Promise<void>
  removePage: (id: string) => Promise<void>
  purgeScope: (scope: EntityScope) => Promise<void>
}

const EntityWorkspaceContext = createContext<EntityWorkspaceType | undefined>(undefined)

export function EntityWorkspaceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const userId = user?.id ?? ""
  const [ready, setReady] = useState(false)
  const [files, setFiles] = useState<EntityFileMeta[]>([])
  const [pages, setPages] = useState<CmsEntry[]>([])
  const pagesRef = useRef(pages)
  pagesRef.current = pages
  const pageWrites = useRef(new Map<string, Promise<unknown>>())

  useEffect(() => {
    let cancelled = false
    setReady(false)
    setFiles([])
    setPages([])
    if (!userId) {
      setReady(true)
      return
    }
    Promise.all([loadFileMeta(userId), loadCmsEntries(userId)])
      .then(([nextFiles, nextPages]) => {
        if (cancelled) return
        setFiles(nextFiles)
        setPages(nextPages)
        setReady(true)
      })
      .catch((error) => {
        console.error("Could not load files or pages:", error)
        if (!cancelled) {
          toast({
            title: "Could not load files",
            description: "This browser blocked local file storage. Try again, or use another browser.",
            variant: "destructive",
          })
          setReady(true)
        }
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  const filesFor = useCallback((scope: EntityScope) => files.filter((file) => matchesScope(file, scope)), [files])
  const pagesFor = useCallback((scope: EntityScope) => pages.filter((page) => matchesScope(page, scope)), [pages])

  const uploadFiles = useCallback(
    async (scope: EntityScope, list: FileList | File[]) => {
      if (!userId) return
      const incoming = Array.from(list)
      const saved: EntityFileMeta[] = []
      for (const file of incoming) {
        try {
          saved.push(await saveUploadedFile(userId, scope, file))
        } catch (error) {
          toast({
            title: "Upload failed",
            description: error instanceof Error ? error.message : `Could not save ${file.name}.`,
            variant: "destructive",
          })
        }
      }
      if (saved.length) {
        setFiles((prev) => [...saved, ...prev])
        toast({ title: saved.length === 1 ? "File uploaded" : `${saved.length} files uploaded` })
      }
    },
    [userId],
  )

  const renameFile = useCallback(async (id: string, name: string) => {
    const next = await updateFileMeta(id, { name })
    if (next) setFiles((prev) => prev.map((file) => (file.id === id ? next : file)))
  }, [])

  const tagFile = useCallback(async (id: string, tags: string[]) => {
    const next = await updateFileMeta(id, { tags })
    if (next) setFiles((prev) => prev.map((file) => (file.id === id ? next : file)))
  }, [])

  const updateFile = useCallback(async (id: string, updates: { name?: string; tags?: string[] }) => {
    const next = await updateFileMeta(id, updates)
    if (next) setFiles((prev) => prev.map((file) => (file.id === id ? next : file)))
  }, [])

  const removeFile = useCallback(async (id: string) => {
    await deleteStoredFile(id)
    setFiles((prev) => prev.filter((file) => file.id !== id))
    setPages((prev) => prev.map((page) => ({ ...page, fileIds: page.fileIds.filter((fileId) => fileId !== id) })))
    toast({ title: "File deleted" })
  }, [])

  const openFile = useCallback(async (id: string) => {
    const found = await readFileBlob(id)
    if (!found) return undefined
    return { ...found, url: URL.createObjectURL(found.blob) }
  }, [])

  const downloadFile = useCallback(async (id: string) => {
    const found = await readFileBlob(id)
    if (!found) {
      toast({ title: "File missing", description: "It may have been removed from this browser.", variant: "destructive" })
      return
    }
    const url = URL.createObjectURL(found.blob)
    const link = document.createElement("a")
    link.href = url
    link.download = found.meta.name
    link.click()
    URL.revokeObjectURL(url)
  }, [])

  const createPage = useCallback(
    async (scope: EntityScope, title: string) => {
      const entry = newCmsEntry(userId, scope, title, pages)
      const saved = await saveCmsEntry(entry)
      setPages((prev) => [saved, ...prev])
      return saved
    },
    [pages, userId],
  )

  const updatePage = useCallback(async (id: string, updates: Partial<CmsEntry>) => {
    const previous = pageWrites.current.get(id) ?? Promise.resolve()
    const run = previous.then(async () => {
      const current = pagesRef.current.find((page) => page.id === id)
      if (!current) return
      const title = updates.title !== undefined ? updates.title : current.title
      const next: CmsEntry = {
        ...current,
        ...updates,
        id: current.id,
        userId: current.userId,
        entityType: current.entityType,
        entityId: current.entityId,
        title,
        slug: uniqueSlug(pagesRef.current, current, updates.slug?.trim() || title.trim() || current.title, current.id),
      }
      pagesRef.current = pagesRef.current.map((page) => (page.id === id ? next : page))
      const saved = await saveCmsEntry(next)
      pagesRef.current = pagesRef.current.map((page) => (page.id === id ? saved : page))
      setPages(pagesRef.current)
    })
    pageWrites.current.set(id, run)
    await run
  }, [])

  const removePage = useCallback(async (id: string) => {
    await deleteCmsEntry(id)
    setPages((prev) => prev.filter((page) => page.id !== id))
    toast({ title: "Page deleted" })
  }, [])

  const purgeScope = useCallback(
    async (scope: EntityScope) => {
      if (!userId) return
      await Promise.all([purgeFilesForScope(userId, scope), purgeCmsForScope(userId, scope)])
      setFiles((prev) => prev.filter((file) => !matchesScope(file, scope)))
      setPages((prev) => prev.filter((page) => !matchesScope(page, scope)))
    },
    [userId],
  )

  const value = useMemo(
    () => ({
      ready,
      files,
      pages,
      filesFor,
      pagesFor,
      uploadFiles,
      renameFile,
      tagFile,
      updateFile,
      removeFile,
      downloadFile,
      openFile,
      createPage,
      updatePage,
      removePage,
      purgeScope,
    }),
    [
      ready,
      files,
      pages,
      filesFor,
      pagesFor,
      uploadFiles,
      renameFile,
      tagFile,
      updateFile,
      removeFile,
      downloadFile,
      openFile,
      createPage,
      updatePage,
      removePage,
      purgeScope,
    ],
  )

  return <EntityWorkspaceContext.Provider value={value}>{children}</EntityWorkspaceContext.Provider>
}

export function useEntityWorkspace() {
  const context = useContext(EntityWorkspaceContext)
  if (!context) throw new Error("useEntityWorkspace must be used within an EntityWorkspaceProvider")
  return context
}
