import { useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { GlassMaterial, Steam } from './Coffee'
import { Pitcher, streamGeo, useStreamMaterial } from './BrewScene'
import { Backdrop, Counter, Shadows, StudioLights, portraitFit } from './sceneKit'
import { smooth } from '../../stage'

const { lerp, clamp } = THREE.MathUtils
const v2 = (x: number, y: number) => new THREE.Vector2(x, y)

// Scroll phases of the chai (0..1 of the pinned section)
const P = { boil: [0, .22], spice: [.22, .46], milk: [.46, .72], pour: [.72, 1] } as const
const STOVE: [number, number, number] = [-.55, 0, 0]
const GLASS_X = .75

const CHAI: [number, string][] = [[0, '#b9c8cf'], [.3, '#9a4a12'], [.46, '#5a240a'], [.62, '#b98a5c'], [1, '#c49a6c']]
const _c = new THREE.Color(), _o = new THREE.Color()
function lerpPalette(stops: [number, string][], t: number, out: THREE.Color) {
  let i = 0
  while (i < stops.length - 2 && t > stops[i + 1][0]) i++
  const [a, ca] = stops[i], [b, cb] = stops[i + 1]
  return out.set(ca).lerp(_c.set(cb), clamp((t - a) / (b - a), 0, 1))
}
function rng(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
}

const STEEL = new THREE.MeshStandardMaterial({ color: '#dfe3e8', metalness: .95, roughness: .22, side: THREE.DoubleSide })
const IRON = new THREE.MeshStandardMaterial({ color: '#1c1c1e', metalness: .5, roughness: .5 })

// Gas burner with a flickering ring of blue flames.
function Stove({ on }: { on: MutableRefObject<number> }) {
  const flames = useRef<THREE.Group>(null)
  const glow = useRef<THREE.PointLight>(null)
  useFrame(({ clock }) => {
    const k = on.current, t = clock.elapsedTime
    if (glow.current) glow.current.intensity = 2 * k * (.85 + Math.sin(t * 20) * .15)
    flames.current?.children.forEach((f, i) => {
      f.visible = k > .02
      f.scale.set(1, (.7 + Math.sin(t * 18 + i * 1.7) * .25) * k, 1)
    })
  })
  return (
    <group position={STOVE}>
      <RoundedBox args={[1.5, .16, 1.15]} radius={.04} position={[0, .08, 0]} material={IRON} />
      <mesh position={[0, .18, 0]} rotation-x={Math.PI / 2} material={IRON}><torusGeometry args={[.2, .03, 10, 40]} /></mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[0, .2, 0]} rotation-y={(i * Math.PI) / 4} material={IRON}><boxGeometry args={[.9, .03, .05]} /></mesh>
      ))}
      <pointLight ref={glow} position={[0, .4, .3]} color="#5a8cff" intensity={2} distance={1.5} />
      <group ref={flames} position={[0, .2, 0]}>
        {Array.from({ length: 14 }, (_, i) => {
          const a = (i / 14) * Math.PI * 2
          return (
            <mesh key={i} position={[Math.cos(a) * .2, .04, Math.sin(a) * .2]}>
              <coneGeometry args={[.025, .1, 8]} />
              <meshStandardMaterial color="#2a5bff" emissive="#3d7bff" emissiveIntensity={2.5} transparent opacity={.85} toneMapped={false} />
            </mesh>
          )
        })}
      </group>
    </group>
  )
}

export default function TeaBrewScene({ progress }: { progress: MutableRefObject<number> }) {
  const flame = useRef(1)
  const pan = useRef<THREE.Group>(null)
  const surface = useRef<THREE.Mesh>(null)
  const bubbles = useRef<THREE.InstancedMesh>(null)
  const drops = useRef<THREE.Group>(null)
  const jug = useRef<THREE.Group>(null)
  const jugSpout = useRef<THREE.Object3D | null>(null)
  const milk = useRef<THREE.Mesh>(null)
  const pour = useRef<THREE.Mesh>(null)
  const pourLow = useRef<THREE.Mesh>(null)
  const glassLiquid = useRef<THREE.Mesh>(null)
  const froth = useRef<THREE.Mesh>(null)
  const panSteam = useRef<THREE.Group>(null)
  const cupSteam = useRef<THREE.Group>(null)

  // saucepan modelled with its pouring lip at the origin, so it tilts around the lip
  const panGeo = useMemo(() => {
    const g = new THREE.LatheGeometry([v2(0, -.3), v2(.42, -.3), v2(.48, -.26), v2(.5, 0), v2(.48, 0), v2(.46, -.25), v2(.41, -.28), v2(0, -.28)], 64)
    g.translate(-.5, 0, 0)
    return g
  }, [])
  const glassGeo = useMemo(() => new THREE.LatheGeometry([v2(0, 0), v2(.17, 0), v2(.19, .03), v2(.235, .6), v2(.225, .6), v2(.18, .05), v2(0, .04)], 48), [])
  const liquidGeo = useMemo(() => { const g = new THREE.CylinderGeometry(.22, .175, 1, 40); g.translate(0, .5, 0); return g }, [])
  // low env reflection so the liquid shows its true colour (amber tea, caramel chai)
  const surfMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#b9c8cf', roughness: .35, clearcoat: .3, envMapIntensity: .35 }), [])
  const glassMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#c49a6c', roughness: .4 }), [])
  const teaStream = useStreamMaterial('#a87648', '#e0bf94', .006)
  const milkStream = useStreamMaterial('#efe6d8', '#ffffff', .008)
  const sGeo = useMemo(() => streamGeo(.03), [])
  const bubbleSpots = useMemo(() => { const r = rng(7); return Array.from({ length: 40 }, () => { const a = r() * 6.28, d = Math.sqrt(r()) * .4; return [Math.cos(a) * d, Math.sin(a) * d, r()] }) }, [])
  const ingredients = useMemo(() => {
    const r = rng(19)
    const tea = Array.from({ length: 26 }, () => ({ kind: 'tea', x: (r() - .5) * .3, z: (r() - .5) * .3, t0: r() * .35 }))
    const ginger = Array.from({ length: 6 }, () => ({ kind: 'ginger', x: (r() - .5) * .35, z: (r() - .5) * .3, t0: .35 + r() * .25 }))
    const pods = Array.from({ length: 6 }, () => ({ kind: 'pod', x: (r() - .5) * .35, z: (r() - .5) * .3, t0: .55 + r() * .3 }))
    return [...tea, ...ginger, ...pods]
  }, [])
  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), q: new THREE.Quaternion(), m: new THREE.Matrix4(), s: new THREE.Vector3() }), [])

  // Points a hanging unit stream from `from` to `to`.
  const aim = (mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3) => {
    mesh.position.copy(from)
    tmp.q.setFromUnitVectors(tmp.up, tmp.s.copy(from).sub(to).normalize())
    mesh.quaternion.copy(tmp.q)
    mesh.scale.set(1, from.distanceTo(to), 1)
  }

  useFrame(({ camera, size, clock }) => {
    const p = progress.current, t = clock.elapsedTime
    const fit = portraitFit(size.width, size.height)

    // camera: gentle orbit around the stove, then turn toward the glass for the pour
    const toGlass = smooth(.7, .82, p)
    const orbit = lerp(-.3, .25, p)
    const dist = lerp(3.8, 3.1, smooth(.85, 1, p)) * fit
    const cx = lerp(-.25, GLASS_X * .7, toGlass)
    camera.position.set(cx + Math.sin(orbit) * dist, lerp(1.9, 1.6, p) + (fit - 1) * .6, Math.cos(orbit) * dist)
    camera.lookAt(cx, .6 + (fit - 1) * .6, 0)

    // heat stays on until the pour
    flame.current = 1 - smooth(.7, .74, p)
    const boil = smooth(.04, .18, p) * flame.current

    // the pan: on the burner, then lifted and tilted over the strainer
    const lift = smooth(P.pour[0] + .02, P.pour[0] + .1, p)
    const tilt = smooth(P.pour[0] + .08, P.pour[0] + .14, p) * (1 - smooth(.97, 1, p))
    if (pan.current) {
      pan.current.position.set(lerp(STOVE[0] + .5, GLASS_X - .1, lift), lerp(.52, 1.55, lift), 0)
      pan.current.rotation.z = -tilt * 1.05
    }

    // what is in the pan: water -> tea -> milky chai, level rises with milk and drops as it pours
    // position along the CHAI palette: tea steeps (0 -> .46), milk folds in (-> .62), it boils up (-> 1)
    let colorT = smooth(.24, .46, p) * .46
    if (p > .5) colorT = .46 + smooth(.5, .66, p) * .16
    if (p > .66) colorT = .62 + smooth(.66, .74, p) * .38
    lerpPalette(CHAI, colorT, _o)
    surfMat.color.copy(_o)
    surfMat.roughness = colorT > .55 ? .55 : .35
    const milkIn = smooth(P.milk[0] + .06, P.milk[1] - .04, p)
    const poured = smooth(P.pour[0] + .12, .97, p)
    const level = .12 + milkIn * .08 - poured * .14
    if (surface.current) {
      surface.current.position.set(-.5, -.3 + .02 + level, 0)
      surface.current.scale.setScalar(.41 + level * .25)
      surface.current.visible = tilt < .35
    }

    // rolling boil: bubbles swell and pop across the surface (a foamy rise once the milk is in)
    bubbleSpots.forEach(([x, z, o], i) => {
      const k = (o + t * (1.2 + boil * 2)) % 1
      const s = boil * (milkIn > .5 ? .05 : .03) * Math.sin(k * Math.PI)
      tmp.m.compose(tmp.a.set(-.5 + x, -.3 + .025 + level, z), tmp.q.identity(), tmp.b.setScalar(Math.max(s, .0001)))
      bubbles.current?.setMatrixAt(i, tmp.m)
    })
    if (bubbles.current) { bubbles.current.instanceMatrix.needsUpdate = true; bubbles.current.visible = tilt < .35 }

    // spices drop in: tea dust, then ginger, then crushed cardamom
    drops.current?.children.forEach((d, i) => {
      const ing = ingredients[i]
      const k = clamp((p - (P.spice[0] + .01 + ing.t0 * .2)) / .035, 0, 1)
      d.visible = k > 0 && k < 1
      d.position.set(STOVE[0] + ing.x, lerp(2.1, .25 + level, k * k), ing.z)
      d.rotation.set(t * 3 + i, t * 2 + i, 0)
    })

    // milk jug comes in from the right and pours into the pan
    const jIn = smooth(P.milk[0] - .02, P.milk[0] + .05, p) * (1 - smooth(P.milk[1] - .03, P.milk[1] + .02, p))
    const jTilt = smooth(P.milk[0] + .04, P.milk[0] + .09, p) * (1 - smooth(P.milk[1] - .07, P.milk[1] - .03, p))
    if (jug.current) {
      jug.current.visible = jIn > .01
      jug.current.position.set(lerp(2.4, STOVE[0] + .25, jIn), lerp(1.35, 1.05, jTilt), .15)
      jug.current.rotation.z = jTilt * .95
    }
    if (milk.current && jugSpout.current) {
      const on = jTilt > .6
      milk.current.visible = on
      if (on) {
        jugSpout.current.getWorldPosition(tmp.a)
        aim(milk.current, tmp.a, tmp.b.set(STOVE[0] + .05, .22 + level, .1))
      }
    }

    // straining: the chai streams through the strainer into the glass
    const pouring = tilt > .6 && poured < 1
    if (pour.current) {
      pour.current.visible = pouring
      if (pouring) aim(pour.current, tmp.a.set(GLASS_X - .1, 1.53, 0), tmp.b.set(GLASS_X, 1.04, 0))
    }
    const glassFill = poured * .52
    if (pourLow.current) {
      pourLow.current.visible = pouring
      if (pouring) aim(pourLow.current, tmp.a.set(GLASS_X, .98, 0), tmp.b.set(GLASS_X, .03 + glassFill, 0))
    }
    if (glassLiquid.current) {
      glassLiquid.current.visible = glassFill > .005
      glassLiquid.current.scale.y = Math.max(glassFill, .001)
    }
    if (froth.current) {
      froth.current.visible = glassFill > .05
      froth.current.position.y = .03 + glassFill + .002
      froth.current.scale.setScalar(.18 + glassFill * .08)
    }
    teaStream.uniforms.uTime.value = t
    milkStream.uniforms.uTime.value = t

    if (panSteam.current) { panSteam.current.visible = boil > .3 && lift < .5; panSteam.current.position.set(STOVE[0], 1.25, 0) }
    if (cupSteam.current) { const s = smooth(.9, 1, p); cupSteam.current.visible = s > .02; cupSteam.current.scale.setScalar(.8 * s) }
  })

  return (
    <>
      <Backdrop seed={41} />
      <fog attach="fog" args={['#3a281c', 11, 24]} />
      <StudioLights />
      <Counter seed={57} />
      <Shadows />
      <Stove on={flame} />

      <group ref={pan} position={[STOVE[0] + .5, .52, 0]}>
        <mesh geometry={panGeo} material={STEEL} />
        <mesh position={[-1.25, -.08, 0]} rotation-z={Math.PI / 2 - .2} material={IRON}><capsuleGeometry args={[.035, .55, 6, 12]} /></mesh>
        <mesh ref={surface} rotation-x={-Math.PI / 2} material={surfMat}><circleGeometry args={[1, 48]} /></mesh>
        <instancedMesh ref={bubbles} args={[undefined, undefined, 40]}>
          <sphereGeometry args={[1, 10, 8]} />
          <meshPhysicalMaterial color="#f3e7d6" roughness={.2} clearcoat={1} transparent opacity={.8} />
        </instancedMesh>
      </group>

      <group ref={drops}>
        {ingredients.map((g, i) => (
          <mesh key={i} visible={false}>
            {g.kind === 'tea' && <><icosahedronGeometry args={[.018, 0]} /><meshStandardMaterial color="#24140a" roughness={1} /></>}
            {g.kind === 'ginger' && <><boxGeometry args={[.07, .05, .06]} /><meshStandardMaterial color="#d8b46a" roughness={.7} /></>}
            {g.kind === 'pod' && <><sphereGeometry args={[.03, 12, 8]} /><meshStandardMaterial color="#7f9a4a" roughness={.6} /></>}
          </mesh>
        ))}
      </group>

      <group ref={jug} visible={false}><Pitcher spout={jugSpout} /></group>
      <mesh ref={milk} geometry={sGeo} material={milkStream} visible={false} />

      {/* strainer held over the glass */}
      <group position={[GLASS_X, 1.02, 0]}>
        <mesh rotation-x={Math.PI / 2} material={STEEL}><torusGeometry args={[.17, .015, 10, 40]} /></mesh>
        <mesh position-y={-.07} rotation-x={Math.PI}><coneGeometry args={[.165, .14, 24, 1, true]} /><meshStandardMaterial color="#9aa0a6" metalness={.8} roughness={.4} wireframe /></mesh>
        <mesh position={[.42, 0, 0]} rotation-z={Math.PI / 2} material={IRON}><capsuleGeometry args={[.02, .4, 4, 8]} /></mesh>
      </group>
      <mesh ref={pour} geometry={sGeo} material={teaStream} visible={false} />
      <mesh ref={pourLow} geometry={sGeo} material={teaStream} visible={false} scale={[.7, 1, .7]} />

      {/* cutting-chai glass */}
      <group position={[GLASS_X, 0, 0]}>
        <mesh geometry={glassGeo}><GlassMaterial opacity={.22} /></mesh>
        <mesh ref={glassLiquid} geometry={liquidGeo} material={glassMat} position-y={.03} />
        <mesh ref={froth} rotation-x={-Math.PI / 2}><circleGeometry args={[1, 40]} /><meshStandardMaterial color="#e2cfb0" roughness={.9} /></mesh>
        <group ref={cupSteam} position-y={1.05} visible={false}><Steam scale={[.6, 1, 1]} /></group>
      </group>
      <group ref={panSteam} visible={false}><Steam scale={[.9, 1.3, 1]} opacity={.7} /></group>
    </>
  )
}
