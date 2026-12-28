import { NextResponse } from "next/server"
import { isAuthError, requireSignedIn } from "@/lib/agent-auth"
import { runAgentLoop, type ChatRequestBody, type SseEvent } from "@/lib/agent-chat-loop"
import { openRouterKey } from "@/lib/openrouter"

export const runtime = "nodejs"
export const maxDuration = 60

function sse(event: SseEvent) {
  return `data: ${JSON.stringify(event)}\n\n`
}

/** Approve or reject a gated tool call, then continue the agent loop. */
export async function POST(req: Request) {
  const key = openRouterKey(req)
  if (!key.key) {
    return NextResponse.json({ error: "No OpenRouter API key configured", setupRequired: true }, { status: 402 })
  }
  const auth = await requireSignedIn(req)
  if (isAuthError(auth)) return auth
  const body = (await req.json().catch(() => null)) as ChatRequestBody | null
  if (!body?.resume?.toolCall?.name || !body.resume.decision) {
    return NextResponse.json({ error: "Send the pending tool call and approve or reject." }, { status: 400 })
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
        emit({ type: "error", error: error instanceof Error ? error.message : "The agent could not continue." })
      } finally {
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  })
}
