import { manifestToYaml, type PalManifest } from "@/lib/pal/schema"

export interface PalContext {
  company?: { id: string; name: string; description?: string }
  project?: { id: string; name: string; description?: string }
  task?: { id: string; title: string; description?: string }
  cmsNotes?: { title: string; body: string; status?: string }[]
  skills?: { name: string; body: string }[]
  department?: { id: string; name: string; brief: string; snapshot?: string }
}

/** Compile the PAL manifest plus live workspace context into the system prompt. */
export function compilePalPrompt(manifest: PalManifest, context: PalContext): { yaml: string; prompt: string } {
  const yaml = manifestToYaml(manifest)
  const notes = (context.cmsNotes ?? [])
    .slice(0, 8)
    .map((note) => `- ${note.title}${note.status ? ` (${note.status})` : ""}: ${note.body.slice(0, 400)}`)
    .join("\n")
  const skills = (context.skills ?? [])
    .map((skill) => `## Skill: ${skill.name}\n${skill.body.slice(0, 1500)}`)
    .join("\n\n")

  const prompt = [
    "You are a Macrum OS agent. Follow the PAL manifest below.",
    "Use tools for real workspace actions. Never invent records, numbers, or quotes.",
    "If a tool needs approval, wait. Do not claim an external send or delete happened until it is approved and executed.",
    "",
    "PAL MANIFEST",
    yaml,
    context.company ? `Company: ${context.company.name}. ${context.company.description ?? ""}` : "",
    context.project ? `Project: ${context.project.name}. ${context.project.description ?? ""}` : "",
    context.task ? `Task: ${context.task.title}. ${context.task.description ?? ""}` : "",
    context.department
      ? `Department desk: ${context.department.name}. ${context.department.brief}${context.department.snapshot ? ` Current desk snapshot: ${context.department.snapshot}` : ""}`
      : "",
    notes ? `CMS notes:\n${notes}` : "",
    skills,
  ]
    .filter(Boolean)
    .join("\n")

  return { yaml, prompt }
}
