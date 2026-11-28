import { useState } from 'react'
import { useTranslate } from '../i18n'
import { getMaterialDef, swatchColor } from '../materials/library'
import type { MaterialRef } from '../model/types'
import { T } from '../i18n/T'
import { SwatchPicker } from './SwatchPicker'
import { swatchThumb } from './swatchThumb'
import { hexToHsl, isTintable, tintFor } from '../model/tint'

/** The pattern thumb when untinted; a tinted ref keeps its flat tint colour. */
function triggerStyle(value: MaterialRef): { background: string; backgroundSize?: string } {
  const thumb = value.tint ? null : swatchThumb(value.id)
  return thumb ? { background: `url(${thumb})`, backgroundSize: 'cover' } : { background: value.tint || swatchColor(value.id) }
}

export function MaterialPicker({ value, onChange }: { value: MaterialRef; onChange: (next: MaterialRef) => void }) {
  const tr = useTranslate()
  const [open, setOpen] = useState(false)
  const def = getMaterialDef(value.id)
  const tintable = isTintable(value.id)
  const hsl = hexToHsl(value.tint ?? def?.color ?? '#cccccc')
  const hue = Math.round(hsl.h)
  const lightness = Math.min(90, Math.max(10, Math.round(hsl.l * 100)))
  const setTint = (h: number, l: number) => onChange({ ...value, ...tintFor(value.id, h, l / 100) })
  const untinted = (ref: MaterialRef): MaterialRef => {
    const rest = { ...ref }
    delete rest.tint
    return rest
  }
  const resetTint = () => onChange(untinted(value))
  // A tint carried over to wood or stone would recolour a scan: drop it on such a pick.
  const pick = (next: MaterialRef) => onChange(next.tint && !isTintable(next.id) ? untinted(next) : next)
  const scale = value.scale && value.scale > 0 ? value.scale : 1
  return (
    <div className="mat-pick">
      <button type="button" className="swatch-btn" onClick={() => setOpen((v) => !v)}>
        <span className="swatch" style={triggerStyle(value)} />
        <span>{def ? tr(def.name) : value.id}</span>
      </button>
      {tintable && (
        <>
          <label className="field">
            <T k="Tint" />
            <input
              type="range"
              min={0}
              max={360}
              step={1}
              aria-label={tr('Hue')}
              value={hue}
              onChange={(event) => setTint(Number(event.target.value), lightness)}
            />
          </label>
          <label className="field">
            <T k="Brightness" />
            <input
              type="range"
              min={10}
              max={90}
              step={1}
              aria-label={tr('Tint brightness')}
              value={lightness}
              onChange={(event) => setTint(hue, Number(event.target.value))}
            />
          </label>
        </>
      )}
      {value.tint && (
        <button type="button" onClick={resetTint}>
          {tr('Reset colour')}
        </button>
      )}
      <label className="field">
        <T k="Scale" />
        <input
          type="range"
          min={0.25}
          max={4}
          step={0.05}
          aria-label={tr('Material scale')}
          value={scale}
          onChange={(event) => onChange({ ...value, scale: Number(event.target.value) })}
        />
      </label>
      {open && <SwatchPicker value={value} onChange={pick} onClose={() => setOpen(false)} />}
    </div>
  )
}
