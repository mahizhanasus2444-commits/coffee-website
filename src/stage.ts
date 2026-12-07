// Shared, mutable scroll state read inside render loops (no React re-renders).
export const stage = {
  reveal: 0, // 0 = cinematic laptop intro, 1 = the coffee site hero is fully shown
  lux: 0 // progress through the pinned Luxury Collection section
}

export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// Progress of a tall pinned section: 0 when its top hits the viewport top, 1 when its bottom does.
export function pinProgress(el: HTMLElement | null) {
  if (!el) return 0
  const r = el.getBoundingClientRect()
  return Math.min(1, Math.max(0, -r.top / (r.height - window.innerHeight)))
}
