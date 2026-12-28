"use client"

import { Trash2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { pillarLabel } from "@/components/content-creator/pillars"
import type { ContentDraft } from "@/context/content-creator-context"
import { formatDateTime } from "@/lib/utils"

interface DraftListProps {
  drafts: ContentDraft[]
  selectedId: string | null
  onSelect: (draft: ContentDraft) => void
  onDelete: (draftId: string) => void
}

export function DraftList({ drafts, selectedId, onSelect, onDelete }: DraftListProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Saved drafts</CardTitle>
        <CardDescription>Drafts stay in this browser and are scoped to the selected business.</CardDescription>
      </CardHeader>
      <CardContent>
        {drafts.length === 0 ? (
          <p className="text-sm text-muted-foreground">No drafts yet for this business.</p>
        ) : (
          <ul className="space-y-2">
            {drafts.map((draft) => (
              <li key={draft.id}>
                <div
                  className={`flex items-start justify-between gap-2 rounded-lg border p-3 ${
                    selectedId === draft.id ? "border-primary bg-muted" : ""
                  }`}
                >
                  <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onSelect(draft)}>
                    <p className="truncate text-sm font-medium">{draft.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {pillarLabel(draft.pillar)} · {draft.platform} · {formatDateTime(draft.updatedAt)}
                    </p>
                    <Badge variant="outline" className="mt-2">
                      Draft
                    </Badge>
                  </button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete ${draft.title}`}
                    onClick={() => onDelete(draft.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
