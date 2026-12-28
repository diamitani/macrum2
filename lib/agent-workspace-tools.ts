import { createClient } from "@supabase/supabase-js"
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase"
import type { OpenAiTool } from "@/lib/openrouter"
import { BUILTIN_SKILLS } from "@/lib/pal/schema"

export interface CmsDoc {
  id: string
  title: string
  body: string
  status?: string
  entityType?: string
  entityId?: string
}

export interface ToolMutation {
  kind: string
  id: string
  data?: Record<string, unknown>
  deleted?: boolean
}

function userDb(token: string) {
  return createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
}

async function listKind(token: string, kind: string) {
  const { data, error } = await userDb(token).from("macrum_records").select("id, data").eq("kind", kind).limit(200)
  if (error) throw new Error(error.message)
  return (data ?? []).map((row) => ({ id: row.id, ...(row.data as object) }))
}

async function upsertKind(token: string, userId: string, kind: string, id: string, data: Record<string, unknown>) {
  const { error } = await userDb(token)
    .from("macrum_records")
    .upsert({ user_id: userId, kind, id, data: { ...data, id } })
  if (error) throw new Error(error.message)
}

export const BUILTIN_TOOLS: OpenAiTool[] = [
  tool("list_companies", "List companies in this workspace.", {}),
  tool("list_contacts", "List CRM contacts.", { query: { type: "string" } }),
  tool("create_contact", "Create a CRM contact.", { name: { type: "string" }, email: { type: "string" }, company: { type: "string" } }, ["name"]),
  tool("update_contact", "Update a CRM contact.", { id: { type: "string" }, name: { type: "string" }, email: { type: "string" }, notes: { type: "string" } }, ["id"]),
  tool("list_deals", "List deals.", {}),
  tool("create_deal", "Create a deal.", { name: { type: "string" }, amount: { type: "number" }, companyId: { type: "string" } }, ["name"]),
  tool("update_deal", "Update a deal.", { id: { type: "string" }, stage: { type: "string" }, amount: { type: "number" } }, ["id"]),
  tool("list_projects", "List projects.", { companyId: { type: "string" } }),
  tool("create_project", "Create a project.", { name: { type: "string" }, businessId: { type: "string" }, description: { type: "string" } }, ["name", "businessId"]),
  tool("update_project", "Update a project.", { id: { type: "string" }, status: { type: "string" }, description: { type: "string" } }, ["id"]),
  tool("list_tasks", "List tasks.", { projectId: { type: "string" } }),
  tool("create_task", "Create a task.", { title: { type: "string" }, projectId: { type: "string" } }, ["title", "projectId"]),
  tool("update_task", "Update a task.", { id: { type: "string" }, status: { type: "string" }, title: { type: "string" } }, ["id"]),
  tool("list_cms_docs", "List mini-CMS docs attached to this chat.", {}),
  tool("upsert_cms_doc", "Create or update a mini-CMS doc in this browser workspace.", { id: { type: "string" }, title: { type: "string" }, body: { type: "string" } }, ["title"]),
  tool("list_skills", "List built-in Macrum skills.", {}),
  tool("delete_record", "Delete a workspace record. Requires approval.", { kind: { type: "string" }, id: { type: "string" } }, ["kind", "id"]),
]

function tool(
  name: string,
  description: string,
  properties: Record<string, unknown>,
  required: string[] = [],
): OpenAiTool {
  return { type: "function", function: { name, description, parameters: { type: "object", properties, required } } }
}

export function needsApproval(toolName: string, rules: string[]): boolean {
  const haystack = toolName.toLowerCase()
  if (haystack === "delete_record" || haystack.includes("delete")) return true
  return rules.some((rule) => haystack.includes(rule.toLowerCase().replace(/_/g, "")) || haystack.includes(rule.toLowerCase()))
}

export async function runBuiltinTool(input: {
  token: string
  userId: string
  name: string
  args: Record<string, unknown>
  cmsDocs: CmsDoc[]
}): Promise<{ result: unknown; mutation?: ToolMutation; cmsMutation?: CmsDoc }> {
  const { token, userId, name, args, cmsDocs } = input
  const text = (key: string) => String(args[key] ?? "").trim()

  if (name === "list_companies") return { result: await listKind(token, "business") }
  if (name === "list_contacts") {
    const rows = (await listKind(token, "person")) as { name?: string; email?: string }[]
    const query = text("query").toLowerCase()
    return { result: query ? rows.filter((row) => `${row.name} ${row.email}`.toLowerCase().includes(query)) : rows }
  }
  if (name === "list_deals") return { result: await listKind(token, "deal") }
  if (name === "list_projects") {
    const rows = (await listKind(token, "project")) as { businessId?: string }[]
    const companyId = text("companyId")
    return { result: companyId ? rows.filter((row) => row.businessId === companyId) : rows }
  }
  if (name === "list_tasks") {
    const rows = (await listKind(token, "task")) as { projectId?: string }[]
    const projectId = text("projectId")
    return { result: projectId ? rows.filter((row) => row.projectId === projectId) : rows }
  }
  if (name === "list_cms_docs") return { result: cmsDocs }
  if (name === "list_skills") return { result: BUILTIN_SKILLS }

  const now = new Date().toISOString()
  if (name === "create_contact") {
    const id = crypto.randomUUID()
    const data = { name: text("name"), email: text("email"), company: text("company") || undefined, createdAt: now, updatedAt: now }
    await upsertKind(token, userId, "person", id, data)
    return { result: { id, ...data }, mutation: { kind: "person", id, data } }
  }
  if (name === "update_contact") {
    const rows = (await listKind(token, "person")) as Record<string, unknown>[]
    const current = rows.find((row) => row.id === text("id"))
    if (!current) throw new Error("Contact not found.")
    const data = { ...current, ...args, id: text("id"), updatedAt: now }
    await upsertKind(token, userId, "person", text("id"), data)
    return { result: data, mutation: { kind: "person", id: text("id"), data } }
  }
  if (name === "create_deal") {
    const id = crypto.randomUUID()
    const data = {
      name: text("name"),
      amount: Number(args.amount) || 0,
      currency: "USD",
      stage: "lead",
      companyId: text("companyId") || undefined,
      activities: [],
      createdAt: now,
      updatedAt: now,
    }
    await upsertKind(token, userId, "deal", id, data)
    return { result: { id, ...data }, mutation: { kind: "deal", id, data } }
  }
  if (name === "update_deal") {
    const rows = (await listKind(token, "deal")) as Record<string, unknown>[]
    const current = rows.find((row) => row.id === text("id"))
    if (!current) throw new Error("Deal not found.")
    const data = { ...current, ...args, id: text("id"), updatedAt: now }
    await upsertKind(token, userId, "deal", text("id"), data)
    return { result: data, mutation: { kind: "deal", id: text("id"), data } }
  }
  if (name === "create_project") {
    const id = crypto.randomUUID()
    const data = {
      name: text("name"),
      description: text("description"),
      businessId: text("businessId"),
      status: "planning",
      priority: "medium",
      progress: 0,
      startDate: now,
      dueDate: now,
      taskCount: 0,
      completedTasks: 0,
      createdAt: now,
      updatedAt: now,
    }
    await upsertKind(token, userId, "project", id, data)
    return { result: { id, ...data }, mutation: { kind: "project", id, data } }
  }
  if (name === "update_project") {
    const rows = (await listKind(token, "project")) as Record<string, unknown>[]
    const current = rows.find((row) => row.id === text("id"))
    if (!current) throw new Error("Project not found.")
    const data = { ...current, ...args, id: text("id"), updatedAt: now }
    await upsertKind(token, userId, "project", text("id"), data)
    return { result: data, mutation: { kind: "project", id: text("id"), data } }
  }
  if (name === "create_task") {
    const id = crypto.randomUUID()
    const data = {
      title: text("title"),
      projectId: text("projectId"),
      status: "todo",
      priority: "medium",
      createdAt: now,
      updatedAt: now,
    }
    await upsertKind(token, userId, "task", id, data)
    return { result: { id, ...data }, mutation: { kind: "task", id, data } }
  }
  if (name === "update_task") {
    const rows = (await listKind(token, "task")) as Record<string, unknown>[]
    const current = rows.find((row) => row.id === text("id"))
    if (!current) throw new Error("Task not found.")
    const data = { ...current, ...args, id: text("id"), updatedAt: now }
    await upsertKind(token, userId, "task", text("id"), data)
    return { result: data, mutation: { kind: "task", id: text("id"), data } }
  }
  if (name === "upsert_cms_doc") {
    const doc: CmsDoc = {
      id: text("id") || crypto.randomUUID(),
      title: text("title"),
      body: text("body"),
      status: "draft",
    }
    return { result: doc, cmsMutation: doc }
  }
  if (name === "delete_record") {
    const kind = text("kind")
    const id = text("id")
    const { error } = await userDb(token).from("macrum_records").delete().eq("kind", kind).eq("id", id)
    if (error) throw new Error(error.message)
    return { result: { deleted: true, kind, id }, mutation: { kind, id, deleted: true } }
  }
  throw new Error(`Unknown tool: ${name}`)
}
