"use client"

import { useState } from "react"
import { DndContext, PointerSensor, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core"
import { DealCard } from "@/components/deal-card"
import { useDeals } from "@/context/deal-context"
import { DEAL_STAGES, formatDealAmount, type Deal, type DealStage } from "@/types/deal"
import { cn } from "@/lib/utils"

function Column({ stage, deals, onMove }: { stage: (typeof DEAL_STAGES)[number]; deals: Deal[]; onMove: (id: string, stage: DealStage) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.value })
  return (
    <div className="flex w-64 shrink-0 flex-col rounded-lg border bg-muted/40 lg:w-auto lg:min-w-0 lg:flex-1">
      <div className="border-b px-3 py-2">
        <h3 className="text-sm font-semibold">
          {stage.label} <span className="font-normal text-muted-foreground">{deals.length}</span>
        </h3>
        <p className="text-xs text-muted-foreground">{formatDealAmount(deals.reduce((sum, d) => sum + d.amount, 0))}</p>
      </div>
      <div ref={setNodeRef} className={cn("flex min-h-40 flex-1 flex-col gap-2 p-2", isOver && "rounded-b-lg bg-primary/10")}>
        {deals.map((deal) => (
          <DealCard key={deal.id} deal={deal} onMove={onMove} />
        ))}
      </div>
    </div>
  )
}

/** Deals by stage. Drag a card to move it. */
export function Pipeline({ deals }: { deals: Deal[] }) {
  const { updateDeal } = useDeals()
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
  const [dragging, setDragging] = useState(false)
  const move = (id: string, stage: DealStage) => {
    if (deals.find((d) => d.id === id)?.stage !== stage) void updateDeal(id, { stage })
  }
  const end = ({ active, over }: DragEndEvent) => {
    setDragging(false)
    if (over) move(active.id as string, over.id as DealStage)
  }
  return (
    <DndContext sensors={sensors} onDragStart={() => setDragging(true)} onDragEnd={end} onDragCancel={() => setDragging(false)}>
      <div className={cn("flex gap-3 pb-3", dragging ? "overflow-visible" : "overflow-x-auto")}>
        {DEAL_STAGES.map((stage) => (
          <Column key={stage.value} stage={stage} deals={deals.filter((d) => d.stage === stage.value)} onMove={move} />
        ))}
      </div>
    </DndContext>
  )
}
