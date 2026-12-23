
"use client"

import { Suspense } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ClientForm } from "@/components/client-form"
import { ArrowLeft } from "lucide-react"

function NewPerson() {
  const businessId = useSearchParams().get("businessId") ?? undefined
  return (
    <div className="max-w-2xl mx-auto py-6">
      <div className="mb-6">
        <Link href="/contacts">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to People
          </Button>
        </Link>
      </div>

      <ClientForm defaultBusinessId={businessId} />
    </div>
  )
}

export default function NewPersonPage() {
  return (
    <Suspense>
      <NewPerson />
    </Suspense>
  )
}
