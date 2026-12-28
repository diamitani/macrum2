"use client"

import { ContentCreatorProvider } from "@/context/content-creator-context"
import { ContentCreatorWorkspace } from "@/components/content-creator/workspace"

export default function ContentCreatorPage() {
  return (
    <ContentCreatorProvider>
      <ContentCreatorWorkspace />
    </ContentCreatorProvider>
  )
}
