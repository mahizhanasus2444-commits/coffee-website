import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'

// Dimensions in scene units (roughly 1 unit = 9 cm).
export const W = 3.4, D = 2.3, BASE_H = .11, LID_H = .07
const KEY = .17, PITCH = .205
export const SCREEN_W = W - .2, SCREEN_H = D - .26

function Keys({ color }: { color: string }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const spots = useMemo(() => {
    const s: [number, number][] = []
    for (let r = 0; r < 6; r++) for (let c = 0; c < 14; c++) {
      if (r === 5 && c > 2 && c < 11) continue // space bar row
      s.push([(c - 6.5) * PITCH, -.98 + r * PITCH + KEY / 2])
    }
    return s
  }, [])
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    spots.forEach(([x, z], i) => ref.current!.setMatrixAt(i, m.makeTranslation(x, 0, z)))
    ref.current!.instanceMatrix.needsUpdate = true
  }, [spots])
  return (
    <group position={[0, BASE_H + .01, 0]}>
      <instancedMesh ref={ref} args={[undefined, undefined, spots.length]}>
        <boxGeometry args={[KEY, .02, KEY]} />
        <meshStandardMaterial color={color} roughness={.6} />
      </instancedMesh>
      <mesh position={[0, 0, -.98 + 5 * PITCH + KEY / 2]}>
        <boxGeometry args={[PITCH * 8 - (PITCH - KEY), .02, KEY]} />
        <meshStandardMaterial color={color} roughness={.6} />
      </mesh>
    </group>
  )
}

// `screen` is the material element drawn on the display (e.g. a live render texture).
interface P { color: string; keyColor: string; screen: ReactNode; angle?: number }

// Thin aluminium laptop; `angle` is how far the lid is opened (radians from closed).
export default function Laptop({ color, keyColor, screen, angle = 1.82 }: P) {
  const metal = <meshStandardMaterial color={color} metalness={.75} roughness={.42} envMapIntensity={.7} />
  return (
    <group>
      <RoundedBox args={[W, BASE_H, D]} radius={.045} smoothness={4} position={[0, BASE_H / 2, 0]}>{metal}</RoundedBox>
      <mesh position={[0, BASE_H + .0008, -.365]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[W * .87, 1.3]} />
        <meshStandardMaterial color="#000" roughness={.8} transparent opacity={.35} />
      </mesh>
      <Keys color={keyColor} />
      <RoundedBox args={[1.25, .004, .62]} radius={.002} position={[0, BASE_H + .001, .74]}>
        <meshStandardMaterial color={color} metalness={.7} roughness={.22} />
      </RoundedBox>
      {[-.55, -.3].map((z) => (
        <mesh key={z} position={[-W / 2 - .001, BASE_H / 2, z]}>
          <boxGeometry args={[.01, .035, .14]} />
          <meshStandardMaterial color="#0b0b0d" />
        </mesh>
      ))}
      {/* lid, pivoting on the rear hinge */}
      <group position={[0, BASE_H + .004, -D / 2 + .02]} rotation-x={-angle}>
        <RoundedBox args={[W, LID_H, D]} radius={.035} smoothness={4} position={[0, LID_H / 2, D / 2]}>{metal}</RoundedBox>
        <mesh position={[0, -.0015, D / 2]} rotation-x={Math.PI / 2}>
          <planeGeometry args={[W - .06, D - .06]} />
          <meshStandardMaterial color="#050506" roughness={.3} />
        </mesh>
        <mesh position={[0, -.003, D / 2 + .02]} rotation-x={Math.PI / 2}>
          <planeGeometry args={[SCREEN_W, SCREEN_H]} />
          {screen}
        </mesh>
        {/* glossy cover glass: a faint room reflection without hazing the picture */}
        <mesh position={[0, -.0045, D / 2]} rotation-x={Math.PI / 2}>
          <planeGeometry args={[W - .06, D - .06]} />
          <meshPhysicalMaterial color="#ffffff" transparent opacity={.03} roughness={.05} clearcoat={1} envMapIntensity={2} depthWrite={false} />
        </mesh>
      </group>
    </group>
  )
}
