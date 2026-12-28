"use client"

import { useRef, useState } from "react"
import { Download, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useCloud } from "@/context/cloud-context"
import { KINDS, LEGACY_KEYS, countItems, readBackup } from "@/lib/records"

/** Download everything in the account as one file, or add a file back in. */
export function DataBackup() {
  const { store, setItems, flush } = useCloud()
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [isImporting, setIsImporting] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  const download = () => {
    const data = Object.fromEntries(KINDS.map((kind) => [LEGACY_KEYS[kind], store[kind]]))
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }))
    const link = document.createElement("a")
    link.href = url
    link.download = `macrum-backup-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(url)
    setMessage({ ok: true, text: `Downloaded ${countItems(store)} items.` })
  }

  const upload = async (file: File) => {
    setIsImporting(true)
    setMessage(null)
    try {
      const incoming = readBackup(JSON.parse(await file.text()))
      const total = countItems(incoming)
      if (total === 0) throw new Error("empty")
      for (const kind of KINDS) {
        const ids = new Set(incoming[kind].map((item) => item.id))
        if (ids.size) setItems(kind, (prev) => [...prev.filter((item) => !ids.has(item.id)), ...incoming[kind]])
      }
      setMessage(
        (await flush())
          ? { ok: true, text: `Imported ${total} items into your account.` }
          : { ok: false, text: "Imported here, but not saved to your account yet. Keep this tab open." },
      )
    } catch {
      setMessage({ ok: false, text: "That file is not a Macrum backup. Nothing was changed." })
    }
    setIsImporting(false)
  }

  return (
    <Card id="data" className="scroll-mt-6">
      <CardHeader>
        <CardTitle>Backup</CardTitle>
        <CardDescription>
          Download everything in your account, or import a backup file. Importing updates matching items and adds new
          ones. It never deletes.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={download}>
            <Download className="mr-2 h-4 w-4" />
            Download backup
          </Button>
          <Button variant="outline" size="sm" disabled={isImporting} onClick={() => fileInput.current?.click()}>
            <Upload className="mr-2 h-4 w-4" />
            {isImporting ? "Importing..." : "Import backup"}
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            aria-label="Backup file"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ""
              if (file) void upload(file)
            }}
          />
        </div>
        {message && (
          <p role="status" className={message.ok ? "text-sm" : "text-sm text-destructive"}>
            {message.text}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
