import type { Metadata } from "next"
import { Crm } from "@/components/crm/crm"

export const metadata: Metadata = { title: "CRM" }

export default function CrmPage() {
  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-bold tracking-tight">CRM</h1>
      <Crm />
    </div>
  )
}
