import { describe, expect, it } from 'vitest'
import { migrate } from '../../src/io/migrate'
import { defaultModules, runHeight, wardrobeDefaults } from '../../src/model/builtins'
import { createLevel } from '../../src/model/defaults'
import { createSampleProject } from '../../src/sample'
import { ceilingHeight } from '../../src/model/levels'
import { PROJECT_VERSION, type Project } from '../../src/model/types'

const sum = (ms: { width: number }[]): number => ms.reduce((s, m) => s + m.width, 0)

describe('wardrobe runs', () => {
  it('a floor-to-ceiling wardrobe reaches the ceiling', () => {
    const level = { ...createLevel('G', 0), height: 2.7 }
    expect(runHeight({ kind: 'wardrobe', wardrobe: { ...wardrobeDefaults(), fullHeight: true } }, level)).toBeCloseTo(ceilingHeight(level), 9)
    expect(runHeight({ kind: 'wardrobe', wardrobe: wardrobeDefaults() }, level)).toBe(2.2)
  })

  it('default modules follow the doors', () => {
    const sliding = defaultModules('wardrobe', 3.6, 'sliding').modules
    expect(sliding.map((m) => m.type)).toEqual(['sliding', 'sliding'])
    for (const m of sliding) expect(m.width).toBeCloseTo(1.8, 9)
    const hinged = defaultModules('wardrobe', 3.6, 'hinged').modules
    expect(hinged.map((m) => m.type)).toEqual(['hinged-2', 'hinged-2', 'hinged-2', 'drawers'])
    expect(sum(hinged)).toBeCloseTo(3.6, 9)
  })

  it('migrate gives a bare version-2 wardrobe run the defaults', () => {
    const file = JSON.parse(JSON.stringify(createSampleProject())) as Record<string, unknown>
    file.version = 2
    const level = (file.levels as Record<string, unknown>[])[0]!
    level.runs = [{ id: 'r', kind: 'wardrobe', wallId: 'w', start: 0, end: 2, side: 'left', modules: [], front: { id: 'oak-veneer' }, plinth: 0.08, handle: 'bar' }]
    const out = migrate(file) as Project
    expect(out.version).toBe(PROJECT_VERSION)
    expect(out.levels[0]?.runs?.[0]?.wardrobe).toEqual({ fullHeight: false, doors: 'hinged', interior: 'mixed', open: false })
  })
})
