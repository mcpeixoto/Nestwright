/**
 * @vitest-environment jsdom
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
import { MATERIALS } from '../../src/materials/library'
import { SwatchPicker } from '../../src/ui/SwatchPicker'
import { recentMaterials, rememberRecent, resetRecentCache, RECENT_KEY } from '../../src/ui/recentMaterials'

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  localStorage.clear()
  resetRecentCache()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.restoreAllMocks()
})

const swatches = () => [...host.querySelectorAll<HTMLButtonElement>('button.swatch')]
const groups = () => [...host.querySelectorAll<HTMLElement>('.swatch-group')].map((g) => g.dataset.group)

function type(input: HTMLInputElement, text: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  setter.call(input, text)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('SwatchPicker', () => {
  it('shows a swatch per material, filters, picks and remembers', () => {
    const spy = vi.fn()
    act(() => root.render(<SwatchPicker value={{ id: 'oak-planks', scale: 2 }} onChange={spy} />))
    expect(swatches()).toHaveLength(MATERIALS.length)
    expect(host.querySelector('button[data-material="oak-planks"]')!.classList.contains('on')).toBe(true)

    act(() => type(host.querySelector<HTMLInputElement>('input[aria-label="Search materials"]')!, 'vel'))
    const shown = swatches().map((b) => b.dataset.material!)
    expect(shown).toEqual(expect.arrayContaining(['fabric-velvet-green', 'velvet-rust']))
    const expected = MATERIALS.filter((m) => m.name.toLowerCase().includes('vel') || m.id.includes('vel')).map((m) => m.id)
    expect(shown.sort()).toEqual(expected.sort())
    for (const g of host.querySelectorAll('.swatch-group')) expect(g.querySelectorAll('button.swatch').length).toBeGreaterThan(0)

    act(() => host.querySelector<HTMLButtonElement>('button[data-material="velvet-rust"]')!.click())
    expect(spy).toHaveBeenCalledWith({ id: 'velvet-rust', scale: 2 })
    expect(JSON.parse(localStorage.getItem(RECENT_KEY)!)).toEqual(['velvet-rust'])

    act(() => root.render(<SwatchPicker key="again" value={{ id: 'velvet-rust' }} onChange={spy} />))
    expect(groups()[0]).toBe('recent')
    expect(host.querySelector('[data-group="recent"] button[data-material="velvet-rust"]')).not.toBeNull()
  })

  it('caps recent at 12 and de-duplicates', () => {
    for (let i = 0; i < 13; i++) rememberRecent(MATERIALS[i]!.id)
    rememberRecent(MATERIALS[3]!.id)
    rememberRecent(MATERIALS[3]!.id)
    const list = recentMaterials()
    expect(list).toHaveLength(12)
    expect(list[0]).toBe(MATERIALS[3]!.id)
    expect(list.filter((id) => id === MATERIALS[3]!.id)).toHaveLength(1)
  })
})
