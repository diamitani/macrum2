import { Badge } from "@/components/ui/badge"
import { HEALTH, type Health } from "@/lib/health"
import { cn } from "@/lib/utils"

export function HealthBadge({ health, className }: { health: Health | null; className?: string }) {
  if (!health) return null
  return (
    <Badge variant="outline" className={cn("border-transparent", HEALTH[health].badge, className)}>
      {HEALTH[health].label}
    </Badge>
  )
}
