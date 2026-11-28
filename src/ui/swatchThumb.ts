import { getPatternTextures } from '../materials/textures'

const SIZE = 48
const thumbs = new Map<string, string | null>()

/** 48 px data URL of the material's procedural pattern, or null (no DOM, no canvas, pattern `none`). */
export function swatchThumb(id: string): string | null {
  if (typeof document === 'undefined') return null
  if (thumbs.has(id)) return thumbs.get(id) ?? null
  let url: string | null = null
  try {
    const image = getPatternTextures(id)?.color.image as CanvasImageSource | undefined
    if (image) {
      const canvas = document.createElement('canvas')
      canvas.width = SIZE
      canvas.height = SIZE
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.drawImage(image, 0, 0, SIZE, SIZE)
        url = canvas.toDataURL('image/png')
      }
    }
  } catch {
    url = null
  }
  thumbs.set(id, url)
  return url
}
