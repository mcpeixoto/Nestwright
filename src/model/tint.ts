/** Hue/lightness tints for paint and fabric, clamped to what the renderer shows faithfully. Pure. */
import { getMaterialDef } from '../materials/library'
import type { MaterialRef } from './types'

export interface Hsl {
  /** 0–360 */
  h: number
  /** 0–1 */
  s: number
  /** 0–1 */
  l: number
}

/** Same bounds as `albedoTint` in src/materials/pbrTextures.ts (luminance gain, per-channel share). */
export const TINT_GAIN = [1 / 3, 3] as const
export const TINT_HUE_SHARE = [0.7, 1.4] as const
export const TINTABLE_CATEGORIES = new Set(['Paint', 'Fabric'])

const W = [0.2126, 0.7152, 0.0722] as const
const FALLBACK = '#cccccc'

type Rgb = [number, number, number]

function rgbOf(hex: string): Rgb {
  const body = hex.replace('#', '')
  const full = body.length === 3 ? body.split('').map((c) => c + c).join('') : body.slice(0, 6)
  const out: number[] = []
  for (let i = 0; i < 3; i++) {
    const v = Number.parseInt(full.slice(i * 2, i * 2 + 2), 16)
    out.push(Number.isFinite(v) ? v / 255 : 0.8)
  }
  return out as Rgb
}

function hexOf(rgb: Rgb): string {
  return `#${rgb.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('')}`
}

const decode = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const encode = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)
const lum = (c: Rgb) => W[0] * c[0] + W[1] * c[1] + W[2] * c[2]
const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, v))

export function hexToHsl(hex: string): Hsl {
  const [r, g, b] = rgbOf(hex)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  if (d === 0) return { h: 0, s: 0, l }
  const s = d / (1 - Math.abs(2 * l - 1))
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  h *= 60
  if (h < 0) h += 360
  return { h, s, l }
}

export function hslToHex({ h, s, l }: Hsl): string {
  const hue = ((h % 360) + 360) % 360
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1))
  const m = l - c / 2
  const tone: Rgb =
    hue < 60 ? [c, x, 0] : hue < 120 ? [x, c, 0] : hue < 180 ? [0, c, x] : hue < 240 ? [0, x, c] : hue < 300 ? [x, 0, c] : [c, 0, x]
  return hexOf([tone[0] + m, tone[1] + m, tone[2] + m])
}

/**
 * Clamp a tint so `base × tint` keeps its luminance within ×⅓…×3 of the base and each channel's
 * share of that luminance within 0.7…1.4 of the base's share. Returns the clamped tint hex.
 */
export function clampTint(baseHex: string, tintHex: string): string {
  const base = rgbOf(baseHex).map(decode) as Rgb
  const tint = rgbOf(tintHex).map(decode) as Rgb
  const baseLum = lum(base)
  if (baseLum <= 0) return tintHex.toLowerCase()
  const target = base.map((v, i) => v * tint[i]) as Rgb
  const targetLum = lum(target)
  const wantLum = baseLum * clamp(targetLum / baseLum, TINT_GAIN)
  const baseShare = base.map((v) => v / baseLum) as Rgb
  // Ratio of each channel's share to the base's; with no light at all, keep the base hue.
  let ratio = (targetLum > 0 ? target.map((v, i) => (baseShare[i] > 0 ? v / targetLum / baseShare[i] : 1)) : [1, 1, 1]) as Rgb
  // Clamp then renormalise so the shares still describe a colour of luminance `wantLum`.
  for (let k = 0; k < 24; k++) {
    ratio = ratio.map((r) => clamp(r, TINT_HUE_SHARE)) as Rgb
    const sum = W[0] * baseShare[0] * ratio[0] + W[1] * baseShare[1] * ratio[1] + W[2] * baseShare[2] * ratio[2]
    ratio = ratio.map((r) => r / sum) as Rgb
  }
  ratio = ratio.map((r) => clamp(r, TINT_HUE_SHARE)) as Rgb
  const out = base.map((v, i) => (v > 0 ? (ratio[i] * baseShare[i] * wantLum) / v : 1)) as Rgb
  return hexOf(out.map((v) => encode(Math.min(1, Math.max(0, v)))) as Rgb)
}

export function isTintable(materialId: string): boolean {
  const def = getMaterialDef(materialId)
  return !!def && TINTABLE_CATEGORIES.has(def.category)
}

/** The library colour of `materialId` as a hex, or a neutral fallback. */
export function baseColour(materialId: string): string {
  return getMaterialDef(materialId)?.color ?? FALLBACK
}

export function tintFor(materialId: string, hue: number, lightness: number): MaterialRef {
  const base = baseColour(materialId)
  const s = Math.max(0.25, hexToHsl(base).s)
  return { id: materialId, tint: clampTint(base, hslToHex({ h: hue, s, l: lightness })) }
}
