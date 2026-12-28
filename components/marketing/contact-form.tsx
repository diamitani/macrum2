"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { supabase } from "@/lib/supabase"

const INTERESTS = {
  question: "A question",
  pro: "Pro",
  setup: "Setting it up for me",
} as const
export type Interest = keyof typeof INTERESTS

export function ContactForm({ about }: { about: Interest }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle")

  const send = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (name: string) => String(form.get(name) ?? "").trim()
    // People never see this field. Programs that fill in every box do.
    if (text("website")) return setState("sent")
    setState("sending")
    const { error } = await supabase()
      .from("macrum_leads")
      .insert({
        name: text("name"),
        email: text("email"),
        company: text("company") || null,
        interest: text("interest"),
        message: text("message") || null,
      })
    setState(error ? "failed" : "sent")
  }

  if (state === "sent") {
    return (
      <p role="status" className="rounded-lg bg-emerald-50 p-6 text-lg text-emerald-950">
        Got it. You will get a reply by email.
      </p>
    )
  }
  return (
    <form onSubmit={send} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input id="name" name="name" required maxLength={120} autoComplete="name" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" required maxLength={254} autoComplete="email" />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="company">Company (optional)</Label>
        <Input id="company" name="company" maxLength={160} autoComplete="organization" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="interest">What is it about?</Label>
        <select
          id="interest"
          name="interest"
          defaultValue={about}
          className="h-10 w-full rounded-md border border-input bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {Object.entries(INTERESTS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="message">Message</Label>
        <Textarea id="message" name="message" rows={5} maxLength={4000} required={about === "question"} />
      </div>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      {state === "failed" && (
        <p role="alert" className="text-sm text-red-700">
          Your message was not sent. Check the email address and try again.
        </p>
      )}
      <Button type="submit" size="lg" disabled={state === "sending"}>
        {state === "sending" ? "Sending..." : "Send message"}
      </Button>
    </form>
  )
}
