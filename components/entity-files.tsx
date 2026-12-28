"use client"

import { useEffect, useRef, useState } from "react"
import { Download, FileText, Pencil, Trash2, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useEntityWorkspace } from "@/context/entity-workspace-context"
import { previewKind, type EntityFileMeta } from "@/lib/entity-files"
import { ENTITY_LABEL, type EntityScope } from "@/lib/entity-scope"
import { cn } from "@/lib/utils"

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** Drag-and-drop file list for one company, project, or task. */
export function EntityFiles({ entityType, entityId }: EntityScope) {
  const scope = { entityType, entityId }
  const { ready, filesFor, uploadFiles, renameFile, tagFile, removeFile, downloadFile, openFile } = useEntityWorkspace()
  const files = filesFor(scope)
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [preview, setPreview] = useState<{ meta: EntityFileMeta; url: string; text?: string } | null>(null)
  const [editing, setEditing] = useState<EntityFileMeta | null>(null)
  const [editName, setEditName] = useState("")
  const [editTags, setEditTags] = useState("")

  useEffect(() => {
    return () => {
      if (preview?.url) URL.revokeObjectURL(preview.url)
    }
  }, [preview])

  const onDrop = (event: React.DragEvent) => {
    event.preventDefault()
    setDragging(false)
    if (event.dataTransfer.files.length) void uploadFiles(scope, event.dataTransfer.files)
  }

  const showPreview = async (file: EntityFileMeta) => {
    const opened = await openFile(file.id)
    if (!opened) return
    const kind = previewKind(file.mime, file.name)
    const text = kind === "text" ? await opened.blob.text() : undefined
    setPreview({ meta: file, url: opened.url, text })
  }

  return (
    <div className="space-y-4">
      <div
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "rounded-lg border border-dashed p-6 text-center",
          dragging ? "border-primary bg-primary/5" : "border-muted-foreground/30",
        )}
      >
        <Upload className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
        <p className="text-sm font-medium">Drop files for this {ENTITY_LABEL[entityType]}</p>
        <p className="mt-1 text-xs text-muted-foreground">PDFs, images, decks, and docs up to 25 MB. Stored in this browser.</p>
        <Button className="mt-3" size="sm" variant="outline" onClick={() => inputRef.current?.click()}>
          Choose files
        </Button>
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          aria-label={`Upload files for this ${ENTITY_LABEL[entityType]}`}
          onChange={(event) => {
            if (event.target.files?.length) void uploadFiles(scope, event.target.files)
            event.target.value = ""
          }}
        />
      </div>

      {!ready ? (
        <p className="text-sm text-muted-foreground">Loading files…</p>
      ) : files.length === 0 ? (
        <p className="rounded-lg border p-6 text-center text-sm text-muted-foreground">No files yet.</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {files.map((file) => (
            <li key={file.id} className="flex flex-wrap items-center gap-3 p-3">
              <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => void showPreview(file)}>
                <p className="truncate text-sm font-medium hover:underline">{file.name}</p>
                <p className="text-xs text-muted-foreground">
                  {formatSize(file.size)}
                  {file.tags.length > 0 ? ` · ${file.tags.join(", ")}` : ""}
                </p>
              </button>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" aria-label={`Download ${file.name}`} onClick={() => void downloadFile(file.id)}>
                  <Download className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Rename ${file.name}`}
                  onClick={() => {
                    setEditing(file)
                    setEditName(file.name)
                    setEditTags(file.tags.join(", "))
                  }}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete ${file.name}`}
                  onClick={() => {
                    if (confirm(`Delete "${file.name}"?`)) void removeFile(file.id)
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={Boolean(preview)} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{preview?.meta.name}</DialogTitle>
            <DialogDescription>Preview of the uploaded file.</DialogDescription>
          </DialogHeader>
          {preview && previewKind(preview.meta.mime, preview.meta.name) === "image" && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview.url} alt={preview.meta.name} className="max-h-[70vh] w-full object-contain" />
          )}
          {preview && previewKind(preview.meta.mime, preview.meta.name) === "pdf" && (
            <iframe title={preview.meta.name} src={preview.url} className="h-[70vh] w-full rounded-md border" />
          )}
          {preview && previewKind(preview.meta.mime, preview.meta.name) === "text" && (
            <pre className="max-h-[70vh] overflow-auto whitespace-pre-wrap rounded-md bg-muted p-3 text-xs">{preview.text}</pre>
          )}
          {preview && previewKind(preview.meta.mime, preview.meta.name) === "none" && (
            <p className="text-sm text-muted-foreground">This file type cannot be previewed. Download it to open it.</p>
          )}
          <DialogFooter>
            {preview && (
              <Button variant="outline" onClick={() => void downloadFile(preview.meta.id)}>
                Download
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename or tag file</DialogTitle>
            <DialogDescription>The file stays attached to this {ENTITY_LABEL[entityType]}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="file-name">Name</Label>
              <Input id="file-name" value={editName} onChange={(event) => setEditName(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="file-tags">Tags</Label>
              <Input
                id="file-tags"
                value={editTags}
                onChange={(event) => setEditTags(event.target.value)}
                placeholder="contract, draft"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!editing) return
                void renameFile(editing.id, editName)
                void tagFile(
                  editing.id,
                  editTags
                    .split(",")
                    .map((tag) => tag.trim())
                    .filter(Boolean),
                )
                setEditing(null)
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
