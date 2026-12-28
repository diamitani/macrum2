"use client"

import { Fragment, type ReactNode } from "react"

/** Tiny markdown renderer: headings, lists, emphasis, links, and code. No HTML injection. */
export function MarkdownPreview({ source }: { source: string }) {
  const blocks = splitBlocks(source)
  if (!source.trim()) {
    return <p className="text-sm text-muted-foreground">Nothing to preview yet.</p>
  }
  return <div className="space-y-3 text-sm leading-relaxed">{blocks.map((block, i) => renderBlock(block, i))}</div>
}

function splitBlocks(source: string): string[] {
  return source.replace(/\r\n/g, "\n").split(/\n{2,}/)
}

function renderBlock(block: string, key: number): ReactNode {
  const lines = block.split("\n")
  if (lines.every((line) => /^[-*] /.test(line))) {
    return (
      <ul key={key} className="list-disc space-y-1 pl-5">
        {lines.map((line, i) => (
          <li key={i}>{inline(line.replace(/^[-*] /, ""))}</li>
        ))}
      </ul>
    )
  }
  if (lines.every((line) => /^\d+\. /.test(line))) {
    return (
      <ol key={key} className="list-decimal space-y-1 pl-5">
        {lines.map((line, i) => (
          <li key={i}>{inline(line.replace(/^\d+\. /, ""))}</li>
        ))}
      </ol>
    )
  }
  if (block.startsWith("```")) {
    const code = block.replace(/^```[^\n]*\n?/, "").replace(/```$/, "")
    return (
      <pre key={key} className="overflow-x-auto rounded-md bg-muted p-3 text-xs">
        <code>{code}</code>
      </pre>
    )
  }
  const heading = /^(#{1,3})\s+(.*)$/.exec(lines[0] ?? "")
  if (heading) {
    const Tag = heading[1].length === 1 ? "h2" : heading[1].length === 2 ? "h3" : "h4"
    return (
      <div key={key} className="space-y-2">
        <Tag className="font-semibold tracking-tight">{inline(heading[2])}</Tag>
        {lines.length > 1 && (
          <p className="whitespace-pre-wrap">
            {lines.slice(1).map((line, i) => (
              <Fragment key={i}>
                {i > 0 && <br />}
                {inline(line)}
              </Fragment>
            ))}
          </p>
        )}
      </div>
    )
  }
  if (lines.every((line) => line.startsWith("> "))) {
    return (
      <blockquote key={key} className="border-l-2 pl-3 text-muted-foreground">
        {lines.map((line, i) => (
          <p key={i}>{inline(line.slice(2))}</p>
        ))}
      </blockquote>
    )
  }
  return (
    <p key={key} className="whitespace-pre-wrap">
      {lines.map((line, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          {inline(line)}
        </Fragment>
      ))}
    </p>
  )
}

function inline(text: string): ReactNode[] {
  const tokens: ReactNode[] = []
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g
  let last = 0
  let match: RegExpExecArray | null
  let i = 0
  while ((match = pattern.exec(text))) {
    if (match.index > last) tokens.push(text.slice(last, match.index))
    const token = match[0]
    if (token.startsWith("**")) tokens.push(<strong key={i++}>{token.slice(2, -2)}</strong>)
    else if (token.startsWith("*")) tokens.push(<em key={i++}>{token.slice(1, -1)}</em>)
    else if (token.startsWith("`")) tokens.push(<code key={i++} className="rounded bg-muted px-1 text-xs">{token.slice(1, -1)}</code>)
    else {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token)
      const href = link?.[2] ?? ""
      const safe = /^https?:\/\//i.test(href)
      tokens.push(
        safe ? (
          <a key={i++} href={href} target="_blank" rel="noopener noreferrer" className="underline">
            {link?.[1]}
          </a>
        ) : (
          <span key={i++}>{link?.[1] ?? token}</span>
        ),
      )
    }
    last = match.index + token.length
  }
  if (last < text.length) tokens.push(text.slice(last))
  return tokens
}
