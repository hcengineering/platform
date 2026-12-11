//
// Copyright © 2026 Hardcore Engineering Inc.
// SPDX-License-Identifier: EPL-2.0
//
import type { Ref, TxOperations } from '@hcengineering/core'
import type { Component, Issue, Project } from '@hcengineering/tracker'
import type { ComponentToUpdate, IssueToUpdate } from '../../../utils'

export async function getOrCreateMoveComponent (
  client: TxOperations,
  component: Component,
  targetProject: Ref<Project>,
  components: Component[]
): Promise<Ref<Component>> {
  const existing = components.find((it) => it.space === targetProject && it.label === component.label)
  if (existing !== undefined) return existing._id

  const created: Ref<Component> = await client.createDoc(component._class, targetProject, {
    label: component.label,
    attachments: 0,
    description: component.description,
    comments: 0,
    lead: component.lead
  })
  return created
}

/** Resolve component choices against a stable snapshot while components are being created. */
export async function prepareMoveComponents (
  client: TxOperations,
  issues: Issue[],
  targetProject: Ref<Project>,
  components: Component[],
  keepOriginal: boolean,
  componentToUpdate: Record<Ref<Component>, ComponentToUpdate | undefined>,
  issueToUpdate: Map<Ref<Issue>, IssueToUpdate>
): Promise<Map<Ref<Issue>, IssueToUpdate>> {
  const replacements = { ...componentToUpdate }
  const updates = new Map(Array.from(issueToUpdate, ([id, update]) => [id, { ...update }]))
  const resolved = new Map<Ref<Component>, Ref<Component>>()
  const resolvedByLabel = new Map<string, Ref<Component>>()

  async function copyComponent (id: Ref<Component>): Promise<Ref<Component> | undefined> {
    const cached = resolved.get(id)
    if (cached !== undefined) return cached
    const component = components.find((it) => it._id === id)
    if (component === undefined) return undefined
    const ref =
      resolvedByLabel.get(component.label) ??
      (await getOrCreateMoveComponent(client, component, targetProject, components))
    resolved.set(id, ref)
    resolvedByLabel.set(component.label, ref)
    return ref
  }

  for (const issue of issues) {
    const update = updates.get(issue._id) ?? {}
    if (issue.component != null) {
      if (keepOriginal && update.useComponent !== true) {
        update.component = await copyComponent(issue.component)
      } else if (update.useComponent !== true) {
        const replacement = replacements[issue.component]
        if (replacement !== undefined) {
          update.component = replacement.create === true ? await copyComponent(replacement.ref) : replacement.ref
        }
      } else if (update.createComponent === true) {
        update.component = await copyComponent(issue.component)
      }
    }
    updates.set(issue._id, update)
  }
  return updates
}
