import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import '../../src/catalog'
import { listEntries } from '../../src/catalog/registry'
import { catalogName, catalogNameKey } from '../../src/i18n/catalog'
import { en } from '../../src/i18n/en'
import { pt } from '../../src/i18n/pt'

const english = en as Record<string, string>
const portuguese = pt as Record<string, string>

/** Ids whose shown English name predates the entry's `name` and is kept as it is. */
const SHOWN_NAME: Record<string, string> = { 'plant-pot': 'Plant pot' }

function files(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) out.push(...files(path))
    else if (/\.(ts|tsx)$/.test(name) && !name.endsWith('.d.ts')) out.push(path)
  }
  return out
}

// Same three patterns as usedKeys() in tests/i18n/coverage.test.ts.
const STRING = String.raw`(['"])((?:\\.|(?!\1)[^\\\n])*)\1`
const PATTERNS = [
  new RegExp(String.raw`(?<![\w.])tr?\(\s*${STRING}`, 'g'),
  new RegExp(String.raw`(?<![\w.])(?:translate|fill)\(\s*[\w.()]+\s*,\s*${STRING}`, 'g'),
  new RegExp(String.raw`<T\s+k=\{?\s*${STRING}`, 'g'),
]

function usedKeys(): Set<string> {
  const found = new Set<string>()
  for (const file of files(join(process.cwd(), 'src'))) {
    const source = readFileSync(file, 'utf8')
    for (const pattern of PATTERNS) {
      pattern.lastIndex = 0
      let match: RegExpExecArray | null
      while ((match = pattern.exec(source))) found.add((match[2] ?? '').replace(/\\(.)/g, '$1'))
    }
  }
  return found
}

describe('catalog name keys', () => {
  const entries = listEntries()

  it('looks every entry up by catalog.<id> with a Portuguese value', () => {
    const wrong: string[] = []
    for (const entry of entries) {
      const key = `catalog.${entry.id}`
      const shown = SHOWN_NAME[entry.id] ?? entry.name
      if (catalogNameKey(entry.id, entry.name) !== key) wrong.push(`key ${entry.id}`)
      if (english[key] !== shown) wrong.push(`en ${entry.id}: ${english[key]}`)
      if (!portuguese[key] || portuguese[key] === entry.name) wrong.push(`pt ${entry.id}: ${portuguese[key]}`)
    }
    expect(wrong).toEqual([])
  })

  it('drops English-name keys nothing else uses', () => {
    const used = usedKeys()
    // Material-slot labels are looked up by their English text too (labelOf() in fields.tsx).
    for (const entry of entries) {
      for (const slot of Object.keys(entry.materialSlots)) {
        used.add(slot.replace(/-/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()))
      }
    }
    const stale = entries.map((entry) => entry.name).filter((name) => name in english && !used.has(name))
    expect([...new Set(stale)]).toEqual([])
  })

  it('shows the same sofa name in both languages', () => {
    expect(catalogName('en', 'sofa-3', 'Three-seat sofa')).toBe('Three-seat sofa')
    expect(catalogName('pt-PT', 'sofa-3', 'Three-seat sofa')).toBe('Sofá de três lugares')
  })
})
