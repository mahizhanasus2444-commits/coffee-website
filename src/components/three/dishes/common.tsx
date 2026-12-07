import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { tex } from '../sceneKit'

export const v2 = (x: number, y: number) => new THREE.Vector2(x, y)
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
export const easeOutBack = (t: number) => { const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2) }

export function rng(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
}

export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d')!)
  return tex(c, repeat)
}

// Seconds since this dish appeared; dishes are keyed by item, so each selection restarts it.
export function useAge() {
  const born = useRef<number | null>(null)
  const age = useRef(0)
  useFrame(({ clock }) => {
    if (born.current === null) born.current = clock.elapsedTime
    age.current = clock.elapsedTime - born.current
  })
  return age
}

// Drops a piece into place: starts above and scaled down, lands with a little overshoot.
export function Drop({ age, delay, height = 1.2, children }: { age: React.MutableRefObject<number>; delay: number; height?: number; children: ReactNode }) {
  const g = useRef<THREE.Group>(null)
  useFrame(() => {
    if (!g.current) return
    const k = clamp01((age.current - delay) / .55)
    const e = k <= 0 ? 0 : easeOutBack(k)
    g.current.visible = k > 0
    g.current.position.y = (1 - e) * height
    g.current.scale.setScalar(.6 + .4 * Math.min(1, e))
  })
  return <group ref={g} visible={false}>{children}</group>
}

export const CERAMIC = new THREE.MeshPhysicalMaterial({ color: '#f7f4ef', roughness: .22, clearcoat: .7, clearcoatRoughness: .2 })

export function Plate({ radius = 1.15, color = '#f7f4ef' }: { radius?: number; color?: string }) {
  const geo = useMemo(() => new THREE.LatheGeometry([v2(0, 0), v2(radius * .62, 0), v2(radius * .66, .03), v2(radius * .9, .07), v2(radius, .1), v2(radius * .98, .11), v2(radius * .88, .085), v2(radius * .64, .045), v2(0, .045)], 72), [radius])
  return <mesh geometry={geo}><meshPhysicalMaterial color={color} roughness={.2} clearcoat={.8} clearcoatRoughness={.15} /></mesh>
}

export function Bowl({ radius = .9, depth = .55, color = '#f7f4ef', inner }: { radius?: number; depth?: number; color?: string; inner?: string }) {
  const outer = useMemo(() => new THREE.LatheGeometry([v2(0, 0), v2(radius * .45, 0), v2(radius * .5, .04), v2(radius * .82, depth * .45), v2(radius, depth), v2(radius * .96, depth + .01)], 72), [radius, depth])
  const innerGeo = useMemo(() => new THREE.LatheGeometry([v2(radius * .96, depth + .01), v2(radius * .78, depth * .5), v2(radius * .42, .08), v2(0, .07)], 72), [radius, depth])
  return (
    <group>
      <mesh geometry={outer}><meshPhysicalMaterial color={color} roughness={.25} clearcoat={.7} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={innerGeo}><meshPhysicalMaterial color={inner ?? '#f7f4ef'} roughness={.25} clearcoat={.7} side={THREE.DoubleSide} /></mesh>
    </group>
  )
}

// Glossy food material helper.
export const glossy = (color: string, rough = .4, coat = .5) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, clearcoat: coat, clearcoatRoughness: .3 })
