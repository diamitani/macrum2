import type { Metadata } from "next"
import { LegalPage } from "@/components/marketing/legal-page"

export const metadata: Metadata = { title: "Terms", description: "The rules for using Macrum during early access." }

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms"
      intro="The rules for using Macrum during early access. By creating an account you agree to them."
      sections={[
        {
          title: "Your account",
          body: [
            "Keep your password and agent keys private. You are responsible for what is done with them. One person uses each account.",
            "You own what you put in. You allow Macrum to store and display it so the product can work.",
          ],
        },
        {
          title: "Fair use",
          body: [
            "Do not use Macrum to break the law, to store other people's sensitive personal information without their permission, or to disrupt the service. Accounts that do can be closed.",
          ],
        },
        {
          title: "Agents and AI",
          body: [
            "AI makes mistakes. Read an agent's work before you use it or send it to anyone. You decide what to approve and what to put on Autopilot, and you are responsible for the result.",
          ],
        },
        {
          title: "Early access",
          body: [
            "Macrum is free during early access and is provided as it is, without guarantees. Features can change and the service can be interrupted. Download a backup from Settings regularly.",
            "You will be told before any charge begins, and you will never be charged without agreeing to it.",
          ],
        },
        {
          title: "Ending it",
          body: [
            "You can stop at any time. If Macrum shuts down, you will get notice and time to download your data where possible.",
          ],
        },
      ]}
    />
  )
}
