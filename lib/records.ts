/** Everything a person saves is a record: one row in macrum_records per item, tagged with its kind. */
export type Kind =
  | "business"
  | "project"
  | "person"
  | "task"
  | "deal"
  | "note"
  | "expense"
  | "agent"
  | "work"
  | "goal"
  | "schedule"
  | "calendar"

/** Where each kind sits in backup files, and where it was kept in the browser before accounts existed. */
export const LEGACY_KEYS: Record<Kind, string> = {
  business: "macrum_businesses",
  project: "macrum_projects",
  person: "macrum_clients",
  task: "macrum_tasks",
  deal: "macrum_deals",
  note: "macrum_notes",
  expense: "macrum_expenses",
  agent: "macrum_agents",
  work: "macrum_agent_work",
  goal: "macrum_goals",
  schedule: "macrum_schedule",
  calendar: "macrum_calendar",
}
export const KINDS = Object.keys(LEGACY_KEYS) as Kind[]

export interface Item {
  id: string
}
export type Store = Record<Kind, Item[]>
export const emptyStore = (): Store => ({
  business: [],
  project: [],
  person: [],
  task: [],
  deal: [],
  note: [],
  expense: [],
  agent: [],
  work: [],
  goal: [],
  schedule: [],
  calendar: [],
})

/** Keeps only usable records from a backup file or old browser data. */
export function readBackup(raw: Record<string, unknown>): Store {
  const store = emptyStore()
  for (const kind of KINDS) {
    const list = raw[LEGACY_KEYS[kind]]
    if (!Array.isArray(list)) continue
    store[kind] = list.filter(
      (item): item is Item => Boolean(item) && typeof item === "object" && typeof item.id === "string" && item.id !== "",
    )
  }
  return store
}

export const countItems = (store: Store) => KINDS.reduce((sum, kind) => sum + store[kind].length, 0)
