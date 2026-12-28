/** PAL / ROSTR agent manifest. Stored as YAML on the agent record. */

export interface PalManifest {
  requester: string
  classification: string
  job: {
    trigger: string
    success_metric: string
  }
  backend: {
    persona: string
    inputs: string[]
    skills: string[]
    composio_toolkits: string[]
    approval_rules: string[]
    pal: {
      required_inputs: string[]
      defaults: Record<string, string>
    }
    model_config: {
      provider: string
      model: string
      fallbacks: string[]
    }
  }
}

export const DEFAULT_APPROVAL_RULES = [
  "send",
  "post",
  "publish",
  "delete",
  "gmail",
  "slack",
  "hubspot_write",
  "external_crm_write",
]

export const FREE_MODELS = [
  "openrouter/free",
  "meta-llama/llama-3.3-70b-instruct:free",
  "qwen/qwen3-coder:free",
  "google/gemma-3-27b-it:free",
]

export const BUILTIN_SKILLS = [
  "run-agent-team",
  "plan-project",
  "client-update",
  "weekly-review",
]

export function defaultManifest(input: {
  name: string
  role: string
  instructions: string
  company?: string
}): PalManifest {
  return {
    requester: "workspace-owner",
    classification: "internal-ops",
    job: {
      trigger: "chat",
      success_metric: "The owner can use the result without rewriting it.",
    },
    backend: {
      persona: `${input.name}, ${input.role}${input.company ? ` for ${input.company}` : ""}. ${input.instructions}`.trim(),
      inputs: ["message", "workspace"],
      skills: ["run-agent-team"],
      composio_toolkits: [],
      approval_rules: [...DEFAULT_APPROVAL_RULES],
      pal: {
        required_inputs: ["message"],
        defaults: { tone: "plain", audience: "owner" },
      },
      model_config: {
        provider: "openrouter",
        model: "openrouter/free",
        fallbacks: FREE_MODELS.slice(1),
      },
    },
  }
}

function yamlScalar(value: string): string {
  if (value === "" || /[:#\n]|^\s|\s$/.test(value)) return JSON.stringify(value)
  return value
}

function emit(value: unknown, indent: number): string {
  const pad = "  ".repeat(indent)
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]"
    return value.map((item) => `\n${pad}- ${typeof item === "object" && item ? emit(item, indent + 1).trimStart() : yamlScalar(String(item))}`).join("")
  }
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .map(([key, item]) => {
        if (item && typeof item === "object") return `\n${pad}${key}:${emit(item, indent + 1)}`
        return `\n${pad}${key}: ${yamlScalar(String(item ?? ""))}`
      })
      .join("")
  }
  return yamlScalar(String(value ?? ""))
}

export function manifestToYaml(manifest: PalManifest): string {
  return `${emit(manifest, 0).trim()}\n`
}

function parseScalar(raw: string): string {
  const text = raw.trim()
  if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))) {
    try {
      return JSON.parse(text.replace(/^'/, '"').replace(/'$/, '"'))
    } catch {
      return text.slice(1, -1)
    }
  }
  return text
}

/** Tiny YAML subset: nested maps, string lists, and scalars. Enough for agent.yaml. */
export function parseManifestYaml(source: string): PalManifest {
  const lines = source.replace(/\t/g, "  ").split(/\r?\n/)
  const root: Record<string, unknown> = {}
  const stack: { indent: number; value: Record<string, unknown> | unknown[] }[] = [{ indent: -1, value: root }]

  const current = () => stack[stack.length - 1]

  for (const raw of lines) {
    if (!raw.trim() || raw.trim().startsWith("#")) continue
    const indent = raw.match(/^ */)?.[0].length ?? 0
    const line = raw.trim()
    while (stack.length > 1 && indent <= current().indent) stack.pop()
    const parent = current().value

    if (line.startsWith("- ")) {
      if (!Array.isArray(parent)) throw new Error("List item found outside a list.")
      parent.push(parseScalar(line.slice(2)))
      continue
    }
    const split = line.indexOf(":")
    if (split < 0) throw new Error(`Could not read line: ${line}`)
    const key = line.slice(0, split).trim()
    const rest = line.slice(split + 1).trim()
    if (!rest) {
      const nextLine = lines[lines.indexOf(raw) + 1]?.trim() ?? ""
      const child: Record<string, unknown> | unknown[] = nextLine.startsWith("- ") ? [] : {}
      if (Array.isArray(parent)) parent.push({ [key]: child })
      else parent[key] = child
      stack.push({ indent, value: child })
    } else if (Array.isArray(parent)) {
      parent.push({ [key]: parseScalar(rest) })
    } else {
      parent[key] = rest === "[]" ? [] : parseScalar(rest)
    }
  }

  return normalizeManifest(root)
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item)).filter(Boolean)
  if (typeof value === "string" && value.trim()) return value.split(",").map((item) => item.trim()).filter(Boolean)
  return []
}

export function normalizeManifest(raw: unknown): PalManifest {
  const data = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>
  const job = (data.job && typeof data.job === "object" ? data.job : {}) as Record<string, unknown>
  const backend = (data.backend && typeof data.backend === "object" ? data.backend : {}) as Record<string, unknown>
  const pal = (backend.pal && typeof backend.pal === "object" ? backend.pal : {}) as Record<string, unknown>
  const model = (backend.model_config && typeof backend.model_config === "object" ? backend.model_config : {}) as Record<string, unknown>
  const defaults = pal.defaults && typeof pal.defaults === "object" ? (pal.defaults as Record<string, string>) : {}
  return {
    requester: String(data.requester || "workspace-owner"),
    classification: String(data.classification || "internal-ops"),
    job: {
      trigger: String(job.trigger || "chat"),
      success_metric: String(job.success_metric || "The owner can use the result."),
    },
    backend: {
      persona: String(backend.persona || "Helpful Macrum agent."),
      inputs: asStringArray(backend.inputs),
      skills: asStringArray(backend.skills),
      composio_toolkits: asStringArray(backend.composio_toolkits),
      approval_rules: asStringArray(backend.approval_rules).length ? asStringArray(backend.approval_rules) : [...DEFAULT_APPROVAL_RULES],
      pal: {
        required_inputs: asStringArray(pal.required_inputs).length ? asStringArray(pal.required_inputs) : ["message"],
        defaults,
      },
      model_config: {
        provider: String(model.provider || "openrouter"),
        model: String(model.model || "openrouter/free"),
        fallbacks: asStringArray(model.fallbacks).length ? asStringArray(model.fallbacks) : FREE_MODELS.slice(1),
      },
    },
  }
}
