import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer, PerformanceMonitor, PerspectiveCamera, RenderTexture } from '@react-three/drei'
import * as THREE from 'three'
import Laptop, { SCREEN_H, SCREEN_W } from './Laptop'
import { BeanField, LatteGlass, Mug, SaucerCup, SoftShadow } from './three/Coffee'
import { heroBeans } from './three/CoffeeStage'
import DevStep from './three/DevStep'
import Warmup from './three/Warmup'
import { burlap, cafe, siteScreen, wood } from '../art'
import { useBlobUrl } from './useBlobUrl'
import { anchor } from '../anchors'
import { pinProgress, smooth, stage } from '../stage'
import { MAX_DPR, MIN_DPR, lowGPU, prefersReduced } from '../data'
import { scrollToId, useScrollFrame } from '../scroll'

const { lerp } = THREE.MathUtils
const FOV = 35

function rng(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
}

const canvasTex = (c: HTMLCanvasElement, repeat?: [number, number]) => {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 16 // clamped by three.js to the GPU maximum
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat) }
  return t
}

// The blurred cafe as the scene background, cropped like CSS object-fit: cover.
function Backdrop() {
  const { scene, size } = useThree()
  const tex = useMemo(() => canvasTex(cafe(2048, 1280, false, 8)), [])
  useEffect(() => {
    const img = 2048 / 1280, view = size.width / size.height
    tex.repeat.set(view < img ? view / img : 1, view < img ? 1 : img / view)
    tex.offset.set((1 - tex.repeat.x) / 2, (1 - tex.repeat.y) / 2)
    scene.background = tex
    return () => { scene.background = null }
  }, [scene, tex, size.width, size.height])
  return null
}

function Burlap() {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(2.4, 1.7, 48, 36)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i)
      p.setZ(i, Math.abs(Math.sin(x * 3.1 + y * 1.7) * .06 + Math.sin(x * 7 - y * 5) * .025) + Math.max(0, .3 - Math.hypot(x + .3, y - .1)) * .5)
    }
    g.computeVertexNormals()
    return g
  }, [])
  const map = useMemo(() => canvasTex(burlap(512), [3, 2]), [])
  return <mesh geometry={geo} rotation-x={-Math.PI / 2} rotation-z={.4} position={[-1.9, .01, 2.3]}><meshStandardMaterial map={map} roughness={1} /></mesh>
}

// ---------- the laptop display: the painted site plus the real 3D cups, rendered live ----------
// Same camera and placement maths as the site hero (CoffeeStage), so zooming into the screen
// cross-fades into an identical picture.
const SCR_W = 2048, SCR_H = 1280, SCR_FOV = 30, SCR_Z = 10
const worldH = 2 * SCR_Z * Math.tan((SCR_FOV * Math.PI) / 360), worldW = worldH * (SCR_W / SCR_H)
const at = (fx: number, fy: number): [number, number, number] => [(fx - .5) * worldW, -(fy - .5) * worldH, 0]

function ScreenContents() {
  const bg = useMemo(() => canvasTex(siteScreen(2560, 1600)), [])
  const hb = useMemo(heroBeans, [])
  return (
    <>
      <PerspectiveCamera makeDefault manual aspect={SCR_W / SCR_H} position={[0, 0, SCR_Z]} fov={SCR_FOV} />
      <primitive attach="background" object={bg} />
      <ambientLight intensity={.7} color="#ffe9d2" />
      <directionalLight position={[-4, 6, 6]} intensity={2.6} color="#fff1dc" />
      <directionalLight position={[5, 2, -3]} intensity={1} color="#ffcf9a" />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={4} color="#fff3e2" position={[0, 5, 3]} scale={[10, 2, 1]} rotation-x={Math.PI / 2.5} />
        <Lightformer form="rect" intensity={2.6} color="#ffd9a8" position={[-6, 1, 2]} scale={[2, 8, 1]} rotation-y={Math.PI / 2} />
        <Lightformer form="rect" intensity={2} color="#ffffff" position={[6, 2, 1]} scale={[2, 6, 1]} rotation-y={-Math.PI / 2} />
        <Lightformer form="ring" intensity={2} color="#ffe2b8" position={[0, 0, 8]} scale={4} />
      </Environment>
      {/* hero anchors: cup 52%/30%/h42%, saucer 73%/56%/h19%, beans 30%/80%/h10% of a 72% hero band */}
      <group position={at(.591, .367)} scale={1.62} rotation-x={.26}>
        <SoftShadow position={[0, -.5, 0]} w={1.1} d={.35} opacity={.5} />
        <group rotation-y={-.4}><LatteGlass /></group>
      </group>
      <group position={at(.773, .472)} scale={.733} rotation-x={.3}>
        <SoftShadow position={[0, -.42, 0]} w={1.9} d={.5} opacity={.45} />
        <SaucerCup />
      </group>
      <group position={at(.56, .612)} scale={.386} rotation-x={.55}><BeanField items={hb} /></group>
    </>
  )
}

function LiveScreen() {
  const dpr = useThree((s) => s.viewport.dpr)
  const rt = useRef<THREE.Texture>(null)
  useEffect(() => {
    if (!rt.current) return
    rt.current.minFilter = THREE.LinearMipmapLinearFilter
    rt.current.anisotropy = 16
    rt.current.needsUpdate = true
  }, [dpr]) // the render target is recreated when the resolution changes
  return (
    // a lit display: slightly over 1.0 so it reads as a glowing screen in the dim cafe
    <meshBasicMaterial toneMapped={false} fog={false} color={[1.22, 1.2, 1.18]}>
      {/* rendered for a few frames, then frozen: a sharp screen image that costs nothing while scrolling */}
      <RenderTexture ref={rt} attach="map" width={SCR_W / dpr} height={SCR_H / dpr} samples={4} frames={24} generateMipmaps>
        <ScreenContents />
      </RenderTexture>
    </meshBasicMaterial>
  )
}

function Table() {
  const map = useMemo(() => canvasTex(wood(2048, 1024, 13, .85), [2, 4]), [])
  // A real tabletop: ends about a metre behind the laptop so the cafe shows beyond it.
  return (
    <mesh rotation-x={-Math.PI / 2} rotation-z={Math.PI / 2} position={[0, 0, .6]}>
      <planeGeometry args={[8, 16]} />
      <meshStandardMaterial map={map} roughness={.62} />
    </mesh>
  )
}

function useBeans() {
  return useMemo(() => {
    const r = rng(5), out: number[][] = []
    for (let i = 0; i < 46; i++) out.push([-2.9 + r() * 4.2, .03, 1.2 + r() * 1.8, Math.PI / 2 + (r() - .5) * .3, r() * 6, (r() - .5) * .3, .06])
    for (let i = 0; i < 34; i++) { // a small heap on the cloth
      const a = r() * 6.28, d = Math.sqrt(r()) * .45
      out.push([-2.1 + Math.cos(a) * d, .12 + (.45 - d) * .35 + r() * .05, 2.3 + Math.sin(a) * d, r() * 6, r() * 6, r() * 6, .06])
    }
    return out
  }, [])
}

function Rig({ progress, screenRef }: { progress: React.MutableRefObject<number>; screenRef: React.RefObject<THREE.Object3D> }) {
  const { camera, size } = useThree()
  const look = useMemo(() => new THREE.Vector3(), [])
  const end = useMemo(() => ({ pos: new THREE.Vector3(), target: new THREE.Vector3(), n: new THREE.Vector3() }), [])
  const start = size.width < 768 ? { pos: new THREE.Vector3(-2.4, 2.3, 8.6), look: new THREE.Vector3(.2, .95, -.6) } : { pos: new THREE.Vector3(-2.5, 1.15, 4.3), look: new THREE.Vector3(.45, 1.05, -.9) }
  useFrame(({ clock }) => {
    const s = screenRef.current
    if (!s) return
    s.getWorldPosition(end.target)
    end.n.set(0, 0, 1).applyQuaternion(s.getWorldQuaternion(new THREE.Quaternion()))
    const tan = Math.tan((FOV * Math.PI) / 360), aspect = size.width / size.height
    const dist = Math.min((SCREEN_H / 2) / tan, (SCREEN_W / 2) / (tan * aspect)) * .985
    end.pos.copy(end.target).addScaledVector(end.n, dist)
    const p = progress.current
    const k = smooth(.04, .86, p)
    const drift = prefersReduced ? 0 : (1 - k)
    const t = clock.elapsedTime
    camera.position.lerpVectors(start.pos, end.pos, k)
    camera.position.x += Math.sin(t * .18) * .35 * drift
    camera.position.y += Math.sin(t * .23) * .08 * drift
    look.lerpVectors(start.look, end.target, k)
    camera.lookAt(look)
  })
  return null
}

function IntroScene({ progress }: { progress: React.MutableRefObject<number> }) {
  const screenRef = useRef<THREE.Group>(null)
  const beans = useBeans()
  return (
    <>
      <Backdrop />
      {/* fog only softens the far table edge; it starts well behind the laptop so nothing near is hazy */}
      <fog attach="fog" args={['#5a4232', 10, 22]} />
      <ambientLight intensity={.45} color="#ffdcb8" />
      <directionalLight position={[4, 6, -3]} intensity={2.4} color="#ffe6c4" />
      <pointLight position={[-1.5, 4, 1.5]} intensity={18} color="#ffc27a" distance={12} />
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={3} color="#fff0dc" position={[4, 3, -4]} scale={[6, 4, 1]} />
        <Lightformer form="rect" intensity={1.5} color="#ffbf80" position={[-5, 3, 2]} scale={[3, 3, 1]} rotation-y={Math.PI / 2} />
        <Lightformer form="ring" intensity={2} color="#ffd59e" position={[0, 5, 0]} scale={2} rotation-x={Math.PI / 2} />
      </Environment>
      <Table />
      <ContactShadows position={[.3, .004, -.1]} opacity={.75} scale={7} blur={2.2} far={1.6} resolution={lowGPU ? 256 : 512} frames={60} color="#1a0e06" />
      <group rotation-y={-.12} position={[.3, 0, -.2]}>
        <Laptop color="#4c4f55" keyColor="#141517" screen={<LiveScreen />} />
        {/* invisible marker at the screen centre, facing out of the screen */}
        <group position={[0, .114, -1.13]} rotation-x={-1.82}>
          <group ref={screenRef} position={[0, -.003, 1.17]} rotation-x={Math.PI / 2} />
        </group>
      </group>
      <Burlap />
      <BeanField items={beans} />
      <group position={[-2.75, .45, 1.55]} scale={.9}><Mug /></group>
      <Rig progress={progress} screenRef={screenRef} />
    </>
  )
}

export default function IntroHero({ gl }: { gl: boolean }) {
  const sec = useRef<HTMLElement>(null)
  const progress = useRef(0)
  const [reveal, setReveal] = useState(gl ? 0 : 1)
  const [fontsReady, setFontsReady] = useState(false)
  const [hint, setHint] = useState(true)
  const maxDpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
  const [dpr, setDpr] = useState(maxDpr)
  const [warm, setWarm] = useState(false) // the poster image shows until the shaders are compiled
  const bg = useBlobUrl(() => cafe(2400, 1500, true, 3), .92)
  const room = useBlobUrl(() => cafe(2048, 1280, false, 8))

  useEffect(() => { document.fonts.ready.then(() => setFontsReady(true)) }, [])
  useScrollFrame(() => {
    if (!gl) { stage.reveal = 1; return }
    const p = pinProgress(sec.current)
    progress.current = p
    const r = smooth(.8, .98, p)
    stage.reveal = r
    setReveal(Math.round(r * 50) / 50)
    setHint(p < .05)
  })

  return (
    <section ref={sec} id="top" className={gl ? 'relative h-[200vh]' : 'relative'}>
      <div className={gl ? 'sticky top-0 h-[100svh] overflow-hidden' : 'relative h-[100svh] overflow-hidden'}>
        {/* ---- the coffee site hero (revealed as the camera enters the screen) ---- */}
        <div className="absolute inset-0 flex flex-col" style={{ opacity: reveal }}>
          <div id="home" className="relative h-[72%] overflow-hidden bg-espresso">
            {bg && <img src={bg} alt="" className="absolute inset-0 w-full h-full object-cover" />}
            <div className="absolute inset-0 bg-[#1e120a]/30" />
            <div className="relative z-20 h-full px-[6vw] flex flex-col justify-start md:justify-center pt-24 md:pt-10 max-w-[52rem]">
              <p className="eyebrow text-latte-200">Freshly roasted · Since 1998</p>
              <h1 className="font-serif text-cream-50 text-[clamp(2.6rem,5.2vw,5.4rem)] leading-[1.02] mt-4">Crafted Coffee<br />Culture</h1>
              <p className="mt-5 max-w-md text-cream-100/80 text-[clamp(.9rem,1.1vw,1.05rem)] leading-relaxed">Small-batch beans, roasted every morning and poured by people who care about every cup.</p>
              <div className="mt-7"><button onClick={() => scrollToId('story')} className="btn-latte">Read More</button></div>
            </div>
            {/* 3D anchors: the glass latte, the cup on its saucer and the scattered beans */}
            <div ref={anchor('cup-hero')} className="absolute left-[30%] md:left-[52%] top-[62%] md:top-[30%] h-[27%] md:h-[42%] aspect-[3/4]" />
            <div ref={anchor('saucer-hero')} className="absolute left-[64%] md:left-[73%] top-[76%] md:top-[56%] h-[12%] md:h-[19%] aspect-square" />
            <div ref={anchor('beans-hero')} className="absolute left-[8%] md:left-[30%] top-[88%] md:top-[80%] w-[84%] md:w-[52%] h-[5%] md:h-[10%]" />
            <div className="absolute bottom-[6%] left-1/2 -translate-x-1/2 flex gap-2 z-20" aria-hidden>
              {[0, 1, 2, 3].map((i) => <span key={i} className={`h-1.5 rounded-full ${i === 0 ? 'w-5 bg-cream-50' : 'w-1.5 bg-cream-50/40'}`} />)}
            </div>
          </div>
          <div className="relative flex-1 bg-cream-100 overflow-hidden">
            <div className="relative px-[6vw] pt-[5vh] grid md:grid-cols-[1fr_1.1fr] gap-6">
              <div className="hidden md:block" />
              <div>
                <p className="eyebrow text-latte-500">Our signature</p>
                <h2 className="font-serif text-espresso text-[clamp(1.8rem,3vw,3rem)] leading-tight mt-2">Fresh Coffee, Every Day</h2>
              </div>
            </div>
          </div>
        </div>

        {/* ---- cinematic intro: the laptop on a cafe table ---- */}
        {/* Stays mounted once created (re-creating it would rebuild the scene and drop the
            WebGL context); it is hidden and stops rendering while the site hero is shown. */}
        {gl && (
          <div className="absolute inset-0" style={{ opacity: 1 - reveal, visibility: reveal < 1 ? 'visible' : 'hidden' }}>
            {/* poster while the 3D scene boots; the scene draws the same room as its background */}
            {room && <img src={room} alt="" className="absolute inset-0 w-full h-full object-cover" />}
            {fontsReady && (
              <Canvas
                className="!absolute inset-0" frameloop={warm && reveal < 1 ? 'always' : 'never'}
                camera={{ position: [-2.5, 1.15, 4.3], fov: FOV, near: .05, far: 60 }}
                dpr={dpr}
                gl={{ antialias: true, powerPreference: 'high-performance' }}
                onCreated={({ gl }) => { gl.toneMappingExposure = 1.1 }}
                aria-hidden
              >
                {/* keeps scrolling smooth: drops resolution if the GPU can't hold the frame rate */}
                <PerformanceMonitor onDecline={() => setDpr(Math.min(maxDpr, MIN_DPR))} onIncline={() => setDpr(maxDpr)} flipflops={3} onFallback={() => setDpr(Math.min(maxDpr, MIN_DPR))} />
                <IntroScene progress={progress} />
                <Warmup onReady={() => setWarm(true)} />
                {import.meta.env.DEV && <DevStep />}
              </Canvas>
            )}
            <div aria-hidden className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(20,10,4,.5) 100%)' }} />
            <div className="absolute bottom-7 inset-x-0 text-center text-xs tracking-[.3em] uppercase text-cream-100/70 pointer-events-none transition-opacity duration-500" style={{ opacity: hint ? 1 : 0 }}>Scroll to step inside</div>
          </div>
        )}
      </div>
    </section>
  )
}
