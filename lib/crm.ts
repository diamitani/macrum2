import { generateId } from "@/lib/utils"
import type { Deal, DealStage } from "@/types/deal"
import { DEAL_STAGES } from "@/types/deal"

export const LIFECYCLE_STAGES = ["lead", "mql", "sql", "opportunity", "customer", "churned"] as const
export type LifecycleStage = (typeof LIFECYCLE_STAGES)[number]

export const ACTIVITY_TYPES = ["call", "email", "meeting", "note", "task"] as const
export type ActivityType = (typeof ACTIVITY_TYPES)[number]

export interface CrmActivity {
  id: string
  type: ActivityType
  text: string
  createdAt: string
  dueAt?: string
}

export function newActivity(type: ActivityType, text: string, dueAt?: string): CrmActivity {
  return {
    id: generateId(),
    type,
    text: text.trim(),
    createdAt: new Date().toISOString(),
    ...(dueAt ? { dueAt } : {}),
  }
}

export function dealProbability(deal: Pick<Deal, "stage" | "probability">): number {
  if (typeof deal.probability === "number" && Number.isFinite(deal.probability)) {
    return Math.min(1, Math.max(0, deal.probability))
  }
  return DEAL_STAGES.find((stage) => stage.value === deal.stage)?.weight ?? 0
}

export function weightedDealValue(deal: Pick<Deal, "amount" | "stage" | "probability">): number {
  if (deal.stage === "lost") return 0
  return (deal.amount || 0) * dealProbability(deal)
}

export function isOpenDeal(stage: DealStage): boolean {
  return stage !== "won" && stage !== "lost"
}

export function csvEscape(value: unknown): string {
  const text = value == null ? "" : String(value)
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ""
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"'
        i += 1
      } else if (char === '"') quoted = false
      else cell += char
    } else if (char === '"') quoted = true
    else if (char === ",") {
      row.push(cell)
      cell = ""
    } else if (char === "\n") {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ""
    } else if (char !== "\r") cell += char
  }
  if (cell || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows.filter((item) => item.some((value) => value.trim()))
}

export function downloadCsv(filename: string, rows: string[][]) {
  const body = rows.map((row) => row.map(csvEscape).join(",")).join("\n")
  const url = URL.createObjectURL(new Blob([body], { type: "text/csv;charset=utf-8" }))
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
