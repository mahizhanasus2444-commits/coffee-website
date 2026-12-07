import { Suspense, useEffect, useRef, useState, type MutableRefObject, type ReactNode } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { AnimatePresence, motion } from 'framer-motion'
import { pinProgress } from '../stage'
import { useScrollFrame } from '../scroll'
import { MAX_DPR, MIN_DPR } from '../data'
import DevStep from './three/DevStep'

export interface Step { n: string; title: string; text: string; at: number }


// Mounts a heavy 3D canvas once the browser is idle after load (so shaders compile while the
// visitor is still reading the hero, not mid-scroll), or earlier if the section gets close.
export function useIdleMount(enabled = true) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!enabled) return
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }
    const go = () => setReady(true)
    if (w.requestIdleCallback) w.requestIdleCallback(go, { timeout: 4000 })
    else setTimeout(go, 2500)
  }, [enabled])
  return [ready, setReady] as const
}

interface Props {
  id: string
  eyebrow: string
  steps: Step[]
  height: string // tailwind height class for the pinned track, e.g. 'h-[340vh]'
  label: string // accessible description of the 3D scene
  gl: boolean
  scene: (progress: MutableRefObject<number>) => ReactNode
  eager?: boolean // mount the canvas at idle after load (default) or only once the section is near
}

// A pinned, scroll-scrubbed 3D story: the scene reads `progress` (0..1) every frame while
// step copy and a segmented progress bar sit on top. The canvas mounts only when the section
// is close, renders only while visible, and lowers its resolution if frames drop.
export default function PinnedStory({ id, eyebrow, steps, height, label, gl, scene, eager = true }: Props) {
  const sec = useRef<HTMLElement>(null)
  const progress = useRef(0)
  const bars = useRef<(HTMLSpanElement | null)[]>([])
  const [step, setStep] = useState(0)
  const [near, setNear] = useIdleMount(eager)
  const [active, setActive] = useState(false)
  const maxDpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
  const [dpr, setDpr] = useState(maxDpr)

  useScrollFrame(() => {
    const el = sec.current
    if (!el) return
    const r = el.getBoundingClientRect(), vh = window.innerHeight
    const v = pinProgress(el)
    progress.current = v
    // bars are written straight to the DOM: no React re-render on every scroll frame
    steps.forEach((x, i) => {
      const end = steps[i + 1]?.at ?? 1
      const b = bars.current[i]
      if (b) b.style.transform = `scaleX(${Math.min(1, Math.max(0, (v - x.at) / (end - x.at)))})`
    })
    setStep(steps.reduce((s, x, i) => (v >= x.at ? i : s), 0))
    if (r.top < vh * 2 && r.bottom > -vh) setNear(true)
    setActive(r.top < vh && r.bottom > 0)
  })

  const s = steps[step]
  return (
    <section ref={sec} id={id} className={`relative z-20 ${height} bg-espresso`}>
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        {gl && near && (
          <Canvas
            className="!absolute inset-0" frameloop={active ? 'always' : 'demand'}
            camera={{ position: [0, 1.25, 3.9], fov: 35, near: .05, far: 60 }}
            dpr={dpr}
            gl={{ antialias: true, powerPreference: 'high-performance' }}
            onCreated={({ gl }) => { gl.toneMappingExposure = 1.1 }}
            aria-label={label}
          >
            <PerformanceMonitor onDecline={() => setDpr(Math.min(maxDpr, MIN_DPR))} onIncline={() => setDpr(maxDpr)} flipflops={3} onFallback={() => setDpr(Math.min(maxDpr, MIN_DPR))} />
            <Suspense fallback={null}>{scene(progress)}</Suspense>
            {import.meta.env.DEV && <DevStep />}
          </Canvas>
        )}
        {!gl && <div className="absolute inset-0 grid place-items-center text-cream-100/60">3D view unavailable on this device.</div>}
        {/* vignette in CSS (free) instead of a post-processing pass */}
        <div aria-hidden className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(20,10,4,.55) 100%)' }} />

        <div className="relative z-10 h-full px-[6vw] flex flex-col justify-start md:justify-center pt-24 md:pt-0 pointer-events-none">
          <p className="eyebrow text-latte-200">{eyebrow}</p>
          <AnimatePresence mode="wait">
            <motion.div key={step} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: .45 }} className="max-w-sm mt-4">
              <div className="font-serif text-latte-200/70 text-xl">{s.n}</div>
              <h2 className="font-serif text-cream-50 text-[clamp(2rem,3.6vw,3.6rem)] leading-[1.05] mt-1 drop-shadow-[0_2px_18px_rgba(0,0,0,.45)]">{s.title}</h2>
              <p className="mt-4 text-cream-100/85 leading-relaxed hidden sm:block drop-shadow-[0_1px_10px_rgba(0,0,0,.5)]">{s.text}</p>
            </motion.div>
          </AnimatePresence>
          <div className="mt-8 flex gap-2 max-w-sm" aria-hidden>
            {steps.map((x, i) => (
              <span key={x.n} className="h-[3px] flex-1 rounded-full bg-cream-50/15 overflow-hidden">
                <span ref={(el) => { bars.current[i] = el }} className="block h-full bg-latte-200 origin-left" style={{ transform: 'scaleX(0)' }} />
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
