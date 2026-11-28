/** The indoor AO uniforms only need a write when the smoothed indoor share has moved. */
export function shouldWriteAo(prev: number, next: number): boolean {
  return !(Math.abs(next - prev) <= 1e-3)
}
