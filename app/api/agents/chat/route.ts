import { NextResponse } from "next/server"
import { isAuthError, requireSignedIn } from "@/lib/agent-auth"
import { runAgentLoop, type ChatRequestBody, type SseEvent } from "@/lib/agent-chat-loop"
import { openRouterKey } from "@/lib/openrouter"

export const runtime = "nodejs"
export const maxDuration = 60

function sse(event: SseEvent) {
  return `data: ${JSON.stringify(event)}\n\n`
}

export async function POST(req: Request) {
  const key = openRouterKey(req)
  if (!key.key) {
    return NextResponse.json(
      { error: "No OpenRouter API key configured", setupRequired: true, hint: "Set OPENROUTER_API_KEY or paste a browser-only key in Agent Setup." },
      { status: 402 },
    )
  }
  const auth = await requireSignedIn(req)
  if (isAuthError(auth)) return auth
  const body = (await req.json().catch(() => null)) as ChatRequestBody | null
  if (!body?.agent?.name && !body?.manifest) {
    return NextResponse.json({ error: "Send an agent and a message." }, { status: 400 })
  }
  if (!body.resume && !(body.messages ?? []).some((message) => message.role === "user" && message.content.trim())) {
    return NextResponse.json({ error: "Type a message first." }, { status: 400 })
  }

  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder()
      const emit = (event: SseEvent) => controller.enqueue(encoder.encode(sse(event)))
      try {
        await runAgentLoop({
          req,
          userId: auth.userId,
          token: auth.token,
          openRouterKey: key.key!,
          body,
          emit,
        })
      } catch (error) {
        emit({ type: "error", error: error instanceof Error ? error.message : "The agent could not finish." })
      } finally {
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  })
}
