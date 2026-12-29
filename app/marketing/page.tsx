import type { Metadata } from "next"
import Link from "next/link"
import { ApprovalDemo } from "@/components/marketing/approval-demo"
import { TwoSidesDemo } from "@/components/marketing/two-sides-demo"
import { WorkspaceDemo } from "@/components/marketing/workspace-demo"
import { StatusPageView } from "@/components/status-page-view"
import { Button } from "@/components/ui/button"
import { PRO_PAYMENT_LINK } from "@/lib/config"
import type { StatusSnapshot } from "@/lib/status-page"

export const metadata: Metadata = {
  description:
    "Macrum is for people who run their own companies and work for clients. Projects, tasks and AI agents for every company, on one list.",
  alternates: { canonical: "/marketing" },
}

const EXAMPLE_STATUS: StatusSnapshot = {
  company: "Harbor Dental",
  from: "Sam Reyes",
  message: "We are one sign-off away from launch.",
  projects: [
    {
      name: "New website",
      stage: "In review",
      health: "on-track",
      note: "The homepage and booking page are ready for you. We go live the day after you say yes.",
      done: 14,
      total: 16,
    },
    {
      name: "Reminder texts",
      stage: "In progress",
      health: "at-risk",
      note: "Waiting for access to your phone system. Every day without it moves the date by a day.",
      done: 3,
      total: 9,
    },
  ],
}

const CLAUDE = [
  {
    say: "Add a project for the Harbor Dental relaunch and break it into tasks.",
    does: "The project appears under that client with its tasks. Each one goes to you or to one of its agents.",
  },
  {
    say: "Run my Macrum agent team.",
    does: "Claude works through each agent's tasks and hands the results in for your approval.",
  },
  {
    say: "What is about to go wrong this week?",
    does: "You get late work, projects at risk and unanswered approvals across every company.",
  },
]

const FAQ = [
  {
    q: "Who is it for?",
    a: "People who own a few products or companies and also do client work: founders, freelancers, consultants, small studios. One person signs in per account for now. Shared team accounts are not built yet.",
  },
  {
    q: "What do the agents run on?",
    a: "Your own Claude. You connect Claude Code to Macrum with a key, and Claude does the work of whichever agent you ask for. You pay Anthropic for Claude as you do today, and Macrum adds nothing on top.",
  },
  {
    q: "What can Claude see and change?",
    a: "It can read your companies, projects, tasks and agents, and it can add or update companies, projects and tasks. It cannot delete anything or approve its own work, and it cannot open your people, deals, notes or expenses. You can turn a key off at any time.",
  },
  {
    q: "What does a client see?",
    a: "Only the page you publish: the projects you ticked, the words you wrote, and how many tasks are done. They need no account. You can turn the link off or replace it.",
  },
  {
    q: "Can I leave with my data?",
    a: "Yes. Settings has a button that downloads everything in your account as one file.",
  },
]

export default function MarketingPage() {
  return (
    <>
      <section className="mx-auto grid max-w-6xl gap-x-16 gap-y-6 px-5 pb-12 pt-10 sm:px-8 sm:pt-16 lg:grid-cols-[1.7fr_1fr] lg:items-end">
        <h1 className="text-[2.6rem] font-bold leading-[1.02] tracking-[-0.03em] sm:text-6xl lg:text-7xl">
          Your companies and your clients want the same Tuesday.
        </h1>
        <div>
          <p className="text-lg leading-relaxed text-slate-700">
            Macrum keeps what you own and who you work for on separate sides, then puts everything that needs you on one
            list. AI agents can take some of it off your hands.
          </p>
          <Button asChild size="lg" className="mt-6">
            <Link href="/auth/signup">Start free</Link>
          </Button>
        </div>
      </section>

      <TwoSidesDemo />

      <WorkspaceDemo />

      <section id="crm" className="border-t">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
          <h2 className="max-w-2xl text-balance text-4xl font-bold leading-tight tracking-tight">
            Know who is waiting to hear from you
          </h2>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-700">
            Every company has its own people and deals. Log the call, set the day to get back to them, and they appear on
            your list when it comes.
          </p>
          <dl className="mt-12 grid gap-10 md:grid-cols-3">
            <div>
              <dt className="font-semibold">Bring what you have</dt>
              <dd className="mt-1 leading-relaxed text-slate-700">Import from HubSpot, or from a spreadsheet of any other CRM.</dd>
            </div>
            <div>
              <dt className="font-semibold">Deals that go quiet speak up</dt>
              <dd className="mt-1 leading-relaxed text-slate-700">No news for two weeks and it lands on your list.</dd>
            </div>
            <div>
              <dt className="font-semibold">Only what you use</dt>
              <dd className="mt-1 leading-relaxed text-slate-700">No clients? Switch that side off. The menu gets shorter.</dd>
            </div>
          </dl>
        </div>
      </section>

      <section id="agents" className="mx-auto grid max-w-6xl gap-12 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-2 lg:items-start lg:gap-20">
        <div>
          <h2 className="text-balance text-4xl font-bold leading-tight tracking-tight">
            Give every company its own agent team
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-slate-700">
            Start with a ready-made team: a lead, marketing, sales and product for a company you own, or an account lead,
            delivery and client updates for a client. Rewrite any job in plain words, then hand out tasks as you would to
            a person.
          </p>
          <dl className="mt-10 space-y-6">
            <div>
              <dt className="font-semibold">Ask me first</dt>
              <dd className="mt-1 leading-relaxed text-slate-700">
                How every agent starts. Finished work waits for you, and the task stays open until you approve it.
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Autopilot</dt>
              <dd className="mt-1 leading-relaxed text-slate-700">
                The agent finishes its own tasks and you look afterwards. Macrum shows how often you approved its work,
                and only you can switch it on.
              </dd>
            </div>
          </dl>
        </div>
        <ApprovalDemo />
      </section>

      <section className="bg-slate-100">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
          <h2 className="max-w-2xl text-balance text-4xl font-bold leading-tight tracking-tight">
            Tell Claude, and it lands in the right company
          </h2>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-700">
            Create a key in Settings, paste one command, and Claude Code can work inside your account.
          </p>
          <dl className="mt-12 divide-y divide-slate-300 border-y border-slate-300">
            {CLAUDE.map((row) => (
              <div key={row.say} className="grid gap-2 py-6 md:grid-cols-2 md:gap-12">
                <dt className="text-lg font-semibold leading-snug">&ldquo;{row.say}&rdquo;</dt>
                <dd className="leading-relaxed text-slate-700">{row.does}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-12 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[1fr_1.25fr] lg:gap-20">
        <div>
          <h2 className="text-balance text-4xl font-bold leading-tight tracking-tight">
            Answer &ldquo;where are we?&rdquo; before they ask
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-slate-700">
            Publish a status page for any client and send the link. Pick the projects, edit the words, check the preview.
            The page stays exactly as you published it until you publish again.
          </p>
        </div>
        <div className="border-l-8 border-emerald-700 bg-white pl-6 sm:pl-10">
          <StatusPageView snapshot={EXAMPLE_STATUS} embedded />
        </div>
      </section>

      <section id="pricing" className="border-t">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
          <h2 className="text-4xl font-bold tracking-tight">Pricing</h2>
          <div className="mt-10 grid gap-12 md:grid-cols-2 md:gap-20">
            <div>
              <h3 className="text-xl font-semibold">Early access</h3>
              <p className="mt-2 text-5xl font-bold tracking-tight">$0</p>
              <p className="mt-4 leading-relaxed text-slate-700">
                Everything on this page, with no limit on companies, projects or agents, and no card.
              </p>
              <Button asChild size="lg" className="mt-6">
                <Link href="/auth/signup">Start free</Link>
              </Button>
            </div>
            <div>
              <h3 className="text-xl font-semibold">Pro</h3>
              <p className="mt-2 text-5xl font-bold tracking-tight">
                $19 <span className="text-lg font-medium tracking-normal">a month</span>
              </p>
              <p className="mt-4 leading-relaxed text-slate-700">
                {PRO_PAYMENT_LINK
                  ? "One flat price however many clients you have. Supports the product and gets your requests answered first."
                  : "The planned price once early access ends. One flat price, however many clients you have. Say so if you want in, and you will hear before anything changes."}
              </p>
              <Button asChild size="lg" variant="outline" className="mt-6 border-slate-300 bg-white">
                {PRO_PAYMENT_LINK ? (
                  <a href={PRO_PAYMENT_LINK}>Get Pro</a>
                ) : (
                  <Link href="/marketing/contact?about=pro">Tell me when Pro opens</Link>
                )}
              </Button>
            </div>
          </div>
          <p className="mt-12 leading-relaxed text-slate-700">
            Want your companies, projects and agents set up for you?{" "}
            <Link href="/marketing/contact?about=setup" className="font-medium text-slate-950 underline underline-offset-4">
              Ask about setup
            </Link>
            .
          </p>
        </div>
      </section>

      <section className="border-t">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[1fr_2fr]">
          <h2 className="text-4xl font-bold tracking-tight">Questions</h2>
          <div className="divide-y border-y">
            {FAQ.map((item) => (
              <details key={item.q}>
                <summary className="cursor-pointer py-5 text-lg font-semibold">{item.q}</summary>
                <p className="max-w-prose pb-6 leading-relaxed text-slate-700">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
