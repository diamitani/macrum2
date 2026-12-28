"use client"

import { DepartmentDesk } from "@/components/departments/department-desk"
import { GetStarted } from "@/components/get-started"
import { useBusinesses } from "@/context/business-context"
import { departmentById } from "@/lib/departments"

export default function DashboardPage() {
  const { businesses } = useBusinesses()
  const executive = departmentById("executive")
  if (businesses.length === 0) return <GetStarted />
  if (!executive) return null
  return <DepartmentDesk department={executive} />
}
