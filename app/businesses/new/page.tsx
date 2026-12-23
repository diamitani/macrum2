"use client"

import { Suspense } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { BusinessForm } from "@/components/business-form"
import { ArrowLeft } from "lucide-react"
import { SIDES, parseSide } from "@/lib/sides"

function NewCompany() {
  const side = parseSide(useSearchParams().get("side"))
  return (
    <div className="max-w-2xl mx-auto py-6">
      <div className="mb-6">
        <Button asChild variant="ghost" size="sm">
          <Link href={SIDES[side].listHref}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to {SIDES[side].label}
          </Link>
        </Button>
      </div>
      <BusinessForm side={side} />
    </div>
  )
}

export default function NewBusinessPage() {
  return (
    <Suspense>
      <NewCompany />
    </Suspense>
  )
}
