import { useLayoutEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { leafGeometry } from '../../three/geometry'
import { burlap } from '../../art'
import { Backdrop, Counter, Shadows, StudioLights, portraitFit, tex } from './sceneKit'
import { smooth } from '../../stage'

const { clamp } = THREE.MathUtils
const v2 = (x: number, y: number) => new THREE.Vector2(x, y)

// Same long-table layout as the coffee origin: four stations, the camera travels along x.
const STATIONS = [0, 4.6, 9.2, 13.8]
const BOUNDS = [.25, .5, .75]

function rng(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _o = new THREE.Color()

function lerpPalette(stops: [number, string][], t: number, out: THREE.Color) {
  let i = 0
  while (i < stops.length - 2 && t > stops[i + 1][0]) i++
  const [a, ca] = stops[i], [b, cb] = stops[i + 1]
  return out.set(ca).lerp(_c.set(cb), clamp((t - a) / (b - a), 0, 1))
}

const leafMat = () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: .5, clearcoat: .5, clearcoatRoughness: .4, side: THREE.DoubleSide })

function Basket({ position }: { position: [number, number, number] }) {
  const geo = useMemo(() => new THREE.LatheGeometry([v2(0, 0), v2(.42, 0), v2(.55, .1), v2(.62, .42), v2(.58, .44), v2(.5, .12), v2(0, .06)], 48), [])
  const weave = useMemo(() => tex(burlap(512), [4, 1]), [])
  return <mesh geometry={geo} position={position}><meshStandardMaterial map={weave} color="#b38a5a" roughness={1} side={THREE.DoubleSide} /></mesh>
}

// ---------- 1. Plucking: two leaves and a bud lifted off a tea bush into a basket ----------
function Pluck({ progress }: { progress: MutableRefObject<number> }) {
  const bush = useRef<THREE.InstancedMesh>(null)
  const picked = useRef<THREE.InstancedMesh>(null)
  const mat = useMemo(leafMat, [])
  const pickMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#8cc04a', roughness: .45, clearcoat: .6, side: THREE.DoubleSide }), [])
  const leaves = useMemo(() => {
    const r = rng(11), out: { p: THREE.Vector3; q: THREE.Quaternion; s: number; c: string }[] = []
    for (let i = 0; i < 760; i++) {
      // points over the top of a squashed dome, leaves pointing outwards
      const u = r() * Math.PI * 2, v = Math.acos(1 - r() * 1.15)
      const n = new THREE.Vector3(Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u))
      const p = n.clone().multiply(new THREE.Vector3(1.25, .8, .9)).add(new THREE.Vector3(0, .35, 0))
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n.clone().add(new THREE.Vector3(0, .6, 0)).normalize())
      q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6))
      out.push({ p, q, s: .16 + r() * .08, c: ['#2f6b2a', '#3d7d2f', '#28592a', '#4a8a35'][Math.floor(r() * 4)] })
    }
    return out
  }, [])
  const shoots = useMemo(() => {
    const r = rng(23)
    return Array.from({ length: 18 }, (_, i) => {
      const u = (i / 18) * Math.PI * 2 + r() * .3
      const from = new THREE.Vector3(Math.cos(u) * .55, 1.18 + r() * .1, Math.sin(u) * .4)
      const a = r() * 6.28, d = Math.sqrt(r()) * .3
      const to = new THREE.Vector3(1.75 + Math.cos(a) * d, .3 + r() * .1, .6 + Math.sin(a) * d)
      return { from, to, t0: i / 18, rot: r() * 6 }
    })
  }, [])
  useLayoutEffect(() => {
    leaves.forEach((l, i) => {
      bush.current!.setMatrixAt(i, _m.compose(l.p, l.q, _s.setScalar(l.s)))
      bush.current!.setColorAt(i, _o.set(l.c))
    })
    bush.current!.instanceMatrix.needsUpdate = true
    if (bush.current!.instanceColor) bush.current!.instanceColor.needsUpdate = true
  }, [leaves])
  useFrame(() => {
    const p = progress.current
    shoots.forEach((s, i) => {
      const k = smooth(.04 + s.t0 * .14, .08 + s.t0 * .14, p)
      _p.lerpVectors(s.from, s.to, k)
      _p.y += Math.sin(k * Math.PI) * .45
      _q.setFromEuler(_e.set(-.4 + k * 1.2, s.rot + k * 3, k * .8))
      picked.current?.setMatrixAt(i, _m.compose(_p, _q, _s.setScalar(.2)))
    })
    if (picked.current) picked.current.instanceMatrix.needsUpdate = true
  })
  return (
    <group position-x={STATIONS[0]}>
      {[-.4, 0, .45].map((x, i) => (
        <mesh key={i} position={[x, .2, (i - 1) * .2]} rotation-z={x * .4}><cylinderGeometry args={[.035, .05, .5, 8]} /><meshStandardMaterial color="#5b4030" roughness={.9} /></mesh>
      ))}
      {/* dense inner foliage so the bush reads as solid, not a shell of leaves */}
      <mesh position={[0, .35, 0]} scale={[1.18, .76, .85]}>
        <sphereGeometry args={[1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#1f4620" roughness={.9} />
      </mesh>
      <instancedMesh ref={bush} args={[leafGeometry(), mat, leaves.length]} />
      <instancedMesh ref={picked} args={[leafGeometry(), pickMat, shoots.length]} />
      <Basket position={[1.75, 0, .6]} />
    </group>
  )
}

// ---------- 2. Withering: leaves spread on a bamboo tray go soft and dull ----------
function Wither({ progress }: { progress: MutableRefObject<number> }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const mat = useMemo(leafMat, [])
  const spots = useMemo(() => {
    const r = rng(31)
    return Array.from({ length: 150 }, () => { const a = r() * 6.28, d = Math.sqrt(r()) * .95; return { x: Math.cos(a) * d, z: Math.sin(a) * d * .7, ry: r() * 6, s: .2 + r() * .05, d: r() } })
  }, [])
  const tray = useMemo(() => new THREE.LatheGeometry([v2(0, 0), v2(1.1, 0), v2(1.16, .1), v2(1.12, .1), v2(1.06, .02), v2(0, .02)], 64), [])
  const bamboo = useMemo(() => tex(burlap(512), [6, 6]), [])
  useFrame(() => {
    const p = progress.current
    const t = smooth(.28, .48, p)
    spots.forEach((b, i) => {
      const k = clamp(t * 1.3 - b.d * .3, 0, 1)
      // fresh, crisp leaves relax and curl at the edges as they lose moisture
      _q.setFromEuler(_e.set(-Math.PI / 2 + k * .35, b.ry, k * .5, 'YXZ'))
      ref.current?.setMatrixAt(i, _m.compose(_p.set(b.x, .66, b.z), _q, _s.set(b.s * (1 - k * .15), b.s * (1 - k * .1), b.s)))
      ref.current?.setColorAt(i, lerpPalette([[0, '#4e9a33'], [1, '#6c7a33']], k, _o))
    })
    if (ref.current) { ref.current.instanceMatrix.needsUpdate = true; if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true }
  })
  return (
    <group position-x={STATIONS[1]}>
      <mesh position={[0, .3, 0]}><cylinderGeometry args={[.12, .18, .6, 16]} /><meshStandardMaterial color="#6b4a2e" roughness={.8} /></mesh>
      <mesh geometry={tray} position={[0, .6, 0]} scale={[1, 1, .72]}><meshStandardMaterial map={bamboo} color="#d8b77a" roughness={1} side={THREE.DoubleSide} /></mesh>
      <instancedMesh ref={ref} args={[leafGeometry(), mat, spots.length]} />
    </group>
  )
}

// ---------- 3. Rolling & oxidising: a roller twists the leaves, which turn copper then brown ----------
function Roll({ progress }: { progress: MutableRefObject<number> }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const roller = useRef<THREE.Group>(null)
  const mat = useMemo(leafMat, [])
  const spots = useMemo(() => {
    const r = rng(37)
    return Array.from({ length: 130 }, () => ({ x: (r() - .5) * 2, z: (r() - .5) * 1, ry: r() * 6, s: .18 + r() * .04, d: r() }))
  }, [])
  useFrame(({ clock }) => {
    const p = progress.current
    const roll = smooth(.52, .62, p), ox = smooth(.6, .73, p)
    if (roller.current) {
      const sweep = Math.sin(clock.elapsedTime * 1.4) * .8
      roller.current.position.x = sweep
      roller.current.rotation.z = -sweep / .18
      roller.current.visible = p > .48 && p < .8
    }
    spots.forEach((b, i) => {
      const k = clamp(roll * 1.25 - b.d * .25, 0, 1)
      // rolled leaves become tight twisted curls
      _q.setFromEuler(_e.set(-Math.PI / 2 + k * 1.2, b.ry + k * 2, k * 1.5, 'YXZ'))
      ref.current?.setMatrixAt(i, _m.compose(_p.set(b.x, .62 + k * .03, b.z), _q, _s.set(b.s * (1 - k * .7), b.s * (1 - k * .35), b.s * (1 + k))))
      ref.current?.setColorAt(i, lerpPalette([[0, '#5f8a33'], [.45, '#9a6a2a'], [1, '#4a2a14']], clamp(ox * 1.2 - b.d * .2, 0, 1), _o))
    })
    if (ref.current) { ref.current.instanceMatrix.needsUpdate = true; if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true }
  })
  const wood = '#7a5432'
  return (
    <group position-x={STATIONS[2]}>
      {[[-1.1, -.55], [1.1, -.55], [-1.1, .55], [1.1, .55]].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, .28, z]}><boxGeometry args={[.08, .56, .08]} /><meshStandardMaterial color={wood} roughness={.8} /></mesh>
      ))}
      <mesh position={[0, .58, 0]}><boxGeometry args={[2.4, .06, 1.25]} /><meshStandardMaterial color="#a0794f" roughness={.7} /></mesh>
      <group ref={roller} position={[0, .8, 0]}>
        <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[.16, .16, 1.15, 32]} /><meshStandardMaterial color="#8a6a48" roughness={.6} /></mesh>
        {[-.62, .62].map((z) => <mesh key={z} position-z={z} rotation-x={Math.PI / 2}><cylinderGeometry args={[.03, .03, .2, 12]} /><meshStandardMaterial color="#3a2a1c" /></mesh>)}
      </group>
      <instancedMesh ref={ref} args={[leafGeometry(), mat, spots.length]} />
    </group>
  )
}

// ---------- 4. Drying & sorting: dark granules sift into a heap beside the tea tin ----------
function Dry({ progress }: { progress: MutableRefObject<number> }) {
  const pile = useRef<THREE.Mesh>(null)
  const pts = useRef<THREE.Points>(null)
  const N = 360
  const seeds = useMemo(() => { const r = rng(43); return Array.from({ length: N }, () => [r(), (r() - .5) * .5, (r() - .5) * .3] as const) }, [])
  const positions = useMemo(() => new Float32Array(N * 3), [])
  const granules = useMemo(() => {
    const c = document.createElement('canvas'); c.width = c.height = 256
    const g = c.getContext('2d')!, r = rng(5)
    g.fillStyle = '#1e120a'; g.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 7000; i++) { const v = 20 + r() * 50; g.fillStyle = `rgb(${v + 20},${v * .6},${v * .3})`; g.beginPath(); g.arc(r() * 256, r() * 256, 1 + r() * 1.6, 0, 7); g.fill() }
    return tex(c, [3, 3])
  }, [])
  const label = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256
    const g = c.getContext('2d')!
    g.fillStyle = '#2f5a3a'; g.fillRect(0, 0, 512, 256)
    g.strokeStyle = '#d8b46a'; g.lineWidth = 6; g.strokeRect(18, 18, 476, 220)
    g.fillStyle = '#f2e6c8'; g.textAlign = 'center'
    g.font = '600 70px "Playfair Display", serif'; g.fillText('Assam', 256, 128)
    g.font = '500 26px Inter, sans-serif'; g.fillText('ESTATE  ·  CTC TEA', 256, 182)
    return tex(c)
  }, [])
  const steel = useMemo(() => new THREE.MeshStandardMaterial({ color: '#cfd4da', metalness: 1, roughness: .25 }), [])
  // the heap grows upward from the bowl, so its base stays seated as it scales
  const pileGeo = useMemo(() => { const g = new THREE.ConeGeometry(.44, .42, 48, 1); g.translate(0, .21, 0); return g }, [])
  useFrame(({ clock }) => {
    const p = progress.current, t = clock.elapsedTime
    const amount = smooth(.77, .95, p)
    if (pile.current) pile.current.scale.set(.15 + amount * .85, .05 + amount * .95, .15 + amount * .85)
    if (pts.current) {
      pts.current.visible = p > .76 && p < .97
      seeds.forEach(([o, dx, dz], i) => {
        const k = (o + t * .8) % 1
        positions.set([-.5 + dx, 1.45 - k * (1.45 - .5 - amount * .25), .35 + dz], i * 3)
      })
      pts.current.geometry.attributes.position.needsUpdate = true
    }
  })
  return (
    <group position-x={STATIONS[3]}>
      {/* sieve the dried tea falls through */}
      <mesh position={[-.5, 1.5, .35]} rotation-x={Math.PI / 2} material={steel}><torusGeometry args={[.36, .025, 12, 48]} /></mesh>
      <mesh position={[-.5, 1.5, .35]} rotation-x={-Math.PI / 2}><circleGeometry args={[.35, 32]} /><meshStandardMaterial color="#9aa0a6" metalness={.8} roughness={.4} wireframe /></mesh>
      {/* bowl + heap of granules */}
      <mesh position={[-.5, .06, .35]} material={steel}><cylinderGeometry args={[.5, .38, .12, 48]} /></mesh>
      <mesh ref={pile} position={[-.5, .12, .35]} geometry={pileGeo}><meshStandardMaterial map={granules} roughness={1} /></mesh>
      <points ref={pts} visible={false}>
        <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
        <pointsMaterial color="#2a180c" size={.022} sizeAttenuation />
      </points>
      {/* tea tin */}
      <mesh position={[.65, .5, 0]}><cylinderGeometry args={[.36, .36, 1, 48]} /><meshStandardMaterial color="#2f5a3a" metalness={.5} roughness={.35} /></mesh>
      <mesh position={[.65, .5, 0]} rotation-y={Math.PI - .5}><cylinderGeometry args={[.362, .362, .5, 48, 1, true]} /><meshStandardMaterial map={label} metalness={.2} roughness={.5} /></mesh>
      <mesh position={[.65, 1.03, 0]}><cylinderGeometry args={[.38, .38, .08, 48]} /><meshStandardMaterial color="#d8b46a" metalness={1} roughness={.25} /></mesh>
    </group>
  )
}

export default function TeaOriginScene({ progress }: { progress: MutableRefObject<number> }) {
  useFrame(({ camera, size, clock }) => {
    const p = progress.current
    const fit = portraitFit(size.width, size.height)
    let x = STATIONS[0]
    BOUNDS.forEach((b, i) => { x += smooth(b - .07, b + .05, p) * (STATIONS[i + 1] - STATIONS[i]) })
    const sway = Math.sin(clock.elapsedTime * .3) * .12
    camera.position.set(x - .7 + sway, 2.1 + (fit - 1) * .6, 4.8 * fit)
    camera.lookAt(x + .3, 1 + (fit - 1) * .6, 0)
  })
  return (
    <>
      <Backdrop seed={33} />
      <fog attach="fog" args={['#3a281c', 13, 28]} />
      <StudioLights />
      <directionalLight position={[6, 7, 3]} intensity={1.1} color="#ffe9c0" />
      <Counter seed={51} size={[40, 14]} x={7} />
      {STATIONS.map((x) => <Shadows key={x} x={x} scale={4} />)}
      <Pluck progress={progress} />
      <Wither progress={progress} />
      <Roll progress={progress} />
      <Dry progress={progress} />
    </>
  )
}
