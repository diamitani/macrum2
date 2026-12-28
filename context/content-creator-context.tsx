"use client"

import type React from "react"
import { createContext, useContext, useState, useEffect, useCallback } from "react"
import { generateId } from "@/lib/utils"
import { toast } from "@/components/ui/use-toast"

export type ContentPillar = "viral-short-form" | "comedy-skits-memes" | "outreach-comment-dm"

export interface ContentDraft {
  id: string
  businessId: string
  pillar: ContentPillar
  platform: string
  brief: string
  title: string
  hook: string
  script: string
  caption: string
  cta: string
  notes: string
  status: "draft"
  createdAt: string
  updatedAt: string
}

interface ContentCreatorContextType {
  drafts: ContentDraft[]
  isLoading: boolean
  addDraft: (draftData: Omit<ContentDraft, "id" | "createdAt" | "updatedAt" | "status">) => Promise<ContentDraft | null>
  updateDraft: (draftId: string, updates: Partial<ContentDraft>) => Promise<ContentDraft | null>
  deleteDraft: (draftId: string) => Promise<boolean>
  getDraftById: (draftId: string) => ContentDraft | undefined
  getDraftsByBusinessId: (businessId: string) => ContentDraft[]
}

const ContentCreatorContext = createContext<ContentCreatorContextType | undefined>(undefined)

const CONTENT_DRAFTS_STORAGE_KEY = "macrum_content_drafts"

function isContentDraft(value: unknown): value is ContentDraft {
  if (!value || typeof value !== "object") return false
  const draft = value as ContentDraft
  return Boolean(draft.id && draft.businessId && draft.title)
}

export const ContentCreatorProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [drafts, setDrafts] = useState<ContentDraft[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    try {
      const stored = localStorage.getItem(CONTENT_DRAFTS_STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        setDrafts(Array.isArray(parsed) ? parsed.filter(isContentDraft) : [])
      }
    } catch (error) {
      console.error("Failed to load content drafts from localStorage:", error)
      toast({
        title: "Error",
        description: "Could not load content drafts. Your draft data might be corrupted.",
        variant: "destructive",
      })
      localStorage.removeItem(CONTENT_DRAFTS_STORAGE_KEY)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!isLoading) {
      try {
        localStorage.setItem(CONTENT_DRAFTS_STORAGE_KEY, JSON.stringify(drafts))
      } catch (error) {
        console.error("Failed to save content drafts to localStorage:", error)
        toast({
          title: "Error",
          description: "Could not save content drafts. Please try again.",
          variant: "destructive",
        })
      }
    }
  }, [drafts, isLoading])

  const addDraft = useCallback(
    async (
      draftData: Omit<ContentDraft, "id" | "createdAt" | "updatedAt" | "status">,
    ): Promise<ContentDraft | null> => {
      if (!draftData.businessId) {
        toast({ title: "Error", description: "Choose a business before saving a draft.", variant: "destructive" })
        return null
      }
      if (!draftData.title.trim()) {
        toast({ title: "Error", description: "A draft needs a title.", variant: "destructive" })
        return null
      }
      const now = new Date().toISOString()
      const newDraft: ContentDraft = {
        ...draftData,
        id: generateId(),
        title: draftData.title.trim(),
        status: "draft",
        createdAt: now,
        updatedAt: now,
      }
      setDrafts((prev) => [newDraft, ...prev])
      toast({ title: "Draft saved", description: `"${newDraft.title}" is stored for this business.` })
      return newDraft
    },
    [],
  )

  const updateDraft = useCallback(
    async (draftId: string, updates: Partial<ContentDraft>): Promise<ContentDraft | null> => {
      const existing = drafts.find((draft) => draft.id === draftId)
      if (!existing) {
        toast({ title: "Error", description: "Draft not found for update.", variant: "destructive" })
        return null
      }
      const updated: ContentDraft = {
        ...existing,
        ...updates,
        id: existing.id,
        businessId: existing.businessId,
        status: "draft",
        updatedAt: new Date().toISOString(),
      }
      setDrafts((prev) => prev.map((draft) => (draft.id === draftId ? updated : draft)))
      toast({ title: "Draft updated", description: `"${updated.title}" was updated.` })
      return updated
    },
    [drafts],
  )

  const deleteDraft = useCallback(
    async (draftId: string): Promise<boolean> => {
      const existing = drafts.find((draft) => draft.id === draftId)
      if (!existing) {
        toast({ title: "Error", description: "Draft not found for deletion.", variant: "destructive" })
        return false
      }
      setDrafts((prev) => prev.filter((draft) => draft.id !== draftId))
      toast({ title: "Draft deleted", description: `"${existing.title}" was removed.` })
      return true
    },
    [drafts],
  )

  const getDraftById = useCallback((draftId: string) => drafts.find((draft) => draft.id === draftId), [drafts])

  const getDraftsByBusinessId = useCallback(
    (businessId: string) => drafts.filter((draft) => draft.businessId === businessId),
    [drafts],
  )

  return (
    <ContentCreatorContext.Provider
      value={{
        drafts,
        isLoading,
        addDraft,
        updateDraft,
        deleteDraft,
        getDraftById,
        getDraftsByBusinessId,
      }}
    >
      {children}
    </ContentCreatorContext.Provider>
  )
}

export const useContentDrafts = () => {
  const context = useContext(ContentCreatorContext)
  if (context === undefined) {
    throw new Error("useContentDrafts must be used within a ContentCreatorProvider")
  }
  return context
}
