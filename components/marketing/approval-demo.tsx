"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"

const DRAFTS = [
  "Hi Maya, the new homepage is ready for you to look at. The booking button now sits at the top on phones, and the old insurance page is gone. If it looks right, reply yes and we go live Friday. Anything off, tell me by Thursday.",
  "Hi Maya, the homepage is ready. Booking is now the first thing people see on a phone. Reply yes and it goes live Friday.",
]

/** Try the approval step that every agent starts with. */
export function ApprovalDemo() {
  const [version, setVersion] = useState(0)
  const [approved, setApproved] = useState(false)
  return (
    <div className="rounded-lg border-2 border-slate-950 bg-white">
      <div className="border-b p-5">
        <p className="font-semibold">Send the homepage for sign-off</p>
        <p className="mt-1 text-sm text-slate-600">
          Client updates agent for Harbor Dental{version === 1 && ", second version"}
        </p>
      </div>
      <p className="min-h-40 p-5 leading-relaxed" aria-live="polite">
        {DRAFTS[version]}
      </p>
      <div className="flex min-h-20 flex-wrap items-center gap-3 border-t p-5">
        {approved ? (
          <>
            <p className="font-medium text-emerald-800" role="status">
              Approved. The task is done.
            </p>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setApproved(false)
                setVersion(0)
              }}
            >
              Start over
            </Button>
          </>
        ) : (
          <>
            <Button onClick={() => setApproved(true)}>Approve</Button>
            {version === 0 && (
              <Button variant="outline" className="border-slate-300 bg-white" onClick={() => setVersion(1)}>
                Send back: make it shorter
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  )
}
