import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Bowl, Plate, glossy, rng } from './common'
import { Board, Knife, Land, PAN_Y, RollingPin, STOVE, Stove, bez, seg, useCook, useMake, usePot } from './kitchen'

const pistachio = glossy('#8bbf4a', .5, .3)
const PAN = new THREE.Vector3(STOVE.x, PAN_Y, STOVE.z)
const VIA = new THREE.Vector3(STOVE.x + .9, 1.3, .3)
const _p = new THREE.Vector3()

function Slivers({ y, count = 10, spread = .45, seed = 3 }: { y: number; count?: number; spread?: number; seed?: number }) {
  const bits = useMemo(() => { const r = rng(seed); return Array.from({ length: count }, () => [(r() - .5) * spread * 2, (r() - .5) * spread * 2, r() * 6]) }, [count, spread, seed])
  return <>{bits.map(([x, z, a], i) => <mesh key={i} position={[x, y, z]} rotation={[Math.PI / 2, 0, a]} material={pistachio}><boxGeometry args={[.07, .02, .012]} /></mesh>)}</>
}

// Pieces that are shaped on a board, cooked in the kadai, then served at the origin.
// `spots` are the serving positions; in the pan they huddle at a smaller scale.
function useFryJourney(spots: number[][], { shapeAt = .05, inAt = .36, outAt = .68, panScale = .55, bob = true } = {}) {
  const t = useMake()
  const refs = useRef<(THREE.Group | null)[]>([])
  const board = useMemo(() => spots.map(([x, y, z]) => new THREE.Vector3(x * .9, .08 + y * .6, z * .9)), [spots])
  const pan = useMemo(() => spots.map((_, i) => { const a = i / spots.length * Math.PI * 2; return new THREE.Vector3(PAN.x + Math.cos(a) * .25, PAN.y - .02, PAN.z + Math.sin(a) * .25) }), [spots])
  const serve = useMemo(() => spots.map(([x, y, z]) => new THREE.Vector3(x, y, z)), [spots])
  useFrame(({ clock }) => {
    const k = t.current
    refs.current.forEach((g, i) => {
      if (!g) return
      const n = spots.length, made = seg(k, shapeAt + i * (.2 / n), shapeAt + (i + 1) * (.2 / n))
      const go = seg(k, inAt + i * .015, inAt + .08 + i * .015), out = seg(k, outAt + i * .015, outAt + .1 + i * .015)
      if (out > 0) bez(_p, pan[i], VIA, serve[i], out); else bez(_p, board[i], VIA, pan[i], go)
      g.position.copy(_p)
      const cooking = go * (1 - out)
      if (bob) { g.position.y += Math.sin(clock.elapsedTime * 4 + i * 2) * .015 * cooking; g.rotation.y = clock.elapsedTime * cooking }
      g.scale.setScalar(made * (1 - (1 - panScale) * cooking))
      g.visible = made > 0
    })
  })
  return refs
}

function useStove(on: [number, number], oil = '#d9a441') {
  const t = useMake()
  const flame = useRef(0)
  const pot = usePot(oil)
  useFrame(() => {
    const k = t.current
    flame.current = seg(k, on[0] - .04, on[0]) * (1 - seg(k, on[1], on[1] + .04))
    pot.current.boil = flame.current * .9
  })
  return { flame, pot }
}

/** board at the origin for the first steps, plate/bowl lands for serving at `serve` */
function PrepBoard({ until = .66 }: { until?: number }) {
  const t = useMake()
  const g = useRef<THREE.Group>(null)
  useFrame(() => { if (g.current) g.current.visible = t.current < until })
  return <group ref={g}><Board w={1.5} d={1.05} /></group>
}

export function GulabJamun() {
  const jamun = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#4a1f0c', roughness: .25, clearcoat: 1, clearcoatRoughness: .1 }), [])
  useCook([jamun], '#ecd2a8', '#4a1f0c', .42, .64)
  const spots = useMemo(() => [[-.22, .38, -.1], [.22, .38, -.08], [0, .38, .22]], [])
  const refs = useFryJourney(spots)
  const { flame, pot } = useStove([.34, .66])
  return (
    <group>
      <PrepBoard />
      <Stove flame={flame} pot={pot} />
      <Land at={.64}>
        <Bowl radius={.95} depth={.45} />
        <mesh position-y={.3} rotation-x={-Math.PI / 2}><circleGeometry args={[.74, 48]} /><meshPhysicalMaterial color="#b0601c" roughness={.05} clearcoat={1} transparent opacity={.85} /></mesh>
      </Land>
      {spots.map((_, i) => (
        <group key={i} ref={(g) => { refs.current[i] = g }} visible={false}>
          <mesh material={jamun}><sphereGeometry args={[.22, 32, 24]} /></mesh>
        </group>
      ))}
      <Land at={.88} height={.6}><Slivers y={.62} count={8} spread={.3} /></Land>
    </group>
  )
}

export function Rasmalai() {
  const t = useMake()
  const spots = useMemo(() => [[-.3, .28, -.1], [.3, .28, -.12], [0, .28, .3]], [])
  const refs = useFryJourney(spots, { panScale: .6 })
  // simmered in saffron milk instead of oil
  const { flame, pot } = useStove([.34, .66], '#f6efe0')
  const milkCol = useMemo(() => [new THREE.Color('#f6efe0'), new THREE.Color('#f2d58a')], [])
  useFrame(() => { pot.current.color.lerpColors(milkCol[0], milkCol[1], seg(t.current, .4, .6)) })
  const disc = useMemo(() => glossy('#fbf3dd', .55, .2), [])
  return (
    <group>
      <PrepBoard />
      <Stove flame={flame} pot={pot} />
      <Land at={.64}>
        <Bowl radius={1} depth={.32} />
        <mesh position-y={.24} rotation-x={-Math.PI / 2}><circleGeometry args={[.86, 48]} /><meshPhysicalMaterial color="#f2d58a" roughness={.4} clearcoat={.4} /></mesh>
      </Land>
      {spots.map((_, i) => (
        <group key={i} ref={(g) => { refs.current[i] = g }} visible={false}>
          <mesh scale={[1, .38, 1]} material={disc}><sphereGeometry args={[.26, 32, 20]} /></mesh>
        </group>
      ))}
      {/* saffron strands + pistachio */}
      <Land at={.88} height={.6}>
        <Slivers y={.39} count={12} spread={.45} seed={5} />
        {Array.from({ length: 10 }, (_, i) => <mesh key={i} position={[(i % 5 - 2) * .14, .38, (Math.floor(i / 5) - .5) * .3]} rotation={[Math.PI / 2, 0, i]}><cylinderGeometry args={[.004, .004, .1, 4]} /><meshStandardMaterial color="#d35400" /></mesh>)}
      </Land>
    </group>
  )
}

export function Ladoo() {
  const t = useMake()
  // bumpy boondi surface: an icosphere with jittered vertices
  const geo = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(.26, 4)
    const p = g.attributes.position, v = new THREE.Vector3()
    // jitter from a hash of the position, so vertices shared by neighbouring faces move together (no cracks)
    const hash = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s) }
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      v.multiplyScalar(1 + (hash(Math.round(v.x * 1e3), Math.round(v.y * 1e3), Math.round(v.z * 1e3)) - .5) * .08)
      p.setXYZ(i, v.x, v.y, v.z)
    }
    g.computeVertexNormals()
    return g
  }, [])
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#f39c12', roughness: .55, clearcoat: .3, flatShading: true }), [])
  const boondiMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#f39c12', roughness: .5 }), [])
  useCook([boondiMat], '#f7dc9a', '#f39c12', .12, .3)
  const { flame, pot } = useStove([.04, .34])
  // 1. boondi drops fried in the kadai  2. heaped on the board, rolled into balls  3. plated
  const seeds = useMemo(() => { const r = rng(4); return Array.from({ length: 60 }, () => [r(), r(), r()]) }, [])
  const fryG = useRef<THREE.InstancedMesh>(null), heap = useRef<THREE.Mesh>(null)
  const m = useMemo(() => new THREE.Matrix4(), []), q = useMemo(() => new THREE.Quaternion(), []), v = useMemo(() => new THREE.Vector3(), []), s = useMemo(() => new THREE.Vector3(), [])
  const spots = useMemo(() => [[-.3, .3, -.2], [.3, .3, -.2], [0, .3, .28], [0, .75, -.05]], [])
  const balls = useRef<(THREE.Group | null)[]>([])
  useFrame(({ clock }) => {
    const k = t.current
    if (fryG.current) {
      fryG.current.visible = k > .05 && k < .4
      seeds.forEach(([a, d, o], i) => {
        const born = seg(k, .05 + o * .15, .08 + o * .15)
        const ang = a * 6.28 + clock.elapsedTime * .5
        fryG.current!.setMatrixAt(i, m.compose(v.set(PAN.x + Math.cos(ang) * d * .45, PAN.y + .01 + (1 - born) * .6, PAN.z + Math.sin(ang) * d * .45), q, s.setScalar(.035 * (born > 0 ? 1 : .0001))))
      })
      fryG.current.instanceMatrix.needsUpdate = true
    }
    if (heap.current) {
      const pile = seg(k, .36, .42), used = seg(k, .44, .62)
      heap.current.visible = pile > 0 && used < 1
      heap.current.scale.set(1 - used * .7, pile * (1 - used * .9), 1 - used * .7)
    }
    balls.current.forEach((g, i) => {
      if (!g) return
      const made = seg(k, .44 + i * .045, .49 + i * .045), plate = seg(k, .7 + i * .02, .8 + i * .02)
      const [x, y, z] = spots[i]
      g.visible = made > 0
      g.scale.setScalar(made)
      // formed beside the heap on the board, then onto the plate
      g.position.set(lerp(.5 * Math.cos(i * 1.6), x, plate), lerp(.08 + .26, y, plate) + Math.sin(plate * Math.PI) * .4, lerp(.35 * Math.sin(i * 1.6), z, plate))
    })
  })
  return (
    <group>
      <PrepBoard until={.68} />
      <Stove flame={flame} pot={pot} />
      <instancedMesh ref={fryG} args={[undefined, undefined, seeds.length]} material={boondiMat} visible={false}><sphereGeometry args={[1, 8, 6]} /></instancedMesh>
      <mesh ref={heap} position-y={.08} material={boondiMat} visible={false}><sphereGeometry args={[.42, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      <Land at={.66}><Plate /></Land>
      {spots.map((_, i) => <group key={i} ref={(g) => { balls.current[i] = g }} visible={false}><mesh geometry={geo} material={mat} /></group>)}
    </group>
  )
}
const lerp = (a: number, b: number, k: number) => a + (b - a) * k

export function Jalebi() {
  const t = useMake()
  // a piped spiral with a glossy syrup coat
  const geo = useMemo(() => {
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= 120; i++) { const t = i / 120, a = t * Math.PI * 6, r = .06 + t * .34; pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(t * 40) * .01, Math.sin(a) * r)) }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 240, .045, 10, false)
  }, [])
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#f07b16', roughness: .2, clearcoat: 1, clearcoatRoughness: .05 }), [])
  useCook([mat], '#f6e7b8', '#f07b16', .36, .56)
  const { flame, pot } = useStove([.04, .66])
  const finals = useMemo(() => [[-.3, -.15, 0], [.32, -.1, .4], [0, .32, .8]], [])
  const refs = useRef<(THREE.Group | null)[]>([])
  const piping = useRef<THREE.Mesh[]>([])
  const bag = useRef<THREE.Group>(null)
  const total = geo.index!.count
  useFrame(() => {
    const k = t.current
    // 1. batter piped in spirals straight into the hot oil (the tube grows along its length)
    piping.current.forEach((mesh, i) => {
      const grow = seg(k, .06 + i * .08, .13 + i * .08)
      mesh.geometry.setDrawRange(0, Math.floor(grow * total / 6) * 6)
    })
    if (bag.current) {
      const i = Math.min(2, Math.floor((k - .06) / .08)), grow = seg(k, .06 + i * .08, .13 + i * .08)
      const a = grow * Math.PI * 6, r = (.06 + grow * .34) * .5
      bag.current.visible = k > .05 && k < .3
      bag.current.position.set(PAN.x + (i - 1) * .22 + Math.cos(a) * r, PAN.y + .35, PAN.z + Math.sin(a) * r)
    }
    // 2. fried golden, then 3. soaked in syrup and plated
    refs.current.forEach((g, i) => {
      if (!g) return
      const out = seg(k, .68 + i * .03, .78 + i * .03)
      const [x, z, r] = finals[i]
      _p.set(PAN.x + (i - 1) * .22, PAN.y, PAN.z)
      bez(g.position, _p, VIA, _p.clone().set(x, .12 + i * .04, z), out)
      g.scale.setScalar(.5 + .5 * out)
      g.rotation.set(.1 * i * out, r * out, .08 * out)
    })
  })
  return (
    <group>
      <Stove flame={flame} pot={pot} />
      <Plate />
      <group ref={bag} visible={false}>
        {/* piping cloth cone */}
        <mesh position-y={.2} rotation-x={Math.PI}><coneGeometry args={[.12, .4, 16]} /><meshStandardMaterial color="#f1ece2" roughness={.9} /></mesh>
      </group>
      {finals.map((_, i) => (
        <group key={i} ref={(g) => { refs.current[i] = g }}>
          <mesh ref={(m) => { if (m) piping.current[i] = m }} geometry={i === 0 ? geo : geo.clone()} material={mat} />
        </group>
      ))}
    </group>
  )
}

export function KajuKatli() {
  const t = useMake()
  const geo = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(0, -.28); s.lineTo(.2, 0); s.lineTo(0, .28); s.lineTo(-.2, 0); s.lineTo(0, -.28)
    const g = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelThickness: .01, bevelSize: .01, bevelSegments: 2 })
    g.rotateX(-Math.PI / 2)
    return g
  }, [])
  const fudge = useMemo(() => new THREE.MeshStandardMaterial({ color: '#efe1c4', roughness: .7 }), [])
  // edible silver leaf: bright, softly metallic (full metal reflects the dark room and looks black)
  const silver = useMemo(() => new THREE.MeshStandardMaterial({ color: '#eceef1', metalness: .55, roughness: .4, envMapIntensity: 1.6 }), [])
  const spots = [[-.42, 0], [-.14, 0], [.14, 0], [.42, 0], [-.28, .36], [0, .36], [.28, .36], [-.28, -.36], [0, -.36], [.28, -.36]]
  // 1. cashew paste cooked in the kadai  2. kneaded and rolled flat, cut into diamonds  3. silver leaf, plated
  const { flame, pot } = useStove([.04, .3], '#efe1c4')
  const mound = useRef<THREE.Mesh>(null), sheet = useRef<THREE.Mesh>(null), pin = useRef<THREE.Group>(null), knife = useRef<THREE.Group>(null)
  const pieces = useRef<(THREE.Group | null)[]>([]), foil = useRef<(THREE.Mesh | null)[]>([])
  useFrame(() => {
    const k = t.current
    pot.current.show = k < .3 ? 1 : 0
    pot.current.level = .45
    if (mound.current) {
      const out = seg(k, .3, .38), flat = seg(k, .4, .5)
      mound.current.visible = k > .02 && flat < 1
      bez(mound.current.position, _p.set(PAN.x, PAN.y - .05, PAN.z), VIA, new THREE.Vector3(0, .08, 0), out)
      mound.current.scale.set(1 + flat, (.5 + seg(k, .02, .25) * .5) * (1 - flat * .8), 1 + flat)
      mound.current.rotation.y = k * 20 * (1 - out) // stirred in the pan
    }
    if (sheet.current) sheet.current.visible = k >= .5 && k < .6
    if (pin.current) { pin.current.visible = k > .4 && k < .5; pin.current.position.set(Math.sin(seg(k, .4, .5) * Math.PI * 3) * .4, .25, 0) }
    if (knife.current) {
      const c = seg(k, .5, .6)
      knife.current.visible = k > .5 && k < .62
      knife.current.position.set(-.5 + c * 1, .2 + Math.abs(Math.sin(c * Math.PI * 6)) * .15, .25)
    }
    pieces.current.forEach((g, i) => {
      if (!g) return
      const [x, z] = spots[i], plate = seg(k, .74 + i * .008, .82 + i * .008)
      g.visible = k >= .6
      g.position.set(x * (.92 + .08 * plate), .08 + Math.sin(plate * Math.PI) * .3, z * (.92 + .08 * plate))
    })
    foil.current.forEach((f, i) => { if (f) f.visible = k > .64 + i * .006 })
  })
  return (
    <group>
      <PrepBoard until={.74} />
      <Land at={.74}><Plate /></Land>
      <Stove flame={flame} pot={pot} />
      <mesh ref={mound} material={fudge} visible={false}><sphereGeometry args={[.32, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      <mesh ref={sheet} position-y={.11} material={fudge} visible={false}><boxGeometry args={[1.2, .06, .95]} /></mesh>
      <group ref={pin} visible={false}><group rotation-y={Math.PI / 2}><RollingPin /></group></group>
      <group ref={knife} visible={false} rotation={[Math.PI / 2, Math.PI / 4, 0]}><Knife /></group>
      {spots.map(([x, z], i) => (
        <group key={i} ref={(g) => { pieces.current[i] = g }} position={[x, .08, z]} visible={false}>
          <mesh geometry={geo} material={fudge} />
          {/* a diamond of foil matching the sweet's shape */}
          <mesh ref={(m) => { foil.current[i] = m }} position-y={.072} rotation-x={-Math.PI / 2} scale={[.72, 1, 1]} material={silver}><circleGeometry args={[.25, 4]} /></mesh>
        </group>
      ))}
    </group>
  )
}
