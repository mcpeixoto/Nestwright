import { describe, expect, it, vi } from 'vitest'

const dirty = vi.hoisted(() => ({ value: false }))
vi.mock('../../src/io/dirty', () => ({
  isDirty: () => dirty.value,
  markSaved: () => undefined,
  subscribeDirty: () => () => undefined,
  getSaveState: () => ({ dirty: dirty.value, savedAt: null }),
}))

import { needsNewProjectConfirm } from '../../src/ui/actions'

describe('needsNewProjectConfirm', () => {
  it('asks only when the project changed since the last save', () => {
    dirty.value = false
    expect(needsNewProjectConfirm()).toBe(false)
    dirty.value = true
    expect(needsNewProjectConfirm()).toBe(true)
  })
})
