import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { PresentationControls } from '@react-three/drei'
import * as THREE from 'three'
import { Glass } from './BrewScene'
import { IceCube, Steam } from './Coffee'
import { Backdrop, Counter, Shadows, StudioLights } from './sceneKit'
import type { Drink } from '../../data'
import type { JuiceProps, Kind, MenuItem, NoodleProps, SandwichProps } from '../../menu'
import Juice from './dishes/Juice'
import { MakeProvider, seg, useMake } from './dishes/kitchen'
import Sandwich from './dishes/Sandwich'
import Noodles from './dishes/Noodles'
import { Cake, Croissant, Donut, Muffin, Puff } from './dishes/Bakery'
import { GulabJamun, Jalebi, KajuKatli, Ladoo, Rasmalai } from './dishes/Sweets'

const { damp } = THREE.MathUtils
const BASE = -.42, SLOTS = 5

// A glass whose stacked layers animate to the selected drink's recipe.
function Layers({ drink }: { drink: Drink }) {
  const slots = useRef<(THREE.Mesh | null)[]>([])
  const cap = useRef<THREE.Mesh>(null)
  const ice = useRef<THREE.Group>(null)
  const steam = useRef<THREE.Group>(null)
  const geo = useMemo(() => {
    const g = new THREE.CylinderGeometry(.352, .33, 1, 64, 1)
    g.translate(0, .5, 0) // base at y = 0 so scaling grows it upward
    return g
  }, [])
  const mats = useMemo(() => Array.from({ length: SLOTS }, () => new THREE.MeshPhysicalMaterial({ color: '#2a1208', roughness: .45, clearcoat: .3 })), [])
  const target = useMemo(() => new THREE.Color(), [])
  const capMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#f6efe4', roughness: .7 }), [])

  useFrame(({ clock }, dt) => {
    let y = BASE
    for (let i = 0; i < SLOTS; i++) {
      const m = slots.current[i]
      if (!m) continue
      const l = drink.layers[i]
      const h = damp(m.scale.y, l ? l.h : .0001, 5, dt)
      m.scale.y = Math.max(h, .0001)
      m.position.y = y
      m.visible = h > .002
      if (l) mats[i].color.lerp(target.set(l.color), 1 - Math.exp(-6 * dt))
      y += h
    }
    // soft dome on top of foam / cream drinks
    const top = drink.layers[drink.layers.length - 1]
    const domed = /foam|cream|froth/i.test(top.name)
    if (cap.current) {
      cap.current.position.y = y
      cap.current.scale.y = damp(cap.current.scale.y, domed ? .08 : .001, 5, dt)
      capMat.color.lerp(target.set(top.color), 1 - Math.exp(-6 * dt))
    }
    ice.current?.children.forEach((c, i) => {
      const s = damp(c.scale.x, drink.ice ? .14 : 0, 6, dt)
      c.scale.setScalar(s)
      c.visible = s > .005
      // float at the surface so the cubes poke out of the opaque liquid
      c.position.y = y + .01 - (i % 2) * .05 + Math.sin(clock.elapsedTime + i) * .01
    })
    if (steam.current) {
      const s = damp(steam.current.scale.x, drink.hot ? 1 : 0, 4, dt)
      steam.current.scale.setScalar(s)
      steam.current.visible = s > .02
      steam.current.position.y = y + .75
    }
  })

  return (
    <group>
      {Array.from({ length: SLOTS }, (_, i) => (
        <mesh key={i} ref={(m) => { slots.current[i] = m }} geometry={geo} material={mats[i]} scale-y={.0001} />
      ))}
      <mesh ref={cap} material={capMat} scale={[1, .001, 1]}>
        <sphereGeometry args={[.352, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <group ref={ice}>
        {[[-.12, .1], [.13, -.08], [.02, .14], [-.1, -.12]].map(([x, z], i) => <IceCube key={i} position={[x, 0, z]} rotation={[i, i * 2, 0]} scale={0} />)}
      </group>
      <group ref={steam}><Steam scale={[.8, 1.2, 1]} /></group>
    </group>
  )
}

// The 3D model for any menu item. Keyed by item id so each selection rebuilds (and re-assembles) it.
function Dish({ item }: { item: MenuItem }) {
  switch (item.kind) {
    case 'glass': return <group position-y={.5}><Glass /><Layers drink={item.drink!} /></group>
    case 'juice': return <Juice p={item.props as JuiceProps} />
    case 'sandwich': return <Sandwich p={item.props as SandwichProps} />
    case 'noodles': return <Noodles p={item.props as NoodleProps} />
    case 'croissant': return <Croissant />
    case 'muffin': return <Muffin />
    case 'donut': return <Donut />
    case 'puff': return <Puff />
    case 'cake': return <Cake />
    case 'gulab': return <GulabJamun />
    case 'rasmalai': return <Rasmalai />
    case 'ladoo': return <Ladoo />
    case 'jalebi': return <Jalebi />
    case 'katli': return <KajuKatli />
  }
}

// Framing per kind: [look-at y, camera height, camera distance]
const FRAME: Partial<Record<Kind, [number, number, number]>> = {
  glass: [.55, 1.35, 3.1], juice: [.8, 1.6, 3.6], noodles: [.4, 2.3, 3.2], sandwich: [.2, 2.5, 3.4]
}
const FOOD: [number, number, number] = [.25, 1.9, 2.8]
// While a dish is being made the camera pulls back to show the whole kitchen: [look x, look y, cam y, cam z]
const KITCHEN: [number, number, number, number] = [-.75, .5, 2.6, 4.9]
const KITCHEN_TALL: [number, number, number, number] = [-.6, .9, 2.7, 5.2] // the blender pour needs headroom

function CameraRig({ kind }: { kind: Kind }) {
  const t = useMake()
  const look = useRef(new THREE.Vector3(0, .55, 0))
  useFrame(({ camera, size }, dt) => {
    const [ly, cy, cz] = FRAME[kind] ?? FOOD
    const [wx, wy, wcy, wcz0] = kind === 'juice' ? KITCHEN_TALL : KITCHEN
    // the kitchen is wide: back off further when the view is narrow
    const wcz = wcz0 * Math.max(1, 1.5 / (size.width / size.height))
    const w = 1 - seg(t.current, .9, 1) // weight of the wide kitchen shot
    const k = 1 - Math.exp(-4 * dt)
    camera.position.x += (wx * w - camera.position.x) * k
    camera.position.y += (cy + (wcy - cy) * w - camera.position.y) * k
    camera.position.z += (cz + (wcz - cz) * w - camera.position.z) * k
    look.current.x += (wx * w - look.current.x) * k
    look.current.y += (ly + (wy - ly) * w - look.current.y) * k
    camera.lookAt(look.current)
  })
  return null
}

export default function MenuScene({ item, playId = 0, skip = false }: { item: MenuItem; playId?: number; skip?: boolean }) {
  return (
    <>
      <Backdrop seed={27} />
      <StudioLights />
      <spotLight position={[1.5, 3.5, 2.5]} angle={.5} penumbra={.7} intensity={25} color="#fff1dc" />
      <Counter seed={45} size={[12, 12]} />
      <Shadows scale={7} frames={Infinity} />
      {/* drinks from the glass menu are simply poured; every other dish is cooked step by step */}
      <MakeProvider playId={playId} skip={skip || item.kind === 'glass'}>
        <CameraRig kind={item.kind} />
        <PresentationControls global={false} snap polar={[-.15, .25]} azimuth={[-Math.PI / 1.5, Math.PI / 1.5]} rotation={[0, -.25, 0]}>
          <Dish key={`${item.id}-${playId}`} item={item} />
        </PresentationControls>
      </MakeProvider>
    </>
  )
}