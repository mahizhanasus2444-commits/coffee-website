import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import type { Filling, SandwichProps } from '../../../menu'
import { canvasTex, glossy, rng } from './common'
import { Board, Knife, STOVE, Steamer, seg, useMake } from './kitchen'

const A = .6 // half-size of a slice

function triShape() {
  const r = .08, a = A + .1
  const sh = new THREE.Shape()
  sh.moveTo(-a + r, -a); sh.lineTo(a - r * 2.4, -a); sh.quadraticCurveTo(a, -a, a - r * 1.2, -a + r * 1.2)
  sh.lineTo(-a + r * 1.2, a - r * 1.2); sh.quadraticCurveTo(-a, a, -a, a - r * 2.4)
  sh.lineTo(-a, -a + r); sh.quadraticCurveTo(-a, -a, -a + r, -a)
  return sh
}
function squareShape() {
  const r = .1, a = A + .1, sh = new THREE.Shape()
  sh.moveTo(-a + r, -a); sh.lineTo(a - r, -a); sh.quadraticCurveTo(a, -a, a, -a + r); sh.lineTo(a, a - r); sh.quadraticCurveTo(a, a, a - r, a)
  sh.lineTo(-a + r, a); sh.quadraticCurveTo(-a, a, -a, a - r); sh.lineTo(-a, -a + r); sh.quadraticCurveTo(-a, -a, -a + r, -a)
  return sh
}
const slab = (shape: THREE.Shape, scale: number, depth: number, bevel = .025) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 10 })
  g.scale(scale, scale, 1)
  g.rotateX(-Math.PI / 2) // lie flat, thickness up the y axis
  return g
}

const FILL_COLOR: Record<Filling, string> = {
  lettuce: '#6fae3a', tomato: '#d8352a', cheese: '#f4c430', paneer: '#e98a3a', corn: '#f2c84b',
  cucumber: '#b9d98a', chutney: '#4f8f2f', potato: '#e3b25b', chicken: '#c98b55', onion: '#c98bb0'
}
const thick = (f: Filling) => (f === 'paneer' || f === 'chicken' ? .09 : .05)

function useBreadMaterials(brown?: boolean) {
  return useMemo(() => {
    const paint = (toasted: boolean) => canvasTex(256, 256, (g) => {
      g.fillStyle = toasted ? (brown ? '#a8683a' : '#e7b46a') : (brown ? '#c9925f' : '#f3e2bd'); g.fillRect(0, 0, 256, 256)
      const r = rng(brown ? 4 : 2)
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${brown ? '90,50,25' : '170,110,40'},${r() * (toasted ? .25 : .1)})`; g.fillRect(r() * 256, r() * 256, 2, 2) }
      if (toasted) {
        g.strokeStyle = brown ? 'rgba(50,25,10,.75)' : 'rgba(110,60,20,.7)'; g.lineWidth = 10
        for (let i = -2; i < 6; i++) { g.beginPath(); g.moveTo(i * 60, 0); g.lineTo(i * 60 + 160, 256); g.stroke() } // grill marks
      }
    }, [3, 3])
    const raw = new THREE.MeshStandardMaterial({ map: paint(false), roughness: .85 })
    const toast = new THREE.MeshStandardMaterial({ map: paint(true), roughness: .75 })
    const crust = new THREE.MeshStandardMaterial({ color: brown ? '#6b3e1e' : '#a8692e', roughness: .8 })
    return { raw, toast, crust }
  }, [brown])
}

// bits that sit on a filling layer, kept inside `inside(x, z)`
function useBits(fill: Filling[], inside: (x: number, z: number) => boolean) {
  return useMemo(() => fill.map((f, li) => {
    const r = rng(11 + li), out: [number, number][] = []
    const n = f === 'corn' ? 70 : f === 'paneer' ? 10 : f === 'tomato' || f === 'cucumber' ? 5 : 0
    for (let i = 0; i < n * 20 && out.length < n; i++) { const x = (r() - .5) * 1.3, z = (r() - .5) * 1.3; if (inside(x, z)) out.push([x, z]) }
    return out
  }), [fill, inside])
}

function FillingLayer({ f, geo, bits }: { f: Filling; geo: THREE.BufferGeometry; bits: [number, number][] }) {
  const mat = useMemo(() => glossy(FILL_COLOR[f], f === 'cheese' ? .3 : .5, f === 'cheese' || f === 'tomato' ? .6 : .3), [f])
  return (
    <group>
      {(f === 'lettuce' || f === 'cheese' || f === 'chutney' || f === 'potato' || f === 'onion' || f === 'chicken') && <mesh geometry={geo} material={mat} scale={[1, f === 'chicken' ? 2.2 : 1, 1]} />}
      {(f === 'tomato' || f === 'cucumber') && bits.map(([x, z], k) => <mesh key={k} position={[x, .02, z]} material={mat}><cylinderGeometry args={[.2, .2, .04, 28]} /></mesh>)}
      {f === 'paneer' && bits.map(([x, z], k) => <mesh key={k} position={[x, .05, z]} rotation-y={k} material={mat}><boxGeometry args={[.15, .1, .15]} /></mesh>)}
      {f === 'corn' && bits.map(([x, z], k) => <mesh key={k} position={[x, .025, z]} material={mat}><sphereGeometry args={[.035, 8, 6]} /></mesh>)}
    </group>
  )
}

// A finished, toasted half (used after the cut).
function Half({ fill, brown }: { fill: Filling[]; brown?: boolean }) {
  const shape = useMemo(triShape, [])
  const bread = useMemo(() => slab(shape, 1, .1), [shape])
  const layer = useMemo(() => slab(shape, 1.04, .03, .015), [shape])
  const m = useBreadMaterials(brown)
  const inside = useMemo(() => (x: number, z: number) => x - z < -.15, [])
  const bits = useBits(fill, inside)
  let y = 0
  return (
    <group>
      <mesh geometry={bread} material={[m.toast, m.crust]} position-y={(y += .14) - .14} />
      {fill.map((f, i) => { const at = y; y += thick(f); return <group key={i} position-y={at}><FillingLayer f={f} geo={layer} bits={bits[i]} /></group> })}
      <mesh geometry={bread} material={[m.toast, m.crust]} position-y={y} />
    </group>
  )
}

export default function Sandwich({ p }: { p: SandwichProps }) {
  const t = useMake()
  const shape = useMemo(squareShape, [])
  const bread = useMemo(() => slab(shape, 1, .1), [shape])
  const layer = useMemo(() => slab(shape, 1.04, .03, .015), [shape])
  const spreadGeo = useMemo(() => slab(shape, .98, .012, .006), [shape])
  const m = useBreadMaterials(p.brown)
  const inside = useMemo(() => (x: number, z: number) => Math.abs(x) < .6 && Math.abs(z) < .6, [])
  const bits = useBits(p.fill, inside)
  const spreadMat = useMemo(() => glossy(p.fill[0] === 'chutney' ? '#4f8f2f' : '#f7e08a', .4, .4), [p.fill])
  const N = p.fill.length

  const whole = useRef<THREE.Group>(null)
  const bottom = useRef<THREE.Mesh>(null)
  const top = useRef<THREE.Mesh>(null)
  const spread = useRef<THREE.Mesh>(null)
  const layers = useRef<(THREE.Group | null)[]>([])
  const knife = useRef<THREE.Group>(null)
  const lid = useRef<THREE.Group>(null)
  const plates = useRef<THREE.MeshStandardMaterial>(null)
  const halves = useRef<THREE.Group>(null)
  const hA = useRef<THREE.Group>(null), hB = useRef<THREE.Group>(null)
  const steam = useRef(0)
  const heights = useMemo(() => { let y = .14; return p.fill.map((f) => { const at = y; y += thick(f); return at }).concat([y]) }, [p.fill])

  useFrame(() => {
    const k = t.current
    // 1. spread: a knife sweeps chutney / butter across the bottom slice
    const sp = seg(k, .08, .26)
    if (spread.current) { spread.current.visible = sp > .01; spread.current.scale.set(Math.max(sp, .001), 1, 1); spread.current.position.x = -A * (1 - sp) }
    // 2. layer: fillings drop in one by one, then the top slice flips on
    layers.current.forEach((g, i) => {
      if (!g) return
      const d = seg(k, .36 + i * (.2 / N), .36 + (i + 1) * (.2 / N))
      g.visible = d > 0; g.position.y = heights[i] + (1 - d) * .9
    })
    if (top.current) {
      const d = seg(k, .58, .65)
      top.current.visible = d > 0
      top.current.position.y = heights[N] + (1 - d) * 1.1
      top.current.rotation.z = (1 - d) * Math.PI
    }
    // 3. grill: into the sandwich press, lid down, out toasted, cut corner to corner
    const into = seg(k, .66, .71), back = seg(k, .86, .91)
    if (whole.current) {
      const go = into * (1 - back)
      whole.current.position.set(STOVE.x * go, .08 + Math.sin(go * Math.PI) * .5 + go * .06, STOVE.z * go)
      whole.current.visible = k < .95
    }
    const closed = seg(k, .71, .75) * (1 - seg(k, .83, .86))
    if (lid.current) lid.current.rotation.x = -1.6 * (1 - closed)
    if (plates.current) plates.current.emissiveIntensity = closed * 1.4
    steam.current = closed
    const toasted = k > .77
    if (bottom.current) bottom.current.material = [toasted ? m.toast : m.raw, m.crust]
    if (top.current) top.current.material = [toasted ? m.toast : m.raw, m.crust]
    if (knife.current) {
      const spreading = k > .06 && k < .28, cutting = k > .91 && k < .96
      knife.current.visible = spreading || cutting
      if (spreading) { knife.current.position.set(-A + seg(k, .08, .26) * A * 2 - .1, .3, .1); knife.current.rotation.set(0, .2, -.25) }
      if (cutting) { const c = seg(k, .91, .95); knife.current.position.set(-.6 + c * 1.2, .55 - c * .25, .6 - c * 1.2); knife.current.rotation.set(Math.PI / 2, Math.PI / 4, 0) }
    }
    if (halves.current) halves.current.visible = k >= .95
    const apart = seg(k, .95, 1) * .14
    hA.current?.position.set(-apart, .08, apart)
    hB.current?.position.set(apart, .08, -apart)
  })

  return (
    <group>
      <Board />
      {/* the sandwich being built (a whole square until it is cut) */}
      <group ref={whole}>
        <mesh ref={bottom} geometry={bread} material={[m.raw, m.crust]} />
        <mesh ref={spread} geometry={spreadGeo} material={spreadMat} position-y={.135} visible={false} />
        {p.fill.map((f, i) => (
          <group key={i} ref={(g) => { layers.current[i] = g }} visible={false}><FillingLayer f={f} geo={layer} bits={bits[i]} /></group>
        ))}
        <mesh ref={top} geometry={bread} material={[m.raw, m.crust]} visible={false} />
      </group>
      {/* after the cut: two toasted halves pulled apart */}
      <group ref={halves} visible={false}>
        <group ref={hA}><Half fill={p.fill} brown={p.brown} /></group>
        <group ref={hB} rotation-y={Math.PI}><Half fill={p.fill} brown={p.brown} /></group>
      </group>
      <group ref={knife} visible={false}><Knife /></group>

      {/* sandwich press at the kitchen station */}
      <group position={[STOVE.x, 0, STOVE.z]}>
        <RoundedBox args={[1.6, .14, 1.45]} radius={.04} position-y={.07}><meshStandardMaterial color="#1d1d1f" metalness={.5} roughness={.45} /></RoundedBox>
        <mesh position-y={.145} rotation-x={-Math.PI / 2}><planeGeometry args={[1.45, 1.3]} /><meshStandardMaterial ref={plates} color="#2b2b2e" emissive="#ff5a1a" emissiveIntensity={0} metalness={.6} roughness={.4} /></mesh>
        <group ref={lid} position={[0, .2, -.72]} rotation-x={-1.6}>
          <RoundedBox args={[1.6, .14, 1.45]} radius={.04} position={[0, .07, .72]}><meshStandardMaterial color="#c9ced4" metalness={.85} roughness={.3} /></RoundedBox>
          <mesh position={[0, .2, 1.4]} rotation-z={Math.PI / 2}><capsuleGeometry args={[.04, .8, 6, 12]} /><meshStandardMaterial color="#1d1d1f" /></mesh>
        </group>
        <group position-y={1.1}><Steamer on={steam} /></group>
      </group>
    </group>
  )
}
