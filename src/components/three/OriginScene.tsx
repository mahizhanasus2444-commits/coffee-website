import { useLayoutEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { GlassMaterial, Steam } from './Coffee'
import { beanGeometry } from '../../three/geometry'
import { burlap } from '../../art'
import { Backdrop, Counter, Shadows, StudioLights, portraitFit, tex } from './sceneKit'
import { smooth } from '../../stage'

const { lerp, clamp } = THREE.MathUtils
const v2 = (x: number, y: number) => new THREE.Vector2(x, y)

// One long table, four stations; the camera travels along x as the story scrolls.
export const STATIONS = [0, 4.6, 9.2, 13.8]
const BOUNDS = [.25, .5, .75] // scroll points where the camera moves to the next station

function rng(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
}

// Instanced beans whose per-instance colour can be animated.
function useInstances(count: number) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: .45, clearcoat: .4, clearcoatRoughness: .5 }), [])
  return { ref, mat, count }
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _o = new THREE.Color()

function lerpPalette(stops: [number, string][], t: number, out: THREE.Color) {
  let i = 0
  while (i < stops.length - 2 && t > stops[i + 1][0]) i++
  const [a, ca] = stops[i], [b, cb] = stops[i + 1]
  return out.set(ca).lerp(_c.set(cb), clamp((t - a) / (b - a), 0, 1))
}

// ---------- 1. Harvest: a coffee branch whose cherries ripen and drop into a basket ----------
function Harvest({ progress }: { progress: MutableRefObject<number> }) {
  const { branch, stem, leaves, cherries } = useMemo(() => {
    const r = rng(3)
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-1.6, 2.3, -.4), new THREE.Vector3(-.6, 2.05, -.1), new THREE.Vector3(.4, 1.95, .05), new THREE.Vector3(1.5, 2.15, -.2)])
    const branch = new THREE.TubeGeometry(curve, 64, .045, 10, false)
    // the main stem it hangs from, rising out of frame
    const stem = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-.75, 2.08, -.12), new THREE.Vector3(-.95, 2.9, -.35), new THREE.Vector3(-1.05, 4.2, -.6)]), 32, .07, 10, false)
    const leaves = Array.from({ length: 14 }, (_, i) => {
      const t = .05 + (i / 14) * .9, p = curve.getPointAt(t)
      const side = i % 2 ? 1 : -1
      return { p: [p.x, p.y, p.z] as [number, number, number], rot: [side * (.5 + r() * .5), r() * 6, side * (1 + r() * .6)] as [number, number, number], s: .32 + r() * .14 }
    })
    const cherries: { from: THREE.Vector3; to: THREE.Vector3; t0: number; s: number }[] = []
    ;[.2, .45, .7, .88].forEach((t, k) => {
      const p = curve.getPointAt(t)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        const from = new THREE.Vector3(p.x + Math.cos(a) * .09, p.y - .08 - (i % 3) * .05, p.z + Math.sin(a) * .09)
        const pa = r() * 6.28, pd = Math.sqrt(r()) * .32
        const to = new THREE.Vector3(.1 + Math.cos(pa) * pd, .32 + r() * .12, .4 + Math.sin(pa) * pd)
        cherries.push({ from, to, t0: k * .25 + r() * .2, s: .065 + r() * .015 })
      }
    })
    return { branch, stem, leaves, cherries }
  }, [])
  const leafGeo = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(0, 0); s.bezierCurveTo(.25, .15, .35, .55, 0, 1); s.bezierCurveTo(-.35, .55, -.25, .15, 0, 0)
    return new THREE.ShapeGeometry(s, 16)
  }, [])
  const basketGeo = useMemo(() => new THREE.LatheGeometry([v2(0, 0), v2(.42, 0), v2(.55, .1), v2(.62, .38), v2(.58, .4), v2(.5, .12), v2(0, .06)], 48), [])
  const weave = useMemo(() => tex(burlap(512), [4, 1]), [])
  const { ref, mat, count } = useInstances(32)

  useFrame(() => {
    const p = progress.current
    const ripen = smooth(0, .09, p)
    cherries.forEach((c, i) => {
      const k = smooth(.08 + c.t0 * .12, .12 + c.t0 * .12, p) // picked into the basket
      _p.lerpVectors(c.from, c.to, k)
      _p.y += Math.sin(k * Math.PI) * .35 // a little arc on the way down
      _m.compose(_p, _q.identity(), _s.setScalar(c.s))
      ref.current?.setMatrixAt(i, _m)
      ref.current?.setColorAt(i, lerpPalette([[0, '#6f8f2c'], [.5, '#c9a227'], [1, '#b0142a']], ripen, _o))
    })
    if (ref.current) { ref.current.instanceMatrix.needsUpdate = true; if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true }
  })

  return (
    <group position-x={STATIONS[0]}>
      <mesh geometry={branch}><meshStandardMaterial color="#5b4030" roughness={.9} /></mesh>
      <mesh geometry={stem}><meshStandardMaterial color="#4f3728" roughness={.9} /></mesh>
      {leaves.map((l, i) => (
        <mesh key={i} geometry={leafGeo} position={l.p} rotation={l.rot} scale={l.s}>
          <meshPhysicalMaterial color="#2f6b2a" roughness={.4} clearcoat={.6} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <instancedMesh ref={ref} args={[undefined, mat, count]}>
        <sphereGeometry args={[1, 24, 16]} />
      </instancedMesh>
      <mesh geometry={basketGeo} position={[.1, 0, .4]}><meshStandardMaterial map={weave} color="#b38a5a" roughness={1} side={THREE.DoubleSide} /></mesh>
    </group>
  )
}

// ---------- 2. Process & dry: cherries become green beans drying on a raised bed ----------
function Dry({ progress }: { progress: MutableRefObject<number> }) {
  const geo = beanGeometry()
  const { ref, mat, count } = useInstances(140)
  const spots = useMemo(() => {
    const r = rng(17)
    return Array.from({ length: count }, () => ({ x: (r() - .5) * 2.1, z: (r() - .5) * 1.1, ry: r() * 6, rz: (r() - .5) * .4, s: .07 + r() * .01, d: r() }))
  }, [count])
  useLayoutEffect(() => {
    spots.forEach((b, i) => {
      _m.compose(_p.set(b.x, .66, b.z), _q.setFromEuler(_e.set(Math.PI / 2, b.ry, b.rz)), _s.setScalar(b.s))
      ref.current!.setMatrixAt(i, _m)
    })
    ref.current!.instanceMatrix.needsUpdate = true
  }, [spots, ref])
  useFrame(() => {
    const p = progress.current
    const t = smooth(.27, .48, p)
    spots.forEach((b, i) => {
      // pulped red cherry -> wet parchment -> pale dried green bean, spreading across the bed
      ref.current?.setColorAt(i, lerpPalette([[0, '#8a2232'], [.45, '#c8b48a'], [1, '#a7ad7c']], clamp(t * 1.25 - b.d * .25, 0, 1), _o))
    })
    if (ref.current?.instanceColor) ref.current.instanceColor.needsUpdate = true
  })
  const wood = '#6b4a2e'
  return (
    <group position-x={STATIONS[1]}>
      {/* raised drying bed */}
      {[[-1.15, -.6], [1.15, -.6], [-1.15, .6], [1.15, .6]].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, .3, z]}><boxGeometry args={[.07, .6, .07]} /><meshStandardMaterial color={wood} roughness={.8} /></mesh>
      ))}
      <mesh position={[0, .6, 0]}><boxGeometry args={[2.4, .05, 1.3]} /><meshStandardMaterial color="#d9cdb5" roughness={1} /></mesh>
      {[-.66, .66].map((z) => <mesh key={z} position={[0, .64, z]}><boxGeometry args={[2.4, .1, .05]} /><meshStandardMaterial color={wood} roughness={.8} /></mesh>)}
      {[-1.2, 1.2].map((x) => <mesh key={x} position={[x, .64, 0]}><boxGeometry args={[.05, .1, 1.35]} /><meshStandardMaterial color={wood} roughness={.8} /></mesh>)}
      <instancedMesh ref={ref} args={[geo, mat, count]} />
    </group>
  )
}

// ---------- 3. Roast: a drum roaster; beans in the cooling tray turn green -> brown ----------
const ROAST: [number, string][] = [[0, '#8f9a6a'], [.25, '#c9b26a'], [.5, '#a8743f'], [.75, '#6a3f22'], [1, '#3a2012']]
function Roast({ progress }: { progress: MutableRefObject<number> }) {
  const drum = useRef<THREE.Group>(null)
  const arm = useRef<THREE.Group>(null)
  const glow = useRef<THREE.MeshStandardMaterial>(null)
  const smoke = useRef<THREE.Group>(null)
  const geo = beanGeometry()
  const { ref, mat, count } = useInstances(110)
  const spots = useMemo(() => {
    const r = rng(29)
    return Array.from({ length: count }, () => { const a = r() * 6.28, d = Math.sqrt(r()) * .62; return { a, d, ry: r() * 6, s: .06 + r() * .01 } })
  }, [count])
  const tray = useMemo(() => new THREE.LatheGeometry([v2(0, 0), v2(.72, 0), v2(.75, .1), v2(.73, .1), v2(.7, .02), v2(0, .02)], 64), [])
  const copper = useMemo(() => new THREE.MeshStandardMaterial({ color: '#c47a45', metalness: 1, roughness: .28 }), [])
  const iron = useMemo(() => new THREE.MeshStandardMaterial({ color: '#1d1d1f', metalness: .6, roughness: .45 }), [])
  const steel = useMemo(() => new THREE.MeshStandardMaterial({ color: '#cfd4da', metalness: 1, roughness: .25 }), [])

  useFrame(({ clock }, dt) => {
    const p = progress.current
    const t = smooth(.52, .73, p)
    if (drum.current) drum.current.rotation.x += dt * .8
    if (arm.current) arm.current.rotation.y = clock.elapsedTime * .6
    if (glow.current) glow.current.emissiveIntensity = 1.4 + Math.sin(clock.elapsedTime * 3) * .25
    if (smoke.current) smoke.current.visible = p > .48 && p < .8
    spots.forEach((b, i) => {
      const a = b.a + clock.elapsedTime * .25 * (1 - b.d) // beans drift round as the arm stirs
      _m.compose(_p.set(Math.cos(a) * b.d, .62, .9 + Math.sin(a) * b.d * .55), _q.setFromEuler(_e.set(Math.PI / 2, b.ry + a, 0)), _s.setScalar(b.s))
      ref.current?.setMatrixAt(i, _m)
      ref.current?.setColorAt(i, lerpPalette(ROAST, t, _o))
    })
    if (ref.current) { ref.current.instanceMatrix.needsUpdate = true; if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true }
  })

  return (
    <group position-x={STATIONS[2]}>
      {/* stand */}
      <RoundedBox args={[1.6, .9, 1]} radius={.06} position={[0, .45, -.55]} material={iron} />
      {/* rotating drum */}
      <group position={[0, 1.35, -.55]} rotation-z={Math.PI / 2}>
        <group ref={drum}>
          <mesh material={iron}><cylinderGeometry args={[.55, .55, 1.3, 48]} /></mesh>
          {[-.5, 0, .5].map((y) => <mesh key={y} position-y={y} rotation-x={Math.PI / 2} material={copper}><torusGeometry args={[.56, .03, 12, 64]} /></mesh>)}
        </group>
      </group>
      {/* front face with glowing window */}
      <mesh position={[0, 1.35, .13]} rotation-x={Math.PI / 2} material={copper}><cylinderGeometry args={[.5, .5, .08, 48]} /></mesh>
      <mesh position={[0, 1.35, .18]}>
        <circleGeometry args={[.22, 48]} />
        <meshStandardMaterial ref={glow} color="#3a1406" emissive="#ff7a2a" emissiveIntensity={1.4} />
      </mesh>
      {/* hopper + chimney */}
      <mesh position={[.15, 2.1, -.55]} rotation-x={Math.PI} material={steel}><coneGeometry args={[.34, .55, 32, 1, true]} /></mesh>
      <mesh position={[-.55, 2.3, -.75]} material={iron}><cylinderGeometry args={[.09, .09, 1.1, 24]} /></mesh>
      <group ref={smoke} position={[-.55, 3.25, -.75]}><Steam scale={[.9, 1.6, 1]} opacity={.55} /></group>
      {/* cooling tray with stirring arm */}
      <mesh position={[0, .55, .9]} scale={[1, 1, .55]} geometry={tray} material={steel} />
      <group ref={arm} position={[0, .7, .9]} scale={[1, 1, .55]}>
        <mesh position={[.3, 0, 0]} rotation-z={Math.PI / 2} material={steel}><cylinderGeometry args={[.02, .02, .62, 12]} /></mesh>
      </group>
      <mesh position={[0, .3, .9]} material={iron}><cylinderGeometry args={[.08, .12, .5, 16]} /></mesh>
      <instancedMesh ref={ref} args={[geo, mat, count]} />
    </group>
  )
}

// ---------- 4. Grind: roasted beans fall through a burr grinder into a mound of powder ----------
function Grind({ progress }: { progress: MutableRefObject<number> }) {
  const pile = useRef<THREE.Mesh>(null)
  const pts = useRef<THREE.Points>(null)
  const hopperBeans = useRef<THREE.InstancedMesh>(null)
  const geo = beanGeometry()
  const beanMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#3a2012', roughness: .35, clearcoat: .6 }), [])
  const N = 420
  const seeds = useMemo(() => { const r = rng(41); return Array.from({ length: N }, () => [r(), (r() - .5) * .07, (r() - .5) * .07] as const) }, [])
  const positions = useMemo(() => new Float32Array(N * 3), [])
  const hopperSpots = useMemo(() => {
    const r = rng(43)
    return Array.from({ length: 70 }, () => { const y = r() * .36, rad = .1 + y * .5; const a = r() * 6.28, d = Math.sqrt(r()) * rad; return [Math.cos(a) * d, 1.66 + y, Math.sin(a) * d, r() * 6] })
  }, [])
  useLayoutEffect(() => {
    hopperSpots.forEach(([x, y, z, rr], i) => {
      _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rr, rr * 2, 0)), _s.setScalar(.055))
      hopperBeans.current!.setMatrixAt(i, _m)
    })
    hopperBeans.current!.instanceMatrix.needsUpdate = true
  }, [hopperSpots])
  const powderTex = useMemo(() => {
    const c = document.createElement('canvas'); c.width = c.height = 256
    const g = c.getContext('2d')!, r = rng(5)
    g.fillStyle = '#3d2314'; g.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 9000; i++) { const v = 30 + r() * 60; g.fillStyle = `rgb(${v + 25},${v * .6},${v * .35})`; g.fillRect(r() * 256, r() * 256, 1.5, 1.5) }
    return tex(c, [3, 3])
  }, [])
  const steel = useMemo(() => new THREE.MeshStandardMaterial({ color: '#d4d8dd', metalness: 1, roughness: .22 }), [])
  const black = useMemo(() => new THREE.MeshStandardMaterial({ color: '#181818', roughness: .5, metalness: .3 }), [])
  const dish = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2a2a2c', roughness: .35, metalness: .7 }), [])

  useFrame(({ clock }) => {
    const p = progress.current, t = clock.elapsedTime
    const on = p > .77 && p < .97
    const amount = smooth(.77, .96, p)
    if (pile.current) pile.current.scale.set(.1 + amount * .9, .05 + amount * .95, .1 + amount * .9)
    if (pts.current) {
      pts.current.visible = on
      seeds.forEach(([o, dx, dz], i) => {
        const k = (o + t * .9) % 1
        positions.set([dx * (1 + k * 2), 1.02 - k * (1.02 - .36 - amount * .22), .6 + dz * (1 + k * 2)], i * 3)
      })
      pts.current.geometry.attributes.position.needsUpdate = true
    }
    if (hopperBeans.current) hopperBeans.current.count = Math.max(4, Math.round(70 * (1 - amount * .85)))
  })

  return (
    <group position-x={STATIONS[3]}>
      {/* grinder body */}
      <RoundedBox args={[.7, .9, .7]} radius={.08} position={[0, .45, -.1]} material={black} />
      <mesh position={[0, 1.2, -.1]} material={steel}><cylinderGeometry args={[.3, .34, .6, 48]} /></mesh>
      <mesh position={[0, 1.55, -.1]} material={black}><cylinderGeometry args={[.32, .3, .1, 48]} /></mesh>
      {/* glass hopper full of roasted beans */}
      <mesh position={[0, 1.85, -.1]}>
        <cylinderGeometry args={[.33, .14, .5, 48, 1, true]} />
        <GlassMaterial opacity={.16} />
      </mesh>
      <group position-z={-.1}><instancedMesh ref={hopperBeans} args={[geo, beanMat, 70]} /></group>
      {/* chute */}
      <mesh position={[0, 1.12, .38]} rotation-x={.5} material={steel}><boxGeometry args={[.12, .06, .42]} /></mesh>
      {/* catch dish and growing powder mound, standing clear in front of the body */}
      <mesh position={[0, .3, .6]} material={dish}><cylinderGeometry args={[.36, .3, .06, 48]} /></mesh>
      <mesh ref={pile} position={[0, .36, .6]}>
        <coneGeometry args={[.33, .36, 48, 4]} />
        <meshStandardMaterial map={powderTex} roughness={1} />
      </mesh>
      <points ref={pts} visible={false}>
        <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
        <pointsMaterial color="#4a2a16" size={.018} sizeAttenuation />
      </points>
      {/* scoop of finished powder */}
      <group position={[.75, .06, .5]} rotation-y={-.6}>
        <mesh material={steel}><sphereGeometry args={[.14, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /></mesh>
        <mesh position={[.3, .02, 0]} rotation-z={Math.PI / 2} material={steel}><cylinderGeometry args={[.015, .015, .35, 8]} /></mesh>
      </group>
    </group>
  )
}

export default function OriginScene({ progress }: { progress: MutableRefObject<number> }) {
  useFrame(({ camera, size, clock }) => {
    const p = progress.current
    const fit = portraitFit(size.width, size.height)
    let x = STATIONS[0]
    BOUNDS.forEach((b, i) => { x += smooth(b - .07, b + .05, p) * (STATIONS[i + 1] - STATIONS[i]) })
    const sway = Math.sin(clock.elapsedTime * .3) * .12
    camera.position.set(x - .9 + sway, 2.05 + (fit - 1) * .6, 5 * fit)
    camera.lookAt(x + .1, 1.3 + (fit - 1) * .6, 0)
  })
  return (
    <>
      <Backdrop seed={21} />
      <fog attach="fog" args={['#3a281c', 13, 28]} />
      <StudioLights />
      <directionalLight position={[6, 7, 3]} intensity={1.2} color="#ffd9a8" />
      <Counter seed={37} size={[40, 14]} x={7} />
      {STATIONS.map((x) => <Shadows key={x} x={x} scale={4} frames={40} />)}
      <Harvest progress={progress} />
      <Dry progress={progress} />
      <Roast progress={progress} />
      <Grind progress={progress} />
    </>
  )
}
