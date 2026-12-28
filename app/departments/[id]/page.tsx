"use client"

import { useEffect } from "react"
import { notFound, useParams, useRouter } from "next/navigation"
import { DepartmentDesk } from "@/components/departments/department-desk"
import { GetStarted } from "@/components/get-started"
import { useBusinesses } from "@/context/business-context"
import { departmentById, parseDepartment } from "@/lib/departments"

export default function DepartmentPage() {
  const params = useParams()
  const router = useRouter()
  const id = parseDepartment(typeof params.id === "string" ? params.id : undefined)
  const { businesses } = useBusinesses()

  useEffect(() => {
    if (id === "executive") router.replace("/")
  }, [id, router])

  if (!id) notFound()
  if (id === "executive") return null
  const department = departmentById(id)
  if (!department) notFound()
  if (businesses.length === 0) return <GetStarted />
  return <DepartmentDesk department={department} />
}
