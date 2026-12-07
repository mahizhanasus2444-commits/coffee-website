import { useEffect, useRef } from 'react'
import Lenis from 'lenis'
import { prefersReduced } from './data'

// One rAF ticker for every scroll-driven DOM effect; subscribers run only when the scroll
// position or viewport size actually changed (works the same with or without Lenis).
const subs = new Set<() => void>()
let tickerRaf = 0, lastKey = ''
export function pumpScroll() {
  const key = `${window.scrollY}|${window.innerWidth}|${window.innerHeight}`
  if (key !== lastKey) { lastKey = key; subs.forEach((f) => f()) }
}
function tick() {
  pumpScroll()
  tickerRaf = requestAnimationFrame(tick)
}

export function useScrollFrame(cb: () => void) {
  const ref = useRef(cb)
  ref.current = cb
  useEffect(() => {
    const f = () => ref.current()
    subs.add(f)
    f()
    if (subs.size === 1) { lastKey = ''; tickerRaf = requestAnimationFrame(tick) }
    return () => { subs.delete(f); if (!subs.size) cancelAnimationFrame(tickerRaf) }
  }, [])
}

let lenis: Lenis | null = null

// Smooth (inertial) scrolling. Skipped for reduced-motion users, who get native scroll.
export function initSmoothScroll() {
  if (prefersReduced || lenis) return () => {}
  // higher lerp = catches up to the wheel faster: smooth, but never "floaty"
  lenis = new Lenis({ lerp: .2, wheelMultiplier: 1.35, touchMultiplier: 1.6 })
  if (import.meta.env.DEV) Object.assign(window, { __lenis: lenis }) // for automated checks
  let raf = 0
  const loop = (t: number) => { lenis?.raf(t); raf = requestAnimationFrame(loop) }
  raf = requestAnimationFrame(loop)
  return () => { cancelAnimationFrame(raf); lenis?.destroy(); lenis = null }
}

// 'home' is the end of the pinned laptop intro, where the site hero is fully revealed.
function targetY(id: string) {
  if (id === 'top') return 0
  if (id === 'home') {
    const intro = document.getElementById('top')
    return intro ? intro.offsetTop + intro.offsetHeight - window.innerHeight : 0
  }
  const el = document.getElementById(id)
  return el ? el.getBoundingClientRect().top + window.scrollY : null
}

export const getLenis = () => lenis

// Programmatic scroll that resolves when it lands (used by the auto tour).
export function scrollToY(y: number, seconds: number) {
  return new Promise<void>((resolve) => {
    if (lenis) lenis.scrollTo(y, { duration: seconds, easing: (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2), force: true, onComplete: () => resolve() })
    else { window.scrollTo({ top: y, behavior: prefersReduced ? 'auto' : 'smooth' }); setTimeout(resolve, prefersReduced ? 0 : seconds * 1000) }
  })
}

// Halts any programmatic scroll in progress (when the visitor takes over).
export function stopScroll() {
  if (lenis) lenis.scrollTo(window.scrollY, { immediate: true, force: true })
}

export function scrollToId(id: string) {
  window.dispatchEvent(new Event('tour:pause')) // a nav/button click means the visitor is driving
  const y = targetY(id)
  if (y === null) return
  if (lenis) lenis.scrollTo(y, { duration: 1.6 })
  else window.scrollTo({ top: y, behavior: prefersReduced ? 'auto' : 'smooth' })
}
