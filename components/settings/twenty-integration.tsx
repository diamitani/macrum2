"use client"

import { useCallback, useEffect, useState } from "react"
import { apiFetch } from "@/lib/api-fetch"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Cloud, Loader2, RefreshCw, Terminal } from "lucide-react"

interface TwentyStatus {
  configured: boolean
  baseUrl: string
  ok?: boolean
  companiesCount?: number | null
  error?: string
  hint?: string
}

export function TwentyIntegration() {
  const [status, setStatus] = useState<TwentyStatus | null>(null)
  const [isChecking, setIsChecking] = useState(true)

  const checkStatus = useCallback(async () => {
    setIsChecking(true)
    try {
      const res = await apiFetch("/api/twenty/status")
      const data = (await res.json()) as TwentyStatus
      setStatus(data)
    } catch {
      setStatus({
        configured: false,
        baseUrl: "https://api.twenty.com",
        error: "Could not reach the status endpoint.",
      })
    } finally {
      setIsChecking(false)
    }
  }, [])

  useEffect(() => {
    void checkStatus()
  }, [checkStatus])

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted">
              <Cloud className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Twenty CRM</CardTitle>
              <CardDescription>Sync companies, people, and opportunities with your Twenty workspace</CardDescription>
            </div>
          </div>
          {isChecking ? (
            <Badge variant="secondary">
              <Loader2 className="mr-1 h-3 w-3 animate-spin" /> Checking
            </Badge>
          ) : status?.configured && status.ok ? (
            <Badge className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
              Connected
            </Badge>
          ) : (
            <Badge variant="secondary">Not connected</Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="text-sm">
          <span className="font-medium">Base URL:</span>{" "}
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs">
            {status?.baseUrl ?? "https://api.twenty.com"}
          </code>
        </div>

        {!isChecking && !status?.configured && (
          <Alert>
            <Terminal className="h-4 w-4" />
            <AlertTitle>Connect your Twenty API key</AlertTitle>
            <AlertDescription className="space-y-2">
              <p>
                {status?.hint ??
                  "Set TWENTY_API_KEY as a server environment variable, then redeploy."}
              </p>
              <p className="text-xs">
                The key lives only in your server environment — it is never shown here, stored in the
                browser, or committed to git.
              </p>
            </AlertDescription>
          </Alert>
        )}

        {!isChecking && status?.configured && status.ok === false && (
          <Alert variant="destructive">
            <AlertTitle>Connection failed</AlertTitle>
            <AlertDescription>{status.error}</AlertDescription>
          </Alert>
        )}

        {!isChecking && status?.configured && status.ok && (
          <p className="text-sm text-muted-foreground">
            Twenty responded successfully
            {typeof status.companiesCount === "number" ? ` (${status.companiesCount} companies in workspace)` : ""}.
          </p>
        )}

        <Button variant="outline" size="sm" onClick={checkStatus} disabled={isChecking}>
          {isChecking ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="mr-2 h-4 w-4" />
          )}
          {isChecking ? "Testing..." : "Test connection"}
        </Button>
      </CardContent>
    </Card>
  )
}
