"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ShieldCheck } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { DraftComposer, type GeneratedDraft } from "@/components/content-creator/draft-composer"
import { DraftList } from "@/components/content-creator/draft-list"
import { DraftPreview } from "@/components/content-creator/draft-preview"
import { useBusinesses } from "@/context/business-context"
import { useContentDrafts, type ContentDraft, type ContentPillar } from "@/context/content-creator-context"

export function ContentCreatorWorkspace() {
  const { businesses, isLoading: businessesLoading } = useBusinesses()
  const { isLoading: draftsLoading, addDraft, updateDraft, deleteDraft, getDraftsByBusinessId } = useContentDrafts()
  const [businessId, setBusinessId] = useState("")
  const [preview, setPreview] = useState<GeneratedDraft | null>(null)
  const [previewMeta, setPreviewMeta] = useState<{ pillar: ContentPillar; platform: string; brief: string } | null>(
    null,
  )
  const [selectedDraftId, setSelectedDraftId] = useState<string | null>(null)

  useEffect(() => {
    if (!businessId && businesses.length > 0) {
      setBusinessId(businesses[0].id)
    }
  }, [businessId, businesses])

  const businessDrafts = useMemo(
    () => (businessId ? getDraftsByBusinessId(businessId) : []),
    [businessId, getDraftsByBusinessId],
  )

  const handleBusinessChange = (nextId: string) => {
    setBusinessId(nextId)
    setPreview(null)
    setPreviewMeta(null)
    setSelectedDraftId(null)
  }

  const handleGenerated = (
    draft: GeneratedDraft,
    meta: { pillar: ContentPillar; platform: string; brief: string },
  ) => {
    setPreview(draft)
    setPreviewMeta(meta)
    setSelectedDraftId(null)
  }

  const handleSelect = (draft: ContentDraft) => {
    setSelectedDraftId(draft.id)
    setPreview({
      title: draft.title,
      hook: draft.hook,
      script: draft.script,
      caption: draft.caption,
      cta: draft.cta,
      notes: draft.notes,
    })
    setPreviewMeta({ pillar: draft.pillar, platform: draft.platform, brief: draft.brief })
  }

  const handleSave = async () => {
    if (!preview || !previewMeta || !businessId) return
    if (selectedDraftId) {
      await updateDraft(selectedDraftId, preview)
      return
    }
    const saved = await addDraft({
      businessId,
      pillar: previewMeta.pillar,
      platform: previewMeta.platform,
      brief: previewMeta.brief,
      ...preview,
    })
    if (saved) setSelectedDraftId(saved.id)
  }

  if (businessesLoading || draftsLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <p className="text-sm text-muted-foreground">Loading content workspace...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Content Creator</h1>
          <p className="text-muted-foreground">
            Draft short-form video, comedy, and outreach packages for one business at a time.
          </p>
        </div>
      </div>

      <Alert>
        <ShieldCheck className="h-4 w-4" />
        <AlertTitle>Drafts only</AlertTitle>
        <AlertDescription>
          This workspace writes reviewable copy. It does not post, comment, send DMs, schedule, or update a CRM.
          Approve each item yourself before anything goes live.
        </AlertDescription>
      </Alert>

      {businesses.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <p className="text-sm text-muted-foreground">Add a company first so drafts can stay scoped to a business.</p>
          <Button asChild className="mt-4">
            <Link href="/businesses/new">Add a company</Link>
          </Button>
        </div>
      ) : (
        <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
          <div className="min-w-0 space-y-6">
            <DraftComposer
              businessId={businessId}
              onBusinessChange={handleBusinessChange}
              onGenerated={handleGenerated}
            />
            {preview ? (
              <DraftPreview
                draft={preview}
                onChange={setPreview}
                onSave={handleSave}
                canSave={Boolean(businessId && preview.title.trim())}
              />
            ) : (
              <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                Generate a draft or open a saved one to edit it here.
              </div>
            )}
          </div>
          <DraftList
            drafts={businessDrafts}
            selectedId={selectedDraftId}
            onSelect={handleSelect}
            onDelete={async (draftId) => {
              await deleteDraft(draftId)
              if (selectedDraftId === draftId) {
                setSelectedDraftId(null)
                setPreview(null)
                setPreviewMeta(null)
              }
            }}
          />
        </div>
      )}
    </div>
  )
}
