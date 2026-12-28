import type { Metadata } from "next"
import { LegalPage } from "@/components/marketing/legal-page"

export const metadata: Metadata = { title: "Privacy", description: "What Macrum stores, who can see it and how to remove it." }

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy"
      intro="What Macrum stores, who can see it, and how to get it out or removed."
      sections={[
        {
          title: "What is stored",
          body: [
            "Your name, email address and an encrypted form of your password. The companies, projects, tasks, people, deals, notes, expenses and agent work you enter. A record of what connected agents did.",
            "If you use the contact form: what you type into it.",
            "Your login may also work on other products by the same maker, because they share one login system. What you enter in Macrum is not shown in those products.",
          ],
        },
        {
          title: "Who can see it",
          body: [
            "Other Macrum users cannot see your data. The people who run Macrum can reach the database to keep it working and to help you when you ask.",
            "Anyone holding an agent key you created can read your companies, projects, tasks and agents until you turn that key off. Anyone holding a status page link can see the page you published until you turn the link off.",
          ],
        },
        {
          title: "Companies that process it",
          body: [
            "Supabase stores the database and logins. Vercel hosts the website. Google measures visits to it. When you connect Claude, what it reads from Macrum goes to Anthropic under your own agreement with them.",
            "Your data is not sold and not used for advertising.",
          ],
        },
        {
          title: "Cookies and browser storage",
          body: [
            "Macrum keeps your sign-in and a few display choices in your browser.",
            "The public pages use Google Analytics to count visits. It sets its own cookies and tells Google which pages were opened during that visit, on what kind of device and from roughly where. It is never sent what you type into Macrum, and client status pages do not load it.",
          ],
        },
        {
          title: "Taking it out or removing it",
          body: [
            "Settings, Backup downloads everything in your account. To have your account and its data deleted, write through the contact page from the email address you signed up with.",
          ],
        },
      ]}
    />
  )
}
