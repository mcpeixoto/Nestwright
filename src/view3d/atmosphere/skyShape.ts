/**
 * The sky dome's shape terms, in plain numbers. `gradeSky.ts` mirrors these in TSL; the tests
 * pin them here. Analytic only: the sky shader takes no textures (16-sampler limit on Apple GPUs).
 */
export type RGB = [number, number, number]

/** Horizon haze: full `amount` at y = 0, gone by |y| = `band`. */
export const HAZE = { band: 0.12, amount: 0.55 } as const
/** Sun glow: a tight core (high power) and a wide skirt (low power). */
export const GLOW = { core: 64, skirt: 6, coreGain: 0.9, skirtGain: 0.12 } as const
/** Pale haze by day and its warm sunset counterpart, sRGB bytes like the horizon. */
export const HAZE_DAY_SRGB: readonly [number, number, number] = [235, 235, 232]
export const HAZE_SUNSET_SRGB: readonly [number, number, number] = [250, 170, 110]

export function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0 || 1)))
  return t * t * (3 - 2 * t)
}

function mix3(a: readonly number[], b: readonly number[], t: number): RGB {
  return [a[0]! + (b[0]! - a[0]!) * t, a[1]! + (b[1]! - a[1]!) * t, a[2]! + (b[2]! - a[2]!) * t]
}

export function hazeWeight(y: number, amount: number = HAZE.amount): number {
  return smoothstep(HAZE.band, 0, Math.abs(y)) * amount
}

/** Glow multiplier for the angle to the sun; the skirt triples toward the horizon. */
export function sunGlow(cosTheta: number, altitude: number): number {
  const c = Math.max(cosTheta, 0)
  const lowSun = 1 + 2 * smoothstep(0.35, 0, altitude)
  return c ** GLOW.core * GLOW.coreGain + c ** GLOW.skirt * GLOW.skirtGain * lowSun
}

/**
 * Haze colour in the horizon's space (display bytes). `zenith` is part of the signature for a
 * later refit; the band only depends on the horizon today.
 */
export function hazeColor(horizon: readonly number[], _zenith: readonly number[], sunset: number): RGB {
  return mix3(mix3(horizon, HAZE_DAY_SRGB, 0.12), mix3(horizon, HAZE_SUNSET_SRGB, 0.3), sunset)
}
