"use client"

import { useEffect, useState } from "react"
import { DueDates } from "@/components/calendar/due-dates"
import { MyTime } from "@/components/calendar/my-time"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

const STORAGE_KEY = "macrum_calendar_view"

export default function CalendarPage() {
  const [view, setView] = useState("time")

  // Whichever view you used last, on this device.
  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEY) === "due") setView("due")
    } catch {
      // My time it is.
    }
  }, [])
  const change = (next: string) => {
    setView(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Not remembered this time.
    }
  }

  return (
    <Tabs value={view} onValueChange={change} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">Calendar</h1>
        <TabsList>
          <TabsTrigger value="time">My time</TabsTrigger>
          <TabsTrigger value="due">Due dates</TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="time">
        <MyTime />
      </TabsContent>
      <TabsContent value="due">
        <DueDates />
      </TabsContent>
    </Tabs>
  )
}
