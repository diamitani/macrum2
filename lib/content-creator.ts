// lib/content-creator.ts: SERVER ONLY. Import only from server code
// (route handlers in app/api/ai/*). Never import from client components.
// Loads the Content Creator agent pack from disk with JSON fallbacks so
// serverless runtimes still work if a markdown file is missing from the bundle.

import { existsSync, readFileSync } from "fs"
import path from "path"
import catalogJson from "@/skills/marketing/catalog.json"
import definitionJson from "@/agents/content-creator/definition.json"

export const CONTENT_PILLARS = [
  "viral-short-form",
  "comedy-skits-memes",
  "outreach-comment-dm",
] as const

export type ContentPillar = (typeof CONTENT_PILLARS)[number]

export interface MarketingSkillMeta {
  slug: string
  name: string
  description: string
  path: string
  tags?: string[]
  roles?: string[]
}

export interface MarketingCatalog {
  brand: string
  version: string
  skill_count: number
  skills: MarketingSkillMeta[]
  role_mappings?: Record<string, string[]>
}

export interface ContentCreatorDefinition {
  id: string
  name: string
  version: string
  status: string
  role: string
  summary: string
  mode: string
  pillars: { id: string; name: string; description: string }[]
  skills: string[]
  guardrails: {
    draftOnly: boolean
    requiresOwnerApprovalBefore: string[]
    never: string[]
  }
  instructionsPath: string
  catalogPath: string
}

const SKILL_SLUG_RE = /^marketing-[a-z0-9-]+$/

const PILLAR_SKILLS: Record<ContentPillar, string[]> = {
  "viral-short-form": [
    "marketing-viral-clip-selection",
    "marketing-short-form-hooks",
    "marketing-vertical-video-editing",
    "marketing-trend-adaptation",
    "marketing-cross-platform-repurposing",
    "marketing-creator-persona-voice",
    "marketing-content-review-approval",
  ],
  "comedy-skits-memes": [
    "marketing-comedy-skits-parodies",
    "marketing-meme-relatable-content",
    "marketing-creator-persona-voice",
    "marketing-short-form-hooks",
    "marketing-content-review-approval",
  ],
  "outreach-comment-dm": [
    "marketing-direct-response-video",
    "marketing-comment-to-dm-lead-magnets",
    "marketing-content-paired-outreach",
    "marketing-community-value-content",
    "marketing-creator-persona-voice",
    "marketing-content-review-approval",
  ],
}

const FALLBACK_INSTRUCTIONS = `# Content Creator

You draft marketing content only. Never publish, post, comment, send, DM, schedule, spend, or write to a CRM.
Cover one pillar per request: viral short-form clipping and video, comical skits and memes, or direct-outreach video and comment-to-DM funnels.
Label every item as a draft awaiting owner approval. Do not invent facts. Do not use em dashes or en dashes.`

const catalog = catalogJson as MarketingCatalog
const definition = definitionJson as ContentCreatorDefinition

function repoFile(...parts: string[]): string {
  return path.join(/* turbopackIgnore: true */ process.cwd(), ...parts)
}

function readTextFile(filePath: string): string | null {
  try {
    if (!existsSync(filePath)) return null
    const text = readFileSync(filePath, "utf8").trim()
    return text || null
  } catch {
    return null
  }
}

export function isContentPillar(value: unknown): value is ContentPillar {
  return typeof value === "string" && (CONTENT_PILLARS as readonly string[]).includes(value)
}

export function loadMarketingCatalog(): MarketingCatalog {
  return catalog
}

export function loadContentCreatorDefinition(): ContentCreatorDefinition {
  return definition
}

export function loadContentCreatorInstructions(): string {
  return readTextFile(repoFile("agents", "content-creator", "instructions.md")) || FALLBACK_INSTRUCTIONS
}

export function loadMarketingSkill(slug: string): { slug: string; markdown: string } | null {
  if (!SKILL_SLUG_RE.test(slug)) return null
  const known = catalog.skills.some((skill) => skill.slug === slug)
  if (!known) return null
  const markdown = readTextFile(repoFile("skills", "marketing", slug, "SKILL.md"))
  if (!markdown) {
    const meta = catalog.skills.find((skill) => skill.slug === slug)
    if (!meta) return null
    return {
      slug,
      markdown: `# ${meta.name}\n\n${meta.description}\n\nSkill file was unavailable at runtime. Follow the catalog description and draft-only guardrails.`,
    }
  }
  return { slug, markdown }
}

export function skillsForPillar(pillar: ContentPillar): string[] {
  return PILLAR_SKILLS[pillar]
}

export function loadSkillsForPillar(pillar: ContentPillar): { slug: string; markdown: string }[] {
  return skillsForPillar(pillar)
    .map((slug) => loadMarketingSkill(slug))
    .filter((skill): skill is { slug: string; markdown: string } => Boolean(skill))
}

function clipSkill(markdown: string, max = 3500): string {
  if (markdown.length <= max) return markdown
  return `${markdown.slice(0, max)}\n\n[Skill text truncated for the draft request.]`
}

export function buildContentCreatorSystemPrompt(pillar: ContentPillar): string {
  const instructions = loadContentCreatorInstructions()
  const skills = loadSkillsForPillar(pillar)
    .map((skill) => clipSkill(skill.markdown))
    .join("\n\n---\n\n")

  return [
    instructions,
    "You are running inside Macrum. Return drafts only. Never claim that anything was posted, sent, or scheduled.",
    "Do not use em dashes or en dashes in any generated field.",
    `Active pillar: ${pillar}`,
    "Relevant skill playbooks:",
    skills || "Skill files were unavailable. Follow the Content Creator instructions and catalog descriptions.",
  ].join("\n\n")
}
