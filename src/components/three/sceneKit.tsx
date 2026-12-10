import { useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer } from '@react-three/drei'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { cafe, wood } from '../../art'
import { lowGPU } from '../../data'

// Shared set dressing for the opaque story scenes (brew, origin, menu).

export const tex = (c: HTMLCanvasElement, repeat?: [number, number]) => {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 16 // clamped by three.js to the GPU maximum
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat) }
  return t
}

// Blurred cafe as the scene background, cropped like CSS object-fit: cover.
export function Backdrop({ seed = 12 }: { seed?: number }) {
  const { scene, size } = useThree()
  const t = useMemo(() => tex(cafe(1024, 640, false, seed)), [seed])
  useMemo(() => {
    const img = 2048 / 1280, view = size.width / size.height
    t.repeat.set(view < img ? view / img : 1, view < img ? 1 : img / view)
    t.offset.set((1 - t.repeat.x) / 2, (1 - t.repeat.y) / 2)
    scene.background = t
  }, [scene, t, size.width, size.height])
  return null
}

export function Counter({ seed = 31, size = [24, 24] as [number, number], x = 0 }) {
  const map = useMemo(() => tex(wood(1024, 512, seed, .75), [size[0] / 5, size[1] / 5]), [seed, size])
  return (
    <mesh rotation-x={-Math.PI / 2} position-x={x}>
      <planeGeometry args={size} />
      <meshStandardMaterial map={map} roughness={.5} />
    </mesh>
  )
}

export function StudioLights() {
  return (
    <>
      <ambientLight intensity={.45} color="#ffe2c4" />
      <directionalLight position={[-3, 5, 4]} intensity={2.2} color="#fff0dc" />
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={4} color="#fff4e6" position={[0, 4, 2]} scale={[6, 2, 1]} rotation-x={Math.PI / 2.5} />
        <Lightformer form="rect" intensity={2.5} color="#ffd2a0" position={[-4, 1.5, 1]} scale={[1.5, 5, 1]} rotation-y={Math.PI / 2} />
        <Lightformer form="rect" intensity={2} color="#ffffff" position={[4, 1.5, 1]} scale={[1.5, 5, 1]} rotation-y={-Math.PI / 2} />
        <Lightformer form="ring" intensity={1.5} color="#ffe0b0" position={[0, 1, -5]} scale={3} />
      </Environment>
    </>
  )
}

// `frames` limits how many frames the shadow is re-rendered (static props need only a few).
export function Shadows({ x = 0, scale = 5, frames = 30 }) {
  return <ContactShadows position={[x, .002, 0]} opacity={.7} scale={scale} blur={2.4} far={1.6} resolution={lowGPU ? 256 : 512} color="#140a04" frames={frames} />
}

export function FinishFX({ bloom = .35 }) {
  return (
    <EffectComposer multisampling={4}>
      <Bloom mipmapBlur intensity={bloom} luminanceThreshold={.95} luminanceSmoothing={.1} />
      <Vignette offset={.3} darkness={.55} />
    </EffectComposer>
  )
}

// Portrait screens see less width, so story cameras back off by this factor.
export const portraitFit = (w: number, h: number) => {
  const aspect = w / h
  return aspect < 1.2 ? Math.min(2.3, 1.2 / aspect) : 1
}
