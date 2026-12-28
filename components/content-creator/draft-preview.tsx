"use client"

import { useState } from "react"
import { Check, Copy, Save } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { toast } from "@/components/ui/use-toast"
import type { GeneratedDraft } from "@/components/content-creator/draft-composer"

interface DraftPreviewProps {
  draft: GeneratedDraft
  onChange: (draft: GeneratedDraft) => void
  onSave: () => void
  canSave: boolean
}

export function DraftPreview({ draft, onChange, onSave, canSave }: DraftPreviewProps) {
  const [copied, setCopied] = useState(false)

  const update = (field: keyof GeneratedDraft, value: string) => {
    onChange({ ...draft, [field]: value })
  }

  const copyDraft = async () => {
    const text = [
      draft.title,
      "",
      `Hook: ${draft.hook}`,
      "",
      draft.script,
      "",
      `Caption: ${draft.caption}`,
      `CTA: ${draft.cta}`,
      "",
      draft.notes,
    ].join("\n")
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      toast({ title: "Copied", description: "Draft copied to clipboard." })
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast({
        title: "Copy failed",
        description: "Your browser blocked clipboard access. Select the text manually.",
        variant: "destructive",
      })
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Draft preview</CardTitle>
            <CardDescription>Edit the copy, then save it to this business. Review before any publish step.</CardDescription>
          </div>
          <Badge variant="secondary">Draft only</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2">
          <Label htmlFor="draft-title">Title</Label>
          <Input id="draft-title" value={draft.title} onChange={(e) => update("title", e.target.value)} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="draft-hook">Hook</Label>
          <Textarea id="draft-hook" value={draft.hook} onChange={(e) => update("hook", e.target.value)} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="draft-script">Script</Label>
          <Textarea
            id="draft-script"
            value={draft.script}
            onChange={(e) => update("script", e.target.value)}
            className="min-h-[220px]"
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="draft-caption">Caption</Label>
          <Textarea id="draft-caption" value={draft.caption} onChange={(e) => update("caption", e.target.value)} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="draft-cta">Call to action</Label>
          <Input id="draft-cta" value={draft.cta} onChange={(e) => update("cta", e.target.value)} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="draft-notes">Review notes</Label>
          <Textarea id="draft-notes" value={draft.notes} onChange={(e) => update("notes", e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={onSave} disabled={!canSave}>
            <Save className="mr-2 h-4 w-4" />
            Save draft
          </Button>
          <Button variant="outline" onClick={copyDraft}>
            {copied ? <Check className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}
            {copied ? "Copied" : "Copy draft"}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
