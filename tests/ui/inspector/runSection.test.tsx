/**
 * @vitest-environment jsdom
 */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it } from 'vitest'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
import { defaultModules } from '../../../src/model/builtins'
import { createLevel, createProject, createWall } from '../../../src/model/defaults'
import { useStore } from '../../../src/store'
import { matchingInspectorSections } from '../../../src/ui/inspector/registry'
import '../../../src/ui/inspector/sections/run'

it('lists one select per module and adds a module that still fits the run', () => {
  const project = createProject('Run', 'house')
  const level = createLevel('G', 0)
  const wall = createWall({ x: 0, y: 0 }, { x: 6, y: 0 })
  level.walls.push(wall)
  level.runs = [
    { id: 'run-1', kind: 'kitchen', wallId: wall.id, start: 1, end: 4, side: 'left', modules: defaultModules('kitchen', 3).modules, front: { id: 'oak-planks' }, worktop: { id: 'stone-slate' }, plinth: 0.1, handle: 'bar' },
  ]
  project.levels = [level]
  useStore.setState({ project, activeLevelId: level.id, selection: ['run-1'] })

  const state = () => ({ project: useStore.getState().project, activeLevelId: level.id, tool: 'select', openingSubtype: 'door' as const })
  const section = matchingInspectorSections(['run-1'], state()).find((entry) => entry.id === 'run')
  expect(section).toBeDefined()
  const host = document.createElement('div')
  const root = createRoot(host)
  const Component = section!.Component
  act(() => root.render(<Component selection={['run-1']} state={state()} />))
  const runNow = () => useStore.getState().project.levels[0]!.runs![0]!
  const before = runNow().modules.length
  // Module selects carry an aria-label; the handle select is the only other one.
  expect(host.querySelectorAll('select[aria-label]').length).toBe(before)
  const add = [...host.querySelectorAll('button')].find((b) => b.textContent === 'Add module')!
  act(() => add.click())
  const after = runNow()
  const fit = after.modules.reduce((sum, m) => sum + m.width, 0)
  expect(after.modules.length).toBe(before + 1)
  expect(fit).toBeLessThanOrEqual(3 + 1e-6)
  expect(fit).toBeGreaterThan(3 - 0.15)
  act(() => root.unmount())
})
