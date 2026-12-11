//
// Copyright © 2026 Hardcore Engineering Inc.
// SPDX-License-Identifier: EPL-2.0
//
import type { Ref } from '@hcengineering/core'
import type { Component, Issue, Project } from '@hcengineering/tracker'
import { getMissingComponents } from '../missing-components'

const source = 'source' as Ref<Project>
const target = 'target' as Ref<Project>
const component = { _id: 'component', space: source, label: 'Frontend' } as unknown as Component
const matching = { _id: 'matching', space: target, label: 'Frontend' } as unknown as Component
const issue = { _id: 'parent', space: source, component: component._id } as unknown as Issue

it('does not request replacements until a destination is selected', () => {
  expect(getMissingComponents([issue], [component], undefined)).toEqual([])
})

it('does not create sections for componentless issues or their children', () => {
  const issues = [
    { _id: 'parent', space: source, component: null },
    { _id: 'child', space: source },
    { _id: 'grandchild', space: source, component: null }
  ] as Issue[]
  expect(getMissingComponents(issues, [component], target)).toEqual([])
})

it('deduplicates a missing component shared by a parent and child', () => {
  expect(getMissingComponents([issue, { ...issue, _id: 'child' as Ref<Issue> }], [component], target)).toEqual([
    component
  ])
})

it('uses the target project component with the same label', () => {
  expect(getMissingComponents([issue], [component, matching], target)).toEqual([])
})

it('does not use a matching label from a different project', () => {
  expect(getMissingComponents([issue], [component, { ...matching, space: source }], target)).toEqual([component])
})

it('ignores a component that has already been removed', () => {
  expect(getMissingComponents([issue], [], target)).toEqual([])
})

it('does not request replacements for issues already in the destination', () => {
  expect(getMissingComponents([{ ...issue, space: target }], [component], target)).toEqual([])
})
