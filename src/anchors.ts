import type * as THREE from 'three'

// DOM boxes that 3D objects are glued to. Layout (and responsiveness) stays in CSS;
// the fixed WebGL stage reads these rects every frame and places objects to match.
const els = new Map<string, HTMLElement>()

export const anchor = (id: string) => (el: HTMLElement | null) => {
  if (el) els.set(id, el)
  else els.delete(id)
}

export interface Placed { x: number; y: number; h: number; w: number; cy: number; ok: boolean }

// World-space placement of an anchor on the z = 0 plane for a camera looking down -z.
export function place(id: string, camera: THREE.PerspectiveCamera, vw: number, vh: number): Placed {
  const el = els.get(id)
  if (!el) return { x: 0, y: 0, h: 0, w: 0, cy: 0, ok: false }
  const r = el.getBoundingClientRect()
  const unit = (2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360)) / vh
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2
  return {
    x: (cx - vw / 2) * unit,
    y: -(cy - vh / 2) * unit,
    h: r.height * unit,
    w: r.width * unit,
    cy: cy / vh,
    ok: r.bottom > -vh * .5 && r.top < vh * 1.5
  }
}
