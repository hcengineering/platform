//
// Copyright © 2026 Hardcore Engineering Inc.
// SPDX-License-Identifier: EPL-2.0
//
import type { Ref } from '@hcengineering/core'
import type { Component, Issue, Project } from '@hcengineering/tracker'

export function getMissingComponents (
  issues: Issue[],
  components: Component[],
  targetProject: Ref<Project> | undefined
): Component[] {
  if (targetProject === undefined) return []

  const missing = new Map<Ref<Component>, Component>()
  for (const issue of issues) {
    if (issue.space === targetProject || issue.component == null) continue

    const component = components.find((it) => it._id === issue.component)
    if (
      component !== undefined &&
      !components.some((it) => it.space === targetProject && it.label === component.label)
    ) {
      missing.set(component._id, component)
    }
  }
  return Array.from(missing.values())
}
