import { NextResponse } from "next/server"
import { aiConfig } from "@/lib/ai"
import { requireOwner } from "@/lib/require-owner"
import { getTwentyConfig } from "@/lib/twenty"

/** Which optional extras this person can use, so the app only shows buttons that work. */
export async function GET(req: Request) {
  const allowed = (await requireOwner(req)) === null
  return NextResponse.json({
    ai: allowed && aiConfig().configured,
    twenty: allowed && getTwentyConfig().hasKey,
  })
}
