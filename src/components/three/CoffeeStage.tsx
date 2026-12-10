import { useMemo, useRef, useState, type ReactNode } from 'react'
import { useScrollFrame } from '../../scroll'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import { place } from '../../anchors'
import { smooth, stage } from '../../stage'
import { MAX_DPR, prefersReduced } from '../../data'
import DevStep from './DevStep'
import Warmup from './Warmup'
import { Bean, BeanField, CARAMEL, Droplet, IceCube, LatteGlass, MILK, Pedestal, Ribbon, SaucerCup, SoftShadow } from './Coffee'

const { lerp, damp } = THREE.MathUtils

function rng(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
}

// Keeps a group glued to a DOM anchor; children are authored in units of the anchor's height.
function Follow({ id, children, tilt = 0 }: { id: string; children: ReactNode; tilt?: number }) {
  const g = useRef<THREE.Group>(null)
  const { camera, size } = useThree()
  useFrame(() => {
    const p = place(id, camera as THREE.PerspectiveCamera, size.width, size.height)
    if (!g.current) return
    g.current.visible = p.ok
    if (!p.ok) return
    g.current.position.set(p.x, p.y, 0)
    g.current.scale.setScalar(p.h)
    g.current.rotation.x = tilt
  })
  return <group ref={g}>{children}</group>
}

// The glass latte flies between three anchors as the page scrolls (hero -> story -> luxury).
function TravellingLatte() {
  const g = useRef<THREE.Group>(null)
  const spin = useRef<THREE.Group>(null)
  const { camera, size } = useThree()
  useFrame(({ clock }, dt) => {
    const cam = camera as THREE.PerspectiveCamera
    const A = place('cup-hero', cam, size.width, size.height)
    const B = place('cup-story', cam, size.width, size.height)
    const L = place('lux-stage', cam, size.width, size.height)
    if (!g.current || !spin.current || !A.ok && !B.ok && !L.ok) { if (g.current) g.current.visible = false; return }
    g.current.visible = true
    // Hand-off timing: start when the next anchor enters the bottom of the screen, land as it nears centre.
    const kB = smooth(1.05, .55, B.cy)
    const kC = smooth(1.15, .66, L.cy)
    const C = { x: L.x, y: L.y - L.h * .02, h: L.h * .34 }
    const x = lerp(lerp(A.x, B.x, kB), C.x, kC)
    const y = lerp(lerp(A.y, B.y, kB), C.y, kC)
    const h = lerp(lerp(A.h, B.h, kB), C.h, kC)
    g.current.position.set(x, y, 0)
    g.current.scale.setScalar(h)
    const flight = Math.sin(kB * Math.PI) + Math.sin(kC * Math.PI)
    g.current.rotation.z = flight * -.18
    g.current.rotation.x = .26 + flight * .15
    if (!prefersReduced) spin.current.rotation.y = damp(spin.current.rotation.y, -.4 + flight * 1.4 + Math.sin(clock.elapsedTime * .4) * .08, 4, dt)
  })
  return (
    <group ref={g}>
      <SoftShadow position={[0, -.5, 0]} w={1.1} d={.35} opacity={.5} />
      <group ref={spin}><LatteGlass /></group>
    </group>
  )
}

function FloatBean({ id, phase = 0 }: { id: string; phase?: number }) {
  const m = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (!m.current || prefersReduced) return
    const t = clock.elapsedTime + phase
    m.current.rotation.set(t * .5, t * .7, t * .3)
    m.current.position.y = Math.sin(t * 1.3) * .08
  })
  return <Follow id={id}><Bean ref={m} scale={.5} /></Follow>
}

// Pedestal, gold ribbons, milk splash, falling ice and floating beans of the Luxury hero.
function LuxuryRig() {
  const ice = useRef<THREE.Group>(null)
  const beans = useRef<THREE.Group>(null)
  const splash = useRef<THREE.Group>(null)
  const data = useMemo(() => {
    const r = rng(42)
    const cubes = [[-.42, .36], [.5, .36], [-.38, -.24], [.46, -.12], [-.72, -.18], [.3, -.34], [.2, .5], [-.18, .52]].map(([x, y], i) => ({
      x, y, z: (r() - .5) * .4, s: .09 + r() * .05, t0: .05 + i * .1, rx: r() * 6, ry: r() * 6
    }))
    const floating = [[-.95, -.38, .3, .09], [-.78, -.46, .45, .1], [-.5, .2, .1, .035], [.42, .2, .1, .03], [.75, .38, -.1, .03], [-.3, -.15, .25, .035], [.85, -.4, .2, .05], [.2, -.22, .3, .03]]
    const drops = Array.from({ length: 9 }, () => [.14 + r() * .16, .14 + r() * .24, (r() - .5) * .12, .004 + r() * .007])
    return { cubes, floating, drops }
  }, [])
  const caramelRing = useMemo(() => Array.from({ length: 13 }, (_, i) => {
    const a = (i / 12) * Math.PI * 1.7 - .4
    return [Math.cos(a) * .2, -.19 + Math.sin(i * 1.7) * .02 + i * .004, Math.sin(a) * .2]
  }), [])

  useFrame(({ clock }) => {
    const p = stage.lux, t = clock.elapsedTime
    ice.current?.children.forEach((c, i) => {
      const d = data.cubes[i]
      const k = smooth(d.t0, d.t0 + .25, p)
      c.position.set(d.x, lerp(d.y + 1.1, d.y, 1 - Math.pow(1 - k, 3)) + Math.sin(t + i) * .01, d.z)
      c.rotation.set(d.rx + (1 - k) * 3, d.ry + t * .1, 0)
      c.scale.setScalar(d.s * (k > 0 ? 1 : 0))
    })
    if (beans.current && !prefersReduced) beans.current.children.forEach((b, i) => {
      b.rotation.set(t * .3 + i, t * .4 + i * 2, 0)
      b.position.y = data.floating[i][1] + Math.sin(t * .8 + i) * .015
    })
    if (splash.current) splash.current.scale.setScalar(lerp(.85, 1.05, smooth(0, .6, p)))
  })

  return (
    <group>
      <group position-y={-.2} scale={.3}><Pedestal /></group>
      {/* routed around the copy: above the left headline, behind the cup, under the right column */}
      <Ribbon points={[[-1.5, .66, -.6], [-.75, .5, -.5], [-.15, .12, -.7], [.55, -.22, -.5], [1.5, -.12, -.6]]} width={.04} twist={.3} />
      <Ribbon points={[[-1.4, -.36, -.1], [-.55, -.27, .25], [.25, -.34, .3], [1.4, -.2, -.1]]} width={.05} twist={.22} />
      <Ribbon points={[[-.62, .62, -.5], [-.42, .42, -.35], [-.3, .2, -.3]]} width={.025} twist={.12} />
      <group ref={splash}>
        <Ribbon points={[[-.16, -.08, -.12], [.06, 0, -.17], [.22, .12, -.08], [.27, .28, .02], [.24, .4, .04]]} width={(t) => .1 * (1 - t) + .012} twist={.1} material={MILK} />
        <Ribbon points={caramelRing} width={(t) => .05 * Math.sin(t * Math.PI) + .01} twist={.05} material={CARAMEL} />
        {data.drops.map(([x, y, z, s], i) => <Droplet key={i} position={[x, y, z]} scale={[s, s * 1.4, s]} />)}
      </group>
      <group ref={beans}>
        {data.floating.map(([x, y, z, s], i) => <Bean key={i} position={[x, y, z]} scale={s} />)}
      </group>
      <group ref={ice}>
        {data.cubes.map((_, i) => <IceCube key={i} />)}
      </group>
    </group>
  )
}

export function heroBeans() {
  const r = rng(7)
  return Array.from({ length: 18 }, () => [(r() - .5) * 4.6, 0, (r() - .5) * 1.2, Math.PI / 2 + (r() - .5) * .5, r() * 6, (r() - .5) * .6, .2 + r() * .06])
}

function Scene() {
  const { gl } = useThree()
  const hb = useMemo(heroBeans, [])
  useFrame(() => { gl.domElement.style.opacity = String(smooth(.35, 1, stage.reveal)) })
  return (
    <>
      <ambientLight intensity={.5} color="#ffe9d2" />
      <directionalLight position={[-4, 6, 6]} intensity={2.2} color="#fff1dc" />
      <directionalLight position={[5, 2, -3]} intensity={1} color="#ffcf9a" />
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={4} color="#fff3e2" position={[0, 5, 3]} scale={[10, 2, 1]} rotation-x={Math.PI / 2.5} />
        <Lightformer form="rect" intensity={2.5} color="#ffd9a8" position={[-6, 1, 2]} scale={[2, 8, 1]} rotation-y={Math.PI / 2} />
        <Lightformer form="rect" intensity={2} color="#ffffff" position={[6, 2, 1]} scale={[2, 6, 1]} rotation-y={-Math.PI / 2} />
        <Lightformer form="ring" intensity={2} color="#ffe2b8" position={[0, 0, 8]} scale={4} />
      </Environment>
      <Follow id="saucer-hero" tilt={.3}>
        <SoftShadow position={[0, -.42, 0]} w={1.9} d={.5} opacity={.45} />
        <SaucerCup />
      </Follow>
      <Follow id="beans-hero" tilt={.55}><BeanField items={hb} /></Follow>
      <TravellingLatte />
      <FloatBean id="bean-s1" />
      <FloatBean id="bean-s2" phase={2} />
      <FloatBean id="bean-s3" phase={4} />
      <Follow id="lux-stage" tilt={.12}><LuxuryRig /></Follow>
    </>
  )
}

export default function CoffeeStage() {
  // Only render while something of ours can be on screen: after the intro reveal starts and
  // before the first opaque story section (origin) has slid over the viewport.
  const [active, setActive] = useState(false)
  const [warm, setWarm] = useState(false) // compiled at load, long before the hero needs it
  useScrollFrame(() => {
    const cover = document.getElementById('origin')
    setActive(stage.reveal > .3 && (!cover || cover.getBoundingClientRect().top > 0))
  })
  return (
    <div className="fixed inset-0 z-10 pointer-events-none" aria-hidden>
      <Canvas frameloop={warm && active ? 'always' : 'never'} camera={{ position: [0, 0, 10], fov: 30 }} dpr={[1, MAX_DPR]} gl={{ alpha: true, antialias: true }} onCreated={({ gl }) => { gl.domElement.style.opacity = '0' }}>
        <Scene />
        <Warmup onReady={() => setWarm(true)} />
        {import.meta.env.DEV && <DevStep />}
      </Canvas>
    </div>
  )
}
