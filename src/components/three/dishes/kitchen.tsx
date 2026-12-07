import { createContext, useContext, useMemo, useRef, type MutableRefObject, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { FresnelGlassMaterial, Steam } from '../Coffee'
import { canvasTex, clamp01, rng, v2 } from './common'
import { MAKE_SECONDS } from '../../../menu'

// ---------- the making timeline ----------
// Every food dish plays a short "being made" sequence. `t` runs 0 -> 1 over the sequence
// (three equal steps, matching the item's "How we make it"), or sits at 1 when skipped.
export const MakeCtx = createContext<MutableRefObject<number>>({ current: 1 })
export const useMake = () => useContext(MakeCtx)

export function MakeProvider({ playId, skip, children }: { playId: number; skip: boolean; children: ReactNode }) {
  const t = useRef(skip ? 1 : 0)
  const start = useRef<number | null>(null)
  const key = useRef(playId)
  // restart during render so the new dish never sees the old (finished) time, even for a frame
  if (key.current !== playId) { key.current = playId; start.current = null; t.current = skip ? 1 : 0 }
  useFrame(({ clock }) => {
    if (start.current === null) start.current = clock.elapsedTime
    t.current = skip ? 1 : clamp01((clock.elapsedTime - start.current) / MAKE_SECONDS)
    // dev: window.__makeT = 0..1 freezes the timeline for inspection
    const pin = import.meta.env.DEV ? (window as { __makeT?: number }).__makeT : undefined
    if (pin !== undefined) t.current = pin
  })
  return <MakeCtx.Provider value={t}>{children}</MakeCtx.Provider>
}

/** progress of `t` through [a, b], eased */
export const seg = (t: number, a: number, b: number) => { const k = clamp01((t - a) / (b - a)); return k * k * (3 - 2 * k) }
export const lin = (t: number, a: number, b: number) => clamp01((t - a) / (b - a))

// Where the kitchen equipment stands relative to the serving spot (origin).
export const STATION = new THREE.Vector3(-1.45, 0, -.1)
// The stove / oven: a bit further back so it clears the serving plate.
export const STOVE = new THREE.Vector3(-1.85, 0, -.4)
/** top of the oil in a Kadai sitting on the stove (level .6) */
export const PAN_Y = .31

const _u = new THREE.Vector3()
/** quadratic bezier from a via c to b */
export function bez(out: THREE.Vector3, a: THREE.Vector3, c: THREE.Vector3, b: THREE.Vector3, k: number) {
  const u = 1 - k
  return out.copy(a).multiplyScalar(u * u).add(_u.copy(c).multiplyScalar(2 * u * k)).add(_u.copy(b).multiplyScalar(k * k))
}

const easeBack = (k: number) => { const c = 1.6; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2) }

// Drops a piece into place at make-time `at` (a garnish, a topping, the plate itself).
export function Land({ at, height = .8, dur = .05, children }: { at: number; height?: number; dur?: number; children: ReactNode }) {
  const t = useMake()
  const g = useRef<THREE.Group>(null)
  useFrame(() => {
    if (!g.current) return
    const k = clamp01((t.current - at) / dur), e = k <= 0 ? 0 : easeBack(k)
    g.current.visible = k > 0
    g.current.position.y = (1 - e) * height
    g.current.scale.setScalar(.6 + .4 * Math.min(1, e))
  })
  return <group ref={g} visible={false}>{children}</group>
}

// Shows its children only while make-time is inside [from, to).
export function During({ from = 0, to = 2, children }: { from?: number; to?: number; children: ReactNode }) {
  const t = useMake()
  const g = useRef<THREE.Group>(null)
  useFrame(() => { if (g.current) g.current.visible = t.current >= from && t.current < to })
  return <group ref={g}>{children}</group>
}

/** lerps the materials' colour from raw to cooked as make-time passes through [a, b] */
export function useCook(mats: (THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial)[], raw: string, done: string, a: number, b: number) {
  const t = useMake()
  const c = useMemo(() => [new THREE.Color(raw), new THREE.Color(done)], [raw, done])
  useFrame(() => { const k = seg(t.current, a, b); mats.forEach((m) => m.color.lerpColors(c[0], c[1], k)) })
}

// Dough on a board, rolled flat by a pin; gone by `until`. Sits at the serving spot.
export function DoughPrep({ color = '#f1dcb4', until = .42, sheetUntil = .26, w = 1.5, d = 1.05 }: { color?: string; until?: number; sheetUntil?: number; w?: number; d?: number }) {
  const t = useMake()
  const all = useRef<THREE.Group>(null), ball = useRef<THREE.Mesh>(null), pin = useRef<THREE.Group>(null)
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color, roughness: .8 }), [color])
  useFrame(() => {
    const k = t.current, flat = seg(k, .06, .22)
    if (all.current) all.current.visible = k < until
    if (ball.current) { ball.current.visible = k < sheetUntil; ball.current.scale.set(1 + flat * 1.3, 1 - flat * .82, 1 + flat * .9) }
    if (pin.current) {
      pin.current.visible = k > .04 && k < sheetUntil
      pin.current.position.set(Math.sin(seg(k, .04, .24) * Math.PI * 3) * .4, .08 + .3 * (1 - flat * .82) + .07, 0)
    }
  })
  return (
    <group ref={all}>
      <Board w={w} d={d} />
      <mesh ref={ball} position-y={.08} material={mat}><sphereGeometry args={[.3, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      <group ref={pin}><group rotation-y={Math.PI / 2}><RollingPin /></group></group>
    </group>
  )
}

// Gas burner with a kadai on it, standing at STOVE. Children sit inside the kadai.
export function Stove({ flame, pot, wide, children }: { flame: MutableRefObject<number>; pot: MutableRefObject<PotState>; wide?: number; children?: ReactNode }) {
  return (
    <group position={STOVE}>
      <Burner flame={flame} />
      <group position-y={.15}><Kadai s={pot} wide={wide}>{children}</Kadai></group>
    </group>
  )
}

/** a frying pot: oil heats from `on`, bubbles hardest while food is in */
export function usePot(color = '#d9a441') {
  return useRef<PotState>({ color: new THREE.Color(color), level: .6, boil: 0, show: 1 })
}

const STEEL = new THREE.MeshStandardMaterial({ color: '#d9dde2', metalness: .9, roughness: .28, side: THREE.DoubleSide })
const IRON = new THREE.MeshStandardMaterial({ color: '#1c1c1e', metalness: .5, roughness: .5 })
const IRON_DS = new THREE.MeshStandardMaterial({ color: '#232326', metalness: .55, roughness: .45, side: THREE.DoubleSide })
const WOOD =new THREE.MeshStandardMaterial({ color: '#9a6a3c', roughness: .6 })

// ---------- gas burner ----------
export function Burner({ flame }: { flame: MutableRefObject<number> }) {
  const g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    g.current?.children.forEach((f, i) => { f.visible = flame.current > .02; f.scale.set(1, (.7 + Math.sin(clock.elapsedTime * 18 + i * 1.7) * .25) * flame.current, 1) })
  })
  return (
    <group>
      <RoundedBox args={[1.1, .12, .9]} radius={.03} position-y={.06} material={IRON} />
      <mesh position-y={.13} rotation-x={Math.PI / 2} material={IRON}><torusGeometry args={[.17, .025, 8, 32]} /></mesh>
      <group ref={g} position-y={.15}>
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2
          return <mesh key={i} position={[Math.cos(a) * .17, .03, Math.sin(a) * .17]}><coneGeometry args={[.022, .08, 6]} /><meshStandardMaterial color="#2a5bff" emissive="#3d7bff" emissiveIntensity={2.5} toneMapped={false} /></mesh>
        })}
      </group>
    </group>
  )
}

// ---------- kadai / pan with a liquid (oil, water, milk, syrup) that can bubble ----------
export interface PotState { color: THREE.Color; level: number; boil: number; show: number }
export function Kadai({ s, wide = .62, children }: { s: MutableRefObject<PotState>; wide?: number; children?: ReactNode }) {
  const surf = useRef<THREE.Mesh>(null)
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#c9a24a', roughness: .1, clearcoat: 1, transparent: true, opacity: .92 }), [])
  const bubbles = useRef<THREE.InstancedMesh>(null)
  const seeds = useMemo(() => { const r = rng(5); return Array.from({ length: 36 }, () => { const a = r() * 6.28, d = Math.sqrt(r()) * wide * .8; return [Math.cos(a) * d, Math.sin(a) * d, r()] }) }, [wide])
  const geo = useMemo(() => new THREE.LatheGeometry([v2(0, 0), v2(wide * .5, .01), v2(wide * .82, .08), v2(wide, .24), v2(wide * 1.04, .27)], 56), [wide])
  const m = useMemo(() => new THREE.Matrix4(), []), q = useMemo(() => new THREE.Quaternion(), []), p = useMemo(() => new THREE.Vector3(), []), sc = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ clock }) => {
    const st = s.current
    mat.color.copy(st.color)
    if (surf.current) { surf.current.visible = st.show > .01; surf.current.position.y = .04 + st.level * .2; surf.current.scale.setScalar(wide * (.55 + st.level * .42)) }
    seeds.forEach(([x, z, o], i) => {
      const k = (o + clock.elapsedTime * (1 + st.boil * 1.5)) % 1
      const r = st.boil * .03 * Math.sin(k * Math.PI) * st.show
      bubbles.current?.setMatrixAt(i, m.compose(p.set(x * (.6 + st.level * .4), .045 + st.level * .2, z * (.6 + st.level * .4)), q, sc.setScalar(Math.max(r, .0001))))
    })
    if (bubbles.current) bubbles.current.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      <mesh geometry={geo} material={IRON_DS} />
      {[-1, 1].map((d) => <mesh key={d} position={[d * (wide + .1), .24, 0]} rotation-z={Math.PI / 2} material={IRON}><torusGeometry args={[.06, .015, 8, 16, Math.PI]} /></mesh>)}
      <mesh ref={surf} rotation-x={-Math.PI / 2} material={mat}><circleGeometry args={[1, 40]} /></mesh>
      <instancedMesh ref={bubbles} args={[undefined, undefined, seeds.length]}>
        <sphereGeometry args={[1, 8, 6]} /><meshPhysicalMaterial color="#fff6e0" roughness={.1} transparent opacity={.7} />
      </instancedMesh>
      {children}
    </group>
  )
}

// ---------- oven with a hinged door and glowing elements ----------
export interface OvenState { open: number; heat: number }
export function Oven({ s }: { s: MutableRefObject<OvenState> }) {
  const door = useRef<THREE.Group>(null)
  const glow = useRef<THREE.MeshStandardMaterial>(null)
  const coil = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(({ clock }) => {
    if (door.current) door.current.rotation.x = s.current.open * 1.45
    const h = s.current.heat * (.85 + Math.sin(clock.elapsedTime * 6) * .15)
    if (glow.current) glow.current.emissiveIntensity = h * 1.6
    if (coil.current) coil.current.emissiveIntensity = h * 2.5
  })
  return (
    <group>
      <RoundedBox args={[1.5, 1.05, 1.1]} radius={.05} position={[0, .525, -.05]} material={IRON} />
      {/* interior */}
      <mesh position={[0, .52, .2]}><boxGeometry args={[1.2, .72, .6]} /><meshStandardMaterial ref={glow} color="#2a1608" emissive="#ff7a2a" emissiveIntensity={0} side={THREE.BackSide} /></mesh>
      {[.2, .84].map((y) => <mesh key={y} position={[0, y, .2]} rotation-z={Math.PI / 2}><cylinderGeometry args={[.015, .015, 1.1, 8]} /><meshStandardMaterial ref={y === .2 ? coil : undefined} color="#3a1a0a" emissive="#ff4a1a" emissiveIntensity={0} /></mesh>)}
      <mesh position={[0, .3, .2]} material={STEEL}><boxGeometry args={[1.15, .02, .55]} /></mesh>
      {/* door hinged at the bottom front edge */}
      <group ref={door} position={[0, .15, .51]}>
        <mesh position={[0, .37, 0]} material={IRON}><boxGeometry args={[1.3, .76, .05]} /></mesh>
        <mesh position={[0, .4, .03]}><planeGeometry args={[.9, .45]} /><FresnelGlassMaterial edge={.6} base={.18} tint="#3a2a1c" /></mesh>
        <mesh position={[0, .7, .07]} rotation-z={Math.PI / 2} material={STEEL}><cylinderGeometry args={[.025, .025, .9, 12]} /></mesh>
      </group>
      {[-.45, -.2, .05].map((x) => <mesh key={x} position={[x + .3, .97, .5]} rotation-x={Math.PI / 2} material={STEEL}><cylinderGeometry args={[.05, .05, .04, 16]} /></mesh>)}
    </group>
  )
}

// ---------- blender: jar with spinning blade and a liquid that fills ----------
// `jar` offsets the jar from its seat on the base and `tilt` tips it (for pouring); `lip` marks the spout.
export interface BlendState { fill: number; color: THREE.Color; spin: number; jar: THREE.Vector3; tilt: number }
export function Blender({ s, lip }: { s: MutableRefObject<BlendState>; lip?: MutableRefObject<THREE.Object3D | null> }) {
  const liquid = useRef<THREE.Mesh>(null)
  const blade = useRef<THREE.Group>(null)
  const jarG = useRef<THREE.Group>(null)
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#f6921e', roughness: .25, clearcoat: .6, transparent: true, opacity: .9 }), [])
  const jar = useMemo(() => new THREE.LatheGeometry([v2(.22, 0), v2(.26, .05), v2(.34, .9), v2(.36, .95)], 40), [])
  const liq = useMemo(() => { const g = new THREE.CylinderGeometry(.33, .25, 1, 32); g.translate(0, .5, 0); return g }, [])
  useFrame((_, dt) => {
    const st = s.current
    mat.color.copy(st.color)
    if (liquid.current) { liquid.current.visible = st.fill > .01; liquid.current.scale.y = Math.max(.001, st.fill * .82); liquid.current.rotation.y += dt * st.spin * 12 }
    if (blade.current) blade.current.rotation.y += dt * st.spin * 40
    if (jarG.current) { jarG.current.position.set(st.jar.x, .38 + st.jar.y, st.jar.z); jarG.current.rotation.z = -st.tilt }
  })
  return (
    <group>
      <RoundedBox args={[.62, .38, .62]} radius={.06} position-y={.19} material={IRON} />
      <mesh position={[0, .2, .32]}><circleGeometry args={[.06, 20]} /><meshStandardMaterial color="#d9dde2" metalness={.8} roughness={.3} /></mesh>
      <group ref={jarG} position-y={.38}>
        <mesh geometry={jar}><FresnelGlassMaterial edge={.8} base={.06} /></mesh>
        <object3D ref={lip} position={[.37, .93, 0]} />
        <mesh ref={liquid} geometry={liq} material={mat} position-y={.06} />
        <group ref={blade} position-y={.1}>{[0, 1].map((i) => <mesh key={i} rotation-y={i * Math.PI / 2} material={STEEL}><boxGeometry args={[.36, .01, .05]} /></mesh>)}</group>
        <mesh position-y={.97} material={IRON}><cylinderGeometry args={[.37, .37, .05, 32]} /></mesh>
      </group>
    </group>
  )
}

// ---------- small tools ----------
export function Board({ w = 1.9, d = 1.3 }: { w?: number; d?: number }) {
  const grain = useMemo(() => canvasTex(256, 128, (g) => {
    g.fillStyle = '#b07a45'; g.fillRect(0, 0, 256, 128)
    const r = rng(2)
    for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(90,55,25,${.15 + r() * .2})`; g.lineWidth = 1 + r(); g.beginPath(); const y = r() * 128; g.moveTo(0, y); g.bezierCurveTo(80, y + (r() - .5) * 8, 170, y + (r() - .5) * 8, 256, y); g.stroke() }
  }), [])
  return <RoundedBox args={[w, .08, d]} radius={.03} position-y={.04}><meshStandardMaterial map={grain} roughness={.7} /></RoundedBox>
}

export function RollingPin() {
  return (
    <group rotation-z={Math.PI / 2}>
      <mesh material={WOOD}><cylinderGeometry args={[.07, .07, .9, 20]} /></mesh>
      {[-1, 1].map((d) => <mesh key={d} position-y={d * .58} material={WOOD}><cylinderGeometry args={[.035, .035, .26, 12]} /></mesh>)}
    </group>
  )
}

export function Knife() {
  return (
    <group>
      <mesh position-x={.25} material={STEEL}><boxGeometry args={[.5, .008, .09]} /></mesh>
      <mesh position-x={-.12} material={IRON}><boxGeometry args={[.26, .035, .06]} /></mesh>
    </group>
  )
}

export function Steamer({ on }: { on: MutableRefObject<number> }) {
  const g = useRef<THREE.Group>(null)
  useFrame(() => { if (g.current) { g.current.visible = on.current > .05; g.current.scale.setScalar(.4 + on.current * .6) } })
  return <group ref={g}><Steam scale={[.8, 1.2, 1]} opacity={.8} /></group>
}

