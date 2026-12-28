import type { SupabaseClient } from "@supabase/supabase-js"
import type { Agent, Work } from "@/lib/agents"
import type { Goal, Schedule } from "@/lib/planner"
import type { Business } from "@/context/business-context"
import type { Project } from "@/context/project-context"
import type { Task } from "@/context/task-context"
import { serverClient } from "@/lib/supabase"

/** Server side of an agent key: reads and writes records as far as the database rules allow. */
interface Shapes {
  business: Business
  project: Project
  task: Task
  agent: Agent
  work: Work
  goal: Goal
  schedule: Schedule
}
type AgentKind = keyof Shapes
const PAGE = 1000

/** A problem worth telling the agent about, in words it can act on. */
export class AgentError extends Error {}

function explain(error: { message: string; code?: string }): never {
  // P0001 is a rule from the database written for people to read.
  if (error.code === "P0001") throw new AgentError(error.message)
  if (error.code === "42501") throw new AgentError("Agent keys are not allowed to do that.")
  console.error("agent store:", error)
  throw new AgentError("Macrum could not reach its database. Try again in a minute.")
}

export class AgentStore {
  private constructor(
    private db: SupabaseClient,
    private userId: string,
    private keyId: string,
  ) {}

  /** Null when the key is wrong or was turned off. */
  static async open(key: string): Promise<AgentStore | null> {
    if (!/^mcr_[A-Za-z0-9_-]{30,60}$/.test(key)) return null
    const db = serverClient({ "x-macrum-key": key })
    const { data, error } = await db.from("macrum_agent_keys").select("id, user_id").maybeSingle()
    if (error) explain(error)
    return data ? new AgentStore(db, data.user_id, data.id) : null
  }

  async list<K extends AgentKind>(kind: K): Promise<Shapes[K][]> {
    const items: Shapes[K][] = []
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await this.db
        .from("macrum_records")
        .select("id, data")
        .eq("kind", kind)
        .order("created_at")
        .order("id")
        .range(from, from + PAGE - 1)
      if (error) explain(error)
      items.push(...data.map((row) => ({ ...row.data, id: row.id }) as Shapes[K]))
      if (data.length < PAGE) return items
    }
  }

  async add<K extends AgentKind>(kind: K, item: Shapes[K]) {
    const { error } = await this.db
      .from("macrum_records")
      .insert({ user_id: this.userId, kind, id: item.id, data: item })
    if (error) explain(error)
  }

  /** Re-reads the record and applies the change, so edits made in the app meanwhile are not lost. */
  async change<K extends "business" | "project" | "task">(
    kind: K,
    id: string,
    apply: (current: Shapes[K]) => Shapes[K],
  ): Promise<Shapes[K]> {
    for (let attempt = 0; attempt < 4; attempt++) {
      const { data: row, error } = await this.db
        .from("macrum_records")
        .select("data, updated_at")
        .eq("kind", kind)
        .eq("id", id)
        .maybeSingle()
      if (error) explain(error)
      if (!row) throw new AgentError("That item was deleted.")
      const next = apply({ ...row.data, id } as Shapes[K])
      const { data: saved, error: saveError } = await this.db
        .from("macrum_records")
        .update({ data: next })
        .eq("kind", kind)
        .eq("id", id)
        .eq("updated_at", row.updated_at)
        .select("id")
      if (saveError) explain(saveError)
      if (saved.length > 0) return next
    }
    throw new AgentError("Someone else is editing this right now. Try again.")
  }

  async log(action: string, summary: string) {
    const { error } = await this.db
      .from("macrum_agent_log")
      .insert({ user_id: this.userId, key_id: this.keyId, action, summary: summary.slice(0, 500) })
    if (error) console.error("agent log:", error)
  }
}
