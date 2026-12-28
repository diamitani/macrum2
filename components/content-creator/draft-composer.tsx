"use client"

import { useState } from "react"
import { Clapperboard, Loader2, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { AiNotConfigured } from "@/components/ai/not-configured"
import { CompanySelect } from "@/components/company-select"
import { PILLAR_OPTIONS, PLATFORM_OPTIONS } from "@/components/content-creator/pillars"
import type { ContentPillar } from "@/context/content-creator-context"
import { useBusinesses } from "@/context/business-context"
import { cn } from "@/lib/utils"

export interface GeneratedDraft {
  title: string
  hook: string
  script: string
  caption: string
  cta: string
  notes: string
}

interface DraftComposerProps {
  businessId: string
  onBusinessChange: (businessId: string) => void
  onGenerated: (draft: GeneratedDraft, meta: { pillar: ContentPillar; platform: string; brief: string }) => void
}

export function DraftComposer({ businessId, onBusinessChange, onGenerated }: DraftComposerProps) {
  const { getBusiness } = useBusinesses()
  const [pillar, setPillar] = useState<ContentPillar>("viral-short-form")
  const [platform, setPlatform] = useState(PLATFORM_OPTIONS[0])
  const [brief, setBrief] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notConfigured, setNotConfigured] = useState(false)

  const generate = async () => {
    if (!businessId) {
      setError("Choose a business before generating a draft.")
      return
    }
    if (!brief.trim()) {
      setError("Add a brief so the draft has a clear topic.")
      return
    }

    const business = getBusiness(businessId)
    setIsLoading(true)
    setError(null)
    setNotConfigured(false)
    try {
      const res = await fetch("/api/ai/content-creator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pillar,
          brief: brief.trim(),
          businessName: business?.name || "",
          industry: business?.industry || "",
          platform,
        }),
      })
      if (res.status === 503) {
        setNotConfigured(true)
        return
      }
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || "Failed to draft the content.")
      }
      onGenerated(
        {
          title: data.title || "",
          hook: data.hook || "",
          script: data.script || "",
          caption: data.caption || "",
          cta: data.cta || "",
          notes: data.notes || "",
        },
        { pillar, platform, brief: brief.trim() },
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card className="min-w-0 overflow-hidden">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clapperboard className="h-5 w-5" />
          New draft
        </CardTitle>
        <CardDescription>
          Pick a business and pillar, then generate a reviewable draft. Nothing is posted or sent.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="content-business">Business</Label>
            <CompanySelect
              id="content-business"
              value={businessId}
              onValueChange={onBusinessChange}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="content-platform">Platform</Label>
            <Select value={platform} onValueChange={setPlatform}>
              <SelectTrigger id="content-platform" aria-label="Platform">
                <SelectValue placeholder="Select a platform" />
              </SelectTrigger>
              <SelectContent>
                {PLATFORM_OPTIONS.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid gap-2">
          <Label>Creative pillar</Label>
          <div className="grid gap-3 md:grid-cols-3">
            {PILLAR_OPTIONS.map((option) => {
              const selected = pillar === option.id
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setPillar(option.id)}
                  className={cn(
                    "rounded-lg border p-3 text-left transition-colors",
                    selected ? "border-primary bg-muted" : "hover:bg-muted/60",
                  )}
                  aria-pressed={selected}
                >
                  <p className="text-sm font-medium">{option.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{option.description}</p>
                </button>
              )
            })}
          </div>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="content-brief">Brief</Label>
          <Textarea
            id="content-brief"
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            placeholder="Describe the topic, audience, offer, or source footage. Keep private customer details out of the brief."
            className="min-h-[140px]"
          />
        </div>

        {notConfigured ? (
          <div className="min-w-0 max-w-full [&_.inline-flex]:flex-wrap [&_code]:break-all [&_p]:break-words">
            <AiNotConfigured />
          </div>
        ) : null}

        {error ? <p className="text-sm text-destructive">{error}</p> : null}

        <Button onClick={generate} disabled={isLoading}>
          {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
          {isLoading ? "Writing a draft..." : "Generate draft"}
        </Button>
      </CardContent>
    </Card>
  )
}
