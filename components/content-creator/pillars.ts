import type { ContentPillar } from "@/context/content-creator-context"

export interface PillarOption {
  id: ContentPillar
  name: string
  description: string
}

export const PILLAR_OPTIONS: PillarOption[] = [
  {
    id: "viral-short-form",
    name: "Viral short-form",
    description: "Clip moments, two-second hooks, and captioned vertical video plans.",
  },
  {
    id: "comedy-skits-memes",
    name: "Skits and memes",
    description: "Original comedy, parodies, and relatable posts that invite shares.",
  },
  {
    id: "outreach-comment-dm",
    name: "Outreach and comment to DM",
    description: "Direct-response videos, keyword lead magnets, and delivery drafts.",
  },
]

export const PLATFORM_OPTIONS = [
  "TikTok",
  "Instagram Reels",
  "YouTube Shorts",
  "LinkedIn",
  "X",
  "Facebook",
  "Community post",
]

export function pillarLabel(pillar: ContentPillar): string {
  return PILLAR_OPTIONS.find((option) => option.id === pillar)?.name || pillar
}
