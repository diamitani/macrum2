import type { Health } from "@/lib/health"

/** What a client sees. A frozen copy: nothing else in the account can be reached from the link. */
export interface StatusSnapshot {
  company: string
  from: string
  message: string
  projects: {
    name: string
    stage: string
    health?: Health
    note: string
    due?: string
    done: number
    total: number
  }[]
}
