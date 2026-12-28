"use client"

import { NPAO, TIME_CHOICES, formatMinutes, npaoInfo, type Npao } from "@/lib/npao"
import { cn } from "@/lib/utils"

const SELECT =
  "h-8 cursor-pointer rounded-md border bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

/** The letter N, A, P or O. */
export function NpaoLetter({ value, className }: { value: Npao; className?: string }) {
  const info = npaoInfo(value)
  return (
    <span
      title={`${info.label}: ${info.hint}`}
      className={cn("inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-xs font-bold", info.tone, className)}
    >
      <span aria-hidden>{info.letter}</span>
      <span className="sr-only">{info.label}</span>
    </span>
  )
}

export function NpaoSelect({ value, onChange, label, className }: {
  value: Npao
  onChange: (value: Npao) => void
  label: string
  className?: string
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as Npao)} className={cn(SELECT, className)}>
      {NPAO.map((c) => (
        <option key={c.value} value={c.value}>
          {c.label}
        </option>
      ))}
    </select>
  )
}

export function TimeSelect({ value, onChange, label, className }: {
  value: number
  onChange: (value: number) => void
  label: string
  className?: string
}) {
  const choices = TIME_CHOICES.includes(value) ? TIME_CHOICES : [...TIME_CHOICES, value].sort((a, b) => a - b)
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(Number(e.target.value))} className={cn(SELECT, className)}>
      {choices.map((minutes) => (
        <option key={minutes} value={minutes}>
          {formatMinutes(minutes)}
        </option>
      ))}
    </select>
  )
}
