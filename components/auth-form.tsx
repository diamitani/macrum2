"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Logo } from "@/components/logo"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/context/auth-context"
import { PASSWORD_RESET_READY } from "@/lib/config"
import { supabase } from "@/lib/supabase"

export const MIN_PASSWORD = 8

export function AuthFrame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-[1fr_4rem_4rem]">
      <main className="mx-auto flex w-full max-w-md flex-col justify-center px-5 py-12">
        <Link href="/marketing" aria-label="Macrum home" className="self-start">
          <Logo />
        </Link>
        <h1 className="mb-8 mt-10 text-3xl font-bold tracking-tight">{title}</h1>
        {children}
      </main>
      <div className="hidden bg-blue-600 lg:block" />
      <div className="hidden bg-emerald-700 lg:block" />
    </div>
  )
}

function explain(error: { code?: string; message: string }): string {
  switch (error.code) {
    case "invalid_credentials":
      return "That email and password do not match."
    case "user_already_exists":
    case "email_exists":
      return "This email already has a login, maybe from another product by the same maker. Sign in with that password."
    case "weak_password":
      return "That password is too easy to guess. Try a longer one."
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "Too many tries. Wait a few minutes, then try again."
    case "email_address_invalid":
    case "validation_failed":
      return "Check the email address."
    default:
      console.error("auth:", error)
      return "Macrum could not reach the login service. Try again in a minute."
  }
}

export function AuthForm({ mode }: { mode: "signin" | "signup" }) {
  const router = useRouter()
  const { user } = useAuth()
  const [email, setEmail] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const isSignup = mode === "signup"

  useEffect(() => {
    if (user) router.replace("/")
  }, [user, router])

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const password = String(form.get("password"))
    setIsBusy(true)
    setError(null)
    setNotice(null)
    const auth = supabase().auth
    const { data, error: failure } = isSignup
      ? await auth.signUp({
          email: email.trim(),
          password,
          options: { data: { name: String(form.get("name")).trim(), platform_key: "macrum" } },
        })
      : await auth.signInWithPassword({ email: email.trim(), password })
    if (failure) setError(explain(failure))
    else if (!data.session) setNotice("Almost there. Open the link we emailed you to finish.")
    setIsBusy(false)
  }

  const reset = async () => {
    if (!email.trim()) return setError("Type your email first, then ask for a reset link.")
    setError(null)
    const { error: failure } = await supabase().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/reset`,
    })
    if (failure) setError(explain(failure))
    else setNotice("If that email has an account, a reset link is on its way.")
  }

  return (
    <AuthFrame title={isSignup ? "Create your account" : "Sign in"}>
      <form onSubmit={submit} className="space-y-5">
        {isSignup && (
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" name="name" required maxLength={80} autoComplete="name" />
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            required
            minLength={isSignup ? MIN_PASSWORD : undefined}
            autoComplete={isSignup ? "new-password" : "current-password"}
            aria-describedby={isSignup ? "password-hint" : undefined}
          />
          {isSignup && (
            <p id="password-hint" className="text-sm text-muted-foreground">
              At least {MIN_PASSWORD} characters
            </p>
          )}
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="text-sm">
            {notice}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={isBusy}>
          {isBusy ? "One moment..." : isSignup ? "Create account" : "Sign in"}
        </Button>
        {isSignup && (
          <p className="text-sm text-muted-foreground">
            By creating an account you agree to the{" "}
            <Link href="/marketing/terms" className="underline">
              terms
            </Link>{" "}
            and{" "}
            <Link href="/marketing/privacy" className="underline">
              privacy page
            </Link>
            .
          </p>
        )}
      </form>
      <div className="mt-8 space-y-2 text-sm">
        <p>
          {isSignup ? "Already have an account? " : "New here? "}
          <Link href={isSignup ? "/auth/signin" : "/auth/signup"} className="font-medium underline">
            {isSignup ? "Sign in" : "Create an account"}
          </Link>
        </p>
        {!isSignup &&
          (PASSWORD_RESET_READY ? (
            <button type="button" onClick={reset} className="underline">
              Forgot your password?
            </button>
          ) : (
            <p>
              Forgot your password?{" "}
              <Link href="/marketing/contact" className="underline">
                Write to us
              </Link>
            </p>
          ))}
      </div>
    </AuthFrame>
  )
}
