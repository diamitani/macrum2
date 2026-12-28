/** Shared scope for files and CMS entries attached to a company, project, or task. */
export type EntityType = "company" | "project" | "task"

export interface EntityScope {
  entityType: EntityType
  entityId: string
}

export const ENTITY_LABEL: Record<EntityType, string> = {
  company: "company",
  project: "project",
  task: "task",
}

export function scopeKey(scope: EntityScope): string {
  return `${scope.entityType}:${scope.entityId}`
}

export function matchesScope(
  item: { entityType: EntityType; entityId: string },
  scope: EntityScope,
): boolean {
  return item.entityType === scope.entityType && item.entityId === scope.entityId
}
