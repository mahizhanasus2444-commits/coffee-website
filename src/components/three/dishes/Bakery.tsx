import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Plate, canvasTex, glossy, rng } from './common'
import { Burner, DoughPrep, Kadai, Land, Oven, PAN_Y, STOVE, bez, seg, useCook, useMake, usePot, type OvenState } from './kitchen'

// Crumb with darker baked spots, painted near-white so the material colour can take it from raw to baked.
function bakedTex(spot: string, seed = 1) {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256)
    const r = rng(seed)
    for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${spot},${r() * .18})`; g.beginPath(); g.arc(r() * 256, r() * 256, 1 + r() * 4, 0, 7); g.fill() }
  }, [2, 2])
}

// ---------- the journey every bake makes ----------
// 1. shaped on the board  2. into the oven (or the fryer) and cooked  3. out onto the plate
const BOARD = new THREE.Vector3(0, .08, 0)
const PLATE = new THREE.Vector3(0, .05, 0)
const OVEN_IN = new THREE.Vector3(STOVE.x, .32, STOVE.z + .2)
const OVEN_VIA = new THREE.Vector3(STOVE.x + .5, .9, 1.6)
const FRY_VIA = new THREE.Vector3(STOVE.x + .8, 1.3, .3)

function Bake({ fry, sink = .15, children }: { fry?: boolean; sink?: number; children: ReactNode }) {
  const t = useMake()
  const g = useRef<THREE.Group>(null)
  const oven = useRef<OvenState>({ open: 0, heat: 0 })
  const flame = useRef(0)
  const pot = usePot()
  const IN = useMemo(() => fry ? new THREE.Vector3(STOVE.x, PAN_Y - sink, STOVE.z) : OVEN_IN, [fry, sink])
  const p = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ clock }) => {
    const k = t.current, go = seg(k, .4, .48), out = seg(k, .68, .78)
    const via = fry ? FRY_VIA : OVEN_VIA
    if (out > 0) bez(p, IN, via, PLATE, out); else bez(p, BOARD, via, IN, go)
    if (g.current) {
      const cooking = go * (1 - out)
      g.current.position.copy(p)
      if (fry) g.current.position.y += Math.sin(clock.elapsedTime * 5) * .015 * cooking // bobbing in the oil
      g.current.scale.setScalar((1 - .5 * cooking) * seg(k, .22, .3))
      g.current.visible = k > .22
    }
    oven.current.open = seg(k, .34, .4) * (1 - seg(k, .48, .52)) + seg(k, .64, .68) * (1 - seg(k, .8, .86))
    oven.current.heat = seg(k, .5, .54) * (1 - seg(k, .64, .68))
    flame.current = seg(k, .3, .34) * (1 - seg(k, .7, .74))
    pot.current.boil = .25 + seg(k, .46, .5) * (1 - seg(k, .66, .7)) * .9
  })
  return (
    <group>
      <DoughPrep />
      <Land at={.64}><Plate /></Land>
      {fry
        ? <group position={STOVE}><Burner flame={flame} /><group position-y={.15}><Kadai s={pot} /></group></group>
        : <group position={STOVE}><Oven s={oven} /></group>}
      <group ref={g} visible={false}>{children}</group>
    </group>
  )
}

// raw dough colour -> baked colour while it is in the oven
const BAKE: [number, number] = [.5, .66]

export function Croissant() {
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ map: bakedTex('120,60,15', 3), roughness: .45, clearcoat: .45, clearcoatRoughness: .35 }), [])
  useCook([mat], '#f3dcb0', '#d08a35', ...BAKE)
  // overlapping rolled segments along a crescent; fattest in the middle
  const segs = useMemo(() => Array.from({ length: 9 }, (_, i) => {
    const t = i / 8, a = Math.PI * (.15 + t * .7)
    const fat = Math.sin(t * Math.PI) * .22 + .08
    return { pos: [Math.cos(a) * .7, fat * .75 + .04, Math.sin(a) * .7 - .35] as [number, number, number], rot: -a, s: [fat * 1.35, fat, fat * .95] as [number, number, number] }
  }), [])
  return (
    <Bake>
      {/* turned so the crescent's curve reads from the camera */}
      <group position-y={.02} rotation-y={.7}>
        {segs.map((s, i) => (
          <mesh key={i} position={s.pos} rotation={[0, s.rot, i % 2 ? .25 : -.25]} scale={s.s} material={mat}><sphereGeometry args={[1, 32, 20]} /></mesh>
        ))}
      </group>
    </Bake>
  )
}

export function Muffin() {
  // fluted paper case: radius wobbles around the circumference
  const caseGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(.5, .4, .48, 72, 1, true)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + Math.cos(a * 24) * .035; p.setX(i, x * k); p.setZ(i, z * k) }
    g.computeVertexNormals(); g.translate(0, .24, 0)
    return g
  }, [])
  const top = useMemo(() => new THREE.MeshPhysicalMaterial({ map: bakedTex('40,18,8', 5), roughness: .7, clearcoat: .15 }), [])
  useCook([top], '#b0805a', '#6b3b1f', ...BAKE)
  // the batter rises as it bakes
  const t = useMake()
  const dome = useRef<THREE.Group>(null)
  useFrame(() => { if (dome.current) dome.current.scale.y = .35 + .65 * seg(t.current, ...BAKE) })
  const chips = useMemo(() => { const r = rng(8); return Array.from({ length: 26 }, () => { const a = r() * 6.28, d = Math.sqrt(r()) * .5; return [Math.cos(a) * d, .5 + Math.sqrt(Math.max(0, .36 - d * d)) * .55 + .02, Math.sin(a) * d, r() * 6] }) }, [])
  const chip = useMemo(() => glossy('#24120a', .3, .6), [])
  return (
    <Bake>
      <mesh geometry={caseGeo}><meshStandardMaterial color="#b8322a" roughness={.6} side={THREE.DoubleSide} /></mesh>
      <group ref={dome} position-y={.46}>
        <mesh scale={[.62, .38, .62]} material={top}><sphereGeometry args={[1, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
        <mesh rotation-x={Math.PI / 2} material={top}><torusGeometry args={[.56, .07, 12, 48]} /></mesh>
      </group>
      <Land at={.84} height={.6}>
        {chips.map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} rotation={[r, r, 0]} material={chip}><boxGeometry args={[.06, .045, .06]} /></mesh>)}
      </Land>
    </Bake>
  )
}

export function Donut() {
  const t = useMake()
  const dough = useMemo(() => new THREE.MeshPhysicalMaterial({ map: bakedTex('150,90,30', 7), roughness: .55, clearcoat: .2 }), [])
  useCook([dough], '#f5e2bf', '#d9a05b', .48, .64)
  // glaze: the top half of a slightly fatter torus (its underside is flattened inside the dough)
  const glaze = useMemo(() => {
    const g = new THREE.TorusGeometry(.55, .262, 32, 64)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) if (p.getZ(i) < .03) p.setZ(i, .03)
    g.computeVertexNormals()
    return g
  }, [])
  const glazeRef = useRef<THREE.Mesh>(null)
  // the glaze is poured over once it is on the plate
  useFrame(() => { if (glazeRef.current) { const k = seg(t.current, .8, .87); glazeRef.current.visible = k > 0; glazeRef.current.scale.set(.6 + .4 * k, .6 + .4 * k, k) } })
  const sprinkles = useMemo(() => {
    const r = rng(12), cols = ['#ffffff', '#3a86ff', '#ffbe0b', '#8ac926', '#ff006e']
    return Array.from({ length: 70 }, () => {
      const a = r() * 6.28, rr = .55 + (r() - .5) * .36
      const y = .3 + Math.sqrt(Math.max(0, .262 ** 2 - (rr - .55) ** 2)) // on the glaze surface
      return { pos: [Math.cos(a) * rr, y, Math.sin(a) * rr] as [number, number, number], rot: r() * 6, c: cols[Math.floor(r() * cols.length)] }
    })
  }, [])
  return (
    <Bake fry sink={.16}>
      <group position-y={.3}>
        <mesh rotation-x={Math.PI / 2} material={dough}><torusGeometry args={[.55, .25, 32, 64]} /></mesh>
        <mesh ref={glazeRef} geometry={glaze} rotation-x={-Math.PI / 2} visible={false}>
          <meshPhysicalMaterial color="#f48fb1" roughness={.15} clearcoat={1} />
        </mesh>
      </group>
      {sprinkles.map((s, i) => (
        <Land key={i} at={.88 + (i % 10) * .006} height={.6} dur={.04}>
          <mesh position={[s.pos[0], s.pos[1] + .01, s.pos[2]]} rotation={[Math.PI / 2, 0, s.rot]}><capsuleGeometry args={[.012, .05, 4, 6]} /><meshStandardMaterial color={s.c} roughness={.4} /></mesh>
        </Land>
      ))}
    </Bake>
  )
}

export function Puff() {
  const t = useMake()
  const flaky = useMemo(() => new THREE.MeshPhysicalMaterial({ map: bakedTex('140,80,25', 9), roughness: .5, clearcoat: .35 }), [])
  useCook([flaky], '#f6e4c0', '#d79a45', ...BAKE)
  // the layers puff apart in the heat
  const sheets = useRef<THREE.Group>(null)
  useFrame(() => { if (sheets.current) sheets.current.scale.y = .55 + .45 * seg(t.current, ...BAKE) })
  return (
    <Bake>
      <group ref={sheets}>
        {/* puffed pastry: soft-edged flaky sheets, the top one domed over the filling */}
        {Array.from({ length: 5 }, (_, i) => (
          <RoundedBox key={i} args={[1.15 - i * .015, .07, .72 - i * .01]} radius={.03} smoothness={3} position={[(i % 2 ? .012 : -.01), .05 + i * .055, 0]} rotation-y={i % 2 ? .02 : -.02} material={flaky} />
        ))}
        <mesh position-y={.32} scale={[.54, .17, .32]} material={flaky}><sphereGeometry args={[1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
        {/* filling peeking from the cut end */}
        <mesh position={[.57, .19, 0]}><boxGeometry args={[.04, .14, .5]} /><meshStandardMaterial color="#e1b04a" roughness={.85} /></mesh>
        {[[-.12, 0], [.13, .02], [.02, .04]].map(([z, dy], i) => <mesh key={i} position={[.6, .17 + dy, z]} material={glossy('#5fa83a', .4, .5)}><sphereGeometry args={[.03, 10, 8]} /></mesh>)}
      </group>
    </Bake>
  )
}

export function Cake() {
  // wedge of a round cake (a solid extruded sector, so the cut faces show the layers)
  const wedge = (r: number, h: number) => {
    const s = new THREE.Shape()
    s.moveTo(0, 0); s.absarc(0, 0, r, -Math.PI / 7, Math.PI / 7, false); s.lineTo(0, 0)
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 24 })
    g.rotateX(-Math.PI / 2); g.translate(0, -h / 2, 0)
    return g
  }
  const sponge = useMemo(() => glossy('#3b1d10', .8, 0), [])
  useCook([sponge], '#b07a50', '#3b1d10', ...BAKE)
  const cream = useMemo(() => glossy('#fbf6ee', .6, .2), [])
  const layers: [string, number][] = [['s', .16], ['c', .06], ['s', .16], ['c', .06], ['s', .16], ['c', .08]]
  let y = .02
  return (
    <Bake>
      {/* the slice, one cut face (the layers) towards the camera; sponge bakes, cream goes on after */}
      <group rotation-y={-Math.PI / 2 + .3}>
        <group position-x={-.42}>
          {layers.map(([k, h], i) => {
            const at = y + h / 2; y += h
            const m = <mesh position-y={at} geometry={wedge(.88, h)} material={k === 's' ? sponge : cream} />
            return k === 's' ? <group key={i}>{m}</group> : <Land key={i} at={.79 + i * .015} height={.5}>{m}</Land>
          })}
          <Land at={.9} height={.8}>
            {/* cream rosette + cherry on the outer edge, chocolate shavings */}
            <mesh position={[.68, y + .06, 0]} material={cream}><sphereGeometry args={[.11, 20, 14]} /></mesh>
            <mesh position={[.68, y + .19, 0]}><sphereGeometry args={[.07, 24, 16]} /><meshPhysicalMaterial color="#9b0d1f" roughness={.15} clearcoat={1} /></mesh>
            {Array.from({ length: 12 }, (_, i) => <mesh key={i} position={[.22 + (i % 4) * .1, y + .015, (Math.floor(i / 4) - 1) * .07]} rotation={[i, i * 2, 0]} material={sponge}><boxGeometry args={[.07, .01, .025]} /></mesh>)}
          </Land>
        </group>
      </group>
    </Bake>
  )
}
