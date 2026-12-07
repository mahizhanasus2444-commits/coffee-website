import * as THREE from 'three'

let bean: THREE.BufferGeometry | null = null

// Roasted coffee bean: a flattened ellipsoid with an S-shaped crease on its flat face. Unit length 2.
export function beanGeometry() {
  if (bean) return bean
  const g = new THREE.SphereGeometry(1, 40, 28)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i) * .72, z = p.getZ(i) * .55
    if (z < 0) z *= .55
    const crease = Math.sin(x * 2.4) * .1
    const d = Math.exp(-((y - crease) ** 2) / .005) * Math.max(0, 1 - x * x * .9)
    if (z < 0) z += d * .2
    else z -= d * .02
    p.setXYZ(i, x, y, z)
  }
  g.computeVertexNormals()
  bean = g
  return g
}

let leaf: THREE.BufferGeometry | null = null

// A pointed leaf, slightly cupped, base at the origin and tip at +y (unit length).
export function leafGeometry() {
  if (leaf) return leaf
  const s = new THREE.Shape()
  s.moveTo(0, 0); s.bezierCurveTo(.28, .12, .36, .55, 0, 1); s.bezierCurveTo(-.36, .55, -.28, .12, 0, 0)
  const g = new THREE.ShapeGeometry(s, 12)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, x * x * .9 + Math.sin(y * Math.PI) * .04) }
  g.computeVertexNormals()
  leaf = g
  return g
}

// A flat band swept along a curve (gold ribbons, milk sheets). `width` may vary along the length.
export function ribbonGeometry(points: THREE.Vector3[], width: number | ((t: number) => number), twist = 0, segments = 160) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', .5)
  const frames = curve.computeFrenetFrames(segments, false)
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  const tmp = new THREE.Vector3(), side = new THREE.Vector3()
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const c = curve.getPointAt(t)
    const w = typeof width === 'function' ? width(t) : width
    const a = twist * t * Math.PI * 2
    side.copy(frames.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i], Math.sin(a))
    tmp.copy(c).addScaledVector(side, w / 2); pos.push(tmp.x, tmp.y, tmp.z)
    tmp.copy(c).addScaledVector(side, -w / 2); pos.push(tmp.x, tmp.y, tmp.z)
    uv.push(t, 0, t, 1)
    if (i < segments) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// Vertical colour gradient baked into vertex colours (used for the layered latte).
export function paintByHeight(g: THREE.BufferGeometry, stops: [number, string][]) {
  g.computeBoundingBox()
  const { min, max } = g.boundingBox!
  const p = g.attributes.position, col = new Float32Array(p.count * 3)
  const cs = stops.map(([k, c]) => [k, new THREE.Color(c)] as const)
  const out = new THREE.Color()
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) - min.y) / (max.y - min.y || 1)
    let j = 0
    while (j < cs.length - 2 && t > cs[j + 1][0]) j++
    const [k0, c0] = cs[j], [k1, c1] = cs[j + 1]
    out.copy(c0).lerp(c1, THREE.MathUtils.clamp((t - k0) / (k1 - k0), 0, 1))
    col.set([out.r, out.g, out.b], i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return g
}
