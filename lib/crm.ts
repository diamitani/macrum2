import { differenceInCalendarDays, format } from "date-fns"
import type { Deal } from "@/types/deal"
import type { Client, Touch } from "@/types"

export const TOUCH_KINDS = { note: "Note", call: "Call", email: "Email", meeting: "Meeting" } as const
export type TouchKind = keyof typeof TOUCH_KINDS

/** A deal with no news for this long is going cold. */
export const STALE_DAYS = 14

export const isOpenDeal = (deal: Deal) => deal.stage !== "won" && deal.stage !== "lost"
export const today = () => format(new Date(), "yyyy-MM-dd")

export interface FollowUp {
  key: string
  href: string
  name: string
  why: string
  /** Workspace it belongs to. */
  companyId?: string
  late: boolean
}

const daysQuiet = (deal: Deal) => {
  const last = [deal.updatedAt, ...(deal.activities ?? []).map((a) => a.createdAt)].sort().pop()!
  return differenceInCalendarDays(new Date(), new Date(last))
}

const due = (day: string) => (day < today() ? "Follow-up is late" : "Follow up today")

/** Who is waiting to hear from you: dated follow-ups first, then open deals that have gone quiet. */
export function followUps(people: Client[], deals: Deal[]): FollowUp[] {
  const found: FollowUp[] = []
  for (const person of people) {
    if (person.followUp && person.followUp <= today()) {
      found.push({ key: person.id, href: `/contacts/${person.id}`, name: person.name, why: due(person.followUp), companyId: person.businessId, late: person.followUp < today() })
    }
  }
  for (const deal of deals.filter(isOpenDeal)) {
    const base = { key: deal.id, href: `/deals/${deal.id}`, name: deal.name, companyId: deal.companyId }
    if (deal.followUp) {
      if (deal.followUp <= today()) found.push({ ...base, why: due(deal.followUp), late: deal.followUp < today() })
    } else if (daysQuiet(deal) >= STALE_DAYS) {
      found.push({ ...base, why: `No news for ${daysQuiet(deal)} days`, late: false })
    }
  }
  return found.sort((a, b) => Number(b.late) - Number(a.late) || a.name.localeCompare(b.name))
}

export const lastTouch = (touches: Touch[] | undefined) => touches?.map((t) => t.createdAt).sort().pop()

/** Reads a comma-separated file, including quoted values with commas and line breaks. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [[""]]
  let quoted = false
  const source = text.replace(/^\uFEFF/, "")
  for (let i = 0; i < source.length; i++) {
    const c = source[i]
    const row = rows[rows.length - 1]
    if (quoted) {
      if (c !== '"') row[row.length - 1] += c
      else if (source[i + 1] === '"') row[row.length - 1] += source[i++]
      else quoted = false
    } else if (c === '"') quoted = true
    else if (c === ",") row.push("")
    else if (c === "\n") rows.push([""])
    else if (c !== "\r") row[row.length - 1] += c
  }
  const [head, ...body] = rows
  const keys = head.map((h) => h.trim().toLowerCase())
  return body
    .filter((row) => row.some((v) => v.trim()))
    .map((row) => Object.fromEntries(keys.map((k, i) => [k, (row[i] ?? "").trim()])))
}

export interface Incoming {
  hubspotId?: string
  name: string
  email: string
  phone?: string
  title?: string
  company?: string
}

/** Understands the column names HubSpot, Zoho, Salesforce and Google Contacts use. */
export function peopleFromCsv(text: string): Incoming[] {
  const pick = (row: Record<string, string>, ...names: string[]) => names.map((n) => row[n]).find(Boolean) ?? ""
  return parseCsv(text).flatMap((row) => {
    const name =
      pick(row, "name", "full name", "contact name") ||
      [pick(row, "first name", "firstname", "given name"), pick(row, "last name", "lastname", "family name")].filter(Boolean).join(" ")
    const email = pick(row, "email", "email address", "e-mail 1 - value", "work email")
    if (!name && !email) return []
    return [{
      name: name || email,
      email,
      phone: pick(row, "phone", "phone number", "mobile", "phone 1 - value") || undefined,
      title: pick(row, "title", "job title", "jobtitle") || undefined,
      company: pick(row, "company", "company name", "account name", "organization 1 - name") || undefined,
    }]
  })
}
