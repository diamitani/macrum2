import type { Metadata } from "next"
import { ContactForm, type Interest } from "@/components/marketing/contact-form"

export const metadata: Metadata = { title: "Contact", description: "Ask about Macrum, Pro or having it set up for you." }

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ about?: string }> }) {
  const { about } = await searchParams
  const interest: Interest = about === "pro" || about === "setup" ? about : "question"
  return (
    <div className="mx-auto max-w-2xl px-5 py-16 sm:px-8">
      <h1 className="text-4xl font-bold tracking-tight">Write to us</h1>
      <p className="mb-10 mt-4 text-lg leading-relaxed text-slate-700">
        {interest === "setup"
          ? "Say how many companies and clients you juggle and where the work lives today. That is enough to start."
          : interest === "pro"
            ? "Leave your email and you will hear when Pro opens. Add what you would pay for, if you like."
            : "Questions, problems, ideas. A person reads every message."}
      </p>
      <ContactForm about={interest} />
    </div>
  )
}
