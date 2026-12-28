import { NextRequest } from "next/server"
import {
  aiConfig,
  aiNotConfiguredResponse,
  aiErrorResponse,
  jsonResponse,
  chatJson,
  AiError,
} from "@/lib/ai"
import {
  buildContentCreatorSystemPrompt,
  isContentPillar,
  loadContentCreatorDefinition,
} from "@/lib/content-creator"

export const runtime = "nodejs"

const SCHEMA_HINT =
  `{"title":"string","hook":"string","script":"string","caption":"string","cta":"string","notes":"string"}`

function clip(value: unknown, max: number): string {
  return String(value || "").trim().slice(0, max)
}

export async function POST(req: NextRequest) {
  if (!aiConfig().configured) {
    return aiNotConfiguredResponse()
  }

  let body: {
    pillar?: string
    brief?: string
    businessName?: string
    industry?: string
    platform?: string
  }
  try {
    body = await req.json()
  } catch {
    return aiErrorResponse("Invalid request body.", 400)
  }

  if (!isContentPillar(body.pillar)) {
    return aiErrorResponse("Choose a valid content pillar.", 400)
  }

  const brief = clip(body.brief, 4000)
  if (!brief) {
    return aiErrorResponse("A brief is required.", 400)
  }

  const businessName = clip(body.businessName, 200) || "the selected business"
  const industry = clip(body.industry, 200)
  const platform = clip(body.platform, 80) || "short-form social"
  const definition = loadContentCreatorDefinition()

  try {
    const result = await chatJson<{
      title: string
      hook: string
      script: string
      caption: string
      cta: string
      notes: string
    }>(
      [
        {
          role: "system",
          content: buildContentCreatorSystemPrompt(body.pillar),
        },
        {
          role: "user",
          content:
            `Agent: ${definition.name} (${definition.mode})\n` +
            `Business: ${businessName}\n` +
            `Industry: ${industry || "not provided"}\n` +
            `Platform: ${platform}\n` +
            `Pillar: ${body.pillar}\n` +
            `Brief:\n${brief}\n\n` +
            "Write one complete draft. Keep status as draft, awaiting owner approval. " +
            "Do not post, send, or schedule anything.",
        },
      ],
      SCHEMA_HINT,
    )

    return jsonResponse({
      status: "draft",
      pillar: body.pillar,
      title: clip(result.title, 200),
      hook: clip(result.hook, 500),
      script: clip(result.script, 6000),
      caption: clip(result.caption, 2000),
      cta: clip(result.cta, 400),
      notes: clip(result.notes, 1500),
    })
  } catch (err) {
    return aiErrorResponse(err instanceof AiError ? err.message : "Failed to draft the content.")
  }
}
