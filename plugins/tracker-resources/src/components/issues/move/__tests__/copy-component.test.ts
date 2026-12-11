//
// Copyright © 2026 Hardcore Engineering Inc.
// SPDX-License-Identifier: EPL-2.0
//
import type { Ref, TxOperations } from '@hcengineering/core'
import type { Component, Issue, Project } from '@hcengineering/tracker'
import { getOrCreateMoveComponent, prepareMoveComponents } from '../copy-component'
import type { ComponentToUpdate, IssueToUpdate } from '../../../../utils'

const source = 'source' as Ref<Project>
const target = 'target' as Ref<Project>
const component = { _id: 'component', space: source, label: 'Frontend' } as unknown as Component
const matching = { _id: 'matching', space: target, label: 'Frontend' } as unknown as Component

it('uses the reference returned when a component is copied to the destination', async () => {
  const created = 'created-target-component' as Ref<Component>
  const createDoc = jest.fn().mockResolvedValue(created)
  const client = { createDoc } as unknown as TxOperations
  expect(await getOrCreateMoveComponent(client, component, target, [component])).toBe(created)
  expect(createDoc).toHaveBeenCalledWith(component._class, target, {
    label: component.label,
    attachments: 0,
    description: component.description,
    comments: 0,
    lead: component.lead
  })
})

it('reuses a matching destination component rather than creating another copy', async () => {
  const createDoc = jest.fn()
  const client = { createDoc } as unknown as TxOperations
  expect(await getOrCreateMoveComponent(client, component, target, [component, matching])).toBe(matching._id)
  expect(createDoc).not.toHaveBeenCalled()
})

const parent = { _id: 'parent', space: source, component: component._id } as unknown as Issue
const child = { ...parent, _id: 'child' as Ref<Issue> }

it('copies a shared parent and child component once despite live replacement updates', async () => {
  const created = 'copied' as Ref<Component>
  const choices: Record<Ref<Component>, ComponentToUpdate | undefined> = {
    [component._id]: { ref: component._id, create: true }
  }
  const createDoc = jest.fn().mockImplementation(async () => {
    choices[component._id] = undefined
    return created
  })
  const updates = await prepareMoveComponents(
    { createDoc } as unknown as TxOperations,
    [parent, child],
    target,
    [component],
    false,
    choices,
    new Map()
  )
  expect(updates.get(parent._id)?.component).toBe(created)
  expect(updates.get(child._id)?.component).toBe(created)
  expect(createDoc).toHaveBeenCalledTimes(1)
})

it('keeps two original components even when the dialog updates during the second copy', async () => {
  const second = { ...component, _id: 'second' as Ref<Component>, label: 'Backend' }
  const secondIssue = { ...child, component: second._id }
  const originalUpdates = new Map<Ref<Issue>, IssueToUpdate>([
    [parent._id, { component: component._id }],
    [secondIssue._id, { component: second._id }]
  ])
  const createDoc = jest
    .fn()
    .mockResolvedValueOnce('target-first')
    .mockImplementationOnce(async () => {
      const original = originalUpdates.get(parent._id)
      if (original !== undefined) original.component = component._id
      return 'target-second'
    })
  const updates = await prepareMoveComponents(
    { createDoc } as unknown as TxOperations,
    [parent, secondIssue],
    target,
    [component, second],
    true,
    {},
    originalUpdates
  )
  expect(updates.get(parent._id)?.component).toBe('target-first')
  expect(updates.get(secondIssue._id)?.component).toBe('target-second')
  expect(originalUpdates.get(parent._id)?.component).toBe(component._id)
})

it('retains an explicit issue replacement when original attributes are kept', async () => {
  const createDoc = jest.fn()
  const updates = await prepareMoveComponents(
    { createDoc } as unknown as TxOperations,
    [parent],
    target,
    [component, matching],
    true,
    {},
    new Map([[parent._id, { component: matching._id, useComponent: true }]])
  )
  expect(updates.get(parent._id)?.component).toBe(matching._id)
  expect(createDoc).not.toHaveBeenCalled()
})

it('assigns the created destination ID for a per-issue copy override', async () => {
  const createDoc = jest.fn().mockResolvedValue('target-copy')
  const updates = await prepareMoveComponents(
    { createDoc } as unknown as TxOperations,
    [parent],
    target,
    [component],
    false,
    {},
    new Map([[parent._id, { component: component._id, useComponent: true, createComponent: true }]])
  )
  expect(updates.get(parent._id)?.component).toBe('target-copy')
})

it('reuses one copied component for distinct source IDs with the same label', async () => {
  const second = { ...component, _id: 'another-source-component' as Ref<Component> }
  const createDoc = jest.fn().mockResolvedValue('target-shared-label')
  const updates = await prepareMoveComponents(
    { createDoc } as unknown as TxOperations,
    [parent, { ...child, component: second._id }],
    target,
    [component, second],
    true,
    {},
    new Map()
  )
  expect(updates.get(parent._id)?.component).toBe('target-shared-label')
  expect(updates.get(child._id)?.component).toBe('target-shared-label')
  expect(createDoc).toHaveBeenCalledTimes(1)
})
