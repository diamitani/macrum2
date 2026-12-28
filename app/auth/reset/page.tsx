"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AuthFrame, MIN_PASSWORD } from "@/components/auth-form"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/context/auth-context"
import { supabase } from "@/lib/supabase"

/** The link in a reset email signs the person in and lands here. */
export default function ResetPage() {
  const router = useRouter()
  const { user, isLoading } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const [isBusy, setIsBusy] = useState(false)

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsBusy(true)
    const password = String(new FormData(event.currentTarget).get("password"))
    const { error: failure } = await supabase().auth.updateUser({ password })
    setIsBusy(false)
    if (failure) setError("The password was not changed. Try a longer one, different from your last.")
    else router.replace("/")
  }

  return (
    <AuthFrame title="Choose a new password">
      {isLoading ? null : user ? (
        <form onSubmit={submit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="password">New password for {user.email}</Label>
            <Input
              id="password"
              name="password"
              type="password"
              required
              minLength={MIN_PASSWORD}
              autoComplete="new-password"
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" className="w-full" disabled={isBusy}>
            Save password
          </Button>
        </form>
      ) : (
        <p>
          This link has expired.{" "}
          <Link href="/auth/signin" className="underline">
            Go to sign in
          </Link>
        </p>
      )}
    </AuthFrame>
  )
}
