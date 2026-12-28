import Link from "next/link"

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-2xl font-semibold">This page is not here</h1>
      <p className="max-w-md text-muted-foreground">
        The link may be mistyped, or whoever shared it has turned it off. Ask them for a new one.
      </p>
      <Link href="/" className="underline">
        Go to Macrum
      </Link>
    </div>
  )
}
