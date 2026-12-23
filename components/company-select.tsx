"use client"

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useBusinesses } from "@/context/business-context"
import { SIDES, SIDE_KEYS, sideOf, type Side } from "@/lib/sides"

interface CompanySelectProps {
  value: string
  onValueChange: (value: string) => void
  /** Limit the list to one section. */
  side?: Side
  /** Adds an "all" option with this label, for filters. */
  allLabel?: string
  className?: string
  id?: string
}

/** Company picker with Portfolio and Clients listed under their own headings. */
export function CompanySelect({ value, onValueChange, side, allLabel, className, id }: CompanySelectProps) {
  const { businesses } = useBusinesses()
  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger id={id} className={className} aria-label="Company">
        <SelectValue placeholder="Select a company" />
      </SelectTrigger>
      <SelectContent>
        {allLabel && <SelectItem value="all">{allLabel}</SelectItem>}
        {SIDE_KEYS.filter((key) => !side || key === side).map((key) => {
          const companies = businesses
            .filter((b) => sideOf(b) === key)
            .sort((a, b) => a.name.localeCompare(b.name))
          if (companies.length === 0) return null
          return (
            <SelectGroup key={key}>
              <SelectLabel>{SIDES[key].label}</SelectLabel>
              {companies.map((company) => (
                <SelectItem key={company.id} value={company.id}>
                  {company.name}
                </SelectItem>
              ))}
            </SelectGroup>
          )
        })}
      </SelectContent>
    </Select>
  )
}
