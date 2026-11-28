/**
 * @vitest-environment jsdom
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
import { MaterialPicker } from '../../src/ui/MaterialPicker'
import type { MaterialRef } from '../../src/model/types'

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

function render(value: MaterialRef) {
  const spy = vi.fn()
  act(() => root.render(<MaterialPicker value={value} onChange={spy} />))
  return spy
}

const hue = () => host.querySelector<HTMLInputElement>('input[type=range][aria-label="Hue"]')

describe('MaterialPicker tint', () => {
  it('offers no tint on wood', () => {
    render({ id: 'oak-planks' })
    expect(hue()).toBeNull()
  })

  it('recolours paint with the hue slider', () => {
    const spy = render({ id: 'paint-sage' })
    expect(host.querySelector('input[type=range][aria-label="Tint brightness"]')).not.toBeNull()
    const el = hue()!
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    act(() => {
      setter.call(el, '200')
      el.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(spy).toHaveBeenCalledWith({ id: 'paint-sage', tint: expect.stringMatching(/^#[0-9a-f]{6}$/) })
  })

  it('resets the colour', () => {
    const spy = render({ id: 'paint-sage', tint: '#aabbcc' })
    const button = [...host.querySelectorAll('button')].find((b) => b.textContent === 'Reset colour')!
    act(() => button.click())
    expect(spy).toHaveBeenCalledWith({ id: 'paint-sage' })
  })
})
