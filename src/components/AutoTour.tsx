import { useCallback, useEffect, useRef, useState } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { scrollToY, stopScroll } from '../scroll'
import { prefersReduced } from '../data'
import { CATEGORIES, MAKE_SECONDS } from '../menu'

// The site plays itself, step by step, like a film: it scrolls to each stage, holds so the
// animation can be watched, then moves on. Any wheel / touch / key / click hands control back.

interface Stop { label: string; y: () => number; dur: number; hold: number; drinks?: boolean }

const el = (id: string) => document.getElementById(id)
const top = (id: string) => (el(id)?.offsetTop ?? 0)
// scroll position for a progress value inside a pinned section
const pin = (id: string, p: number) => {
  const s = el(id)
  return s ? s.offsetTop + (s.offsetHeight - window.innerHeight) * p : 0
}

const STOPS: Stop[] = [
  { label: 'Welcome', y: () => 0, dur: 0, hold: 2000 },
  { label: 'Step inside', y: () => pin('top', 1), dur: 4.5, hold: 2500 },
  { label: 'Fresh coffee, every day', y: () => top('story') + 40, dur: 2.6, hold: 3000 },
  { label: 'Luxury collection', y: () => pin('luxury', .05), dur: 2.4, hold: 1200 },
  { label: 'Ice & caramel', y: () => pin('luxury', 1), dur: 3.6, hold: 2200 },
  { label: 'Hand-picked cherries', y: () => pin('origin', .22), dur: 3.6, hold: 2200 },
  { label: 'Sun-dried beans', y: () => pin('origin', .47), dur: 3.2, hold: 2200 },
  { label: 'Roasting', y: () => pin('origin', .72), dur: 3.2, hold: 2200 },
  { label: 'Ground to powder', y: () => pin('origin', .97), dur: 3.2, hold: 2400 },
  { label: 'Dose, tamp & lock', y: () => pin('brew', .19), dur: 3.6, hold: 1800 },
  { label: 'Pull the shot', y: () => pin('brew', .42), dur: 3.4, hold: 2200 },
  { label: 'Steam & pour the milk', y: () => pin('brew', .74), dur: 4.2, hold: 2200 },
  { label: 'Finish & serve', y: () => pin('brew', .99), dur: 3.2, hold: 2600 },
  { label: 'Tea: two leaves and a bud', y: () => pin('tea', .22), dur: 3.6, hold: 2200 },
  { label: 'Tea: withered', y: () => pin('tea', .47), dur: 3.2, hold: 2200 },
  { label: 'Tea: rolled & oxidised', y: () => pin('tea', .72), dur: 3.2, hold: 2200 },
  { label: 'Tea: dried & sorted', y: () => pin('tea', .97), dur: 3.2, hold: 2400 },
  { label: 'Chai: water to a boil', y: () => pin('chai', .2), dur: 3.6, hold: 1800 },
  { label: 'Chai: tea, ginger & elaichi', y: () => pin('chai', .44), dur: 3.4, hold: 2200 },
  { label: 'Chai: milk & sugar', y: () => pin('chai', .7), dur: 3.4, hold: 2200 },
  { label: 'Chai: strain & serve', y: () => pin('chai', .99), dur: 3.6, hold: 2600 },
  { label: 'The menu: coffee to sweets', y: () => top('menu') - 10, dur: 2.6, hold: 600, drinks: true }
]

const sleep = (ms: number, signal: AbortSignal) => new Promise<void>((res) => {
  const t = setTimeout(res, ms)
  signal.addEventListener('abort', () => { clearTimeout(t); res() }, { once: true })
})

export default function AutoTour() {
  const [playing, setPlaying] = useState(false)
  const [index, setIndex] = useState(0)
  const [done, setDone] = useState(false)
  const ctrl = useRef<AbortController | null>(null)

  const pause = useCallback(() => {
    if (!ctrl.current) return
    ctrl.current.abort()
    ctrl.current = null
    stopScroll()
    setPlaying(false)
  }, [])

  const play = useCallback(async (from?: number) => {
    ctrl.current?.abort()
    const c = new AbortController()
    ctrl.current = c
    setPlaying(true)
    setDone(false)
    // resume from the first stop that is still ahead of the current position
    let i = from ?? Math.max(0, STOPS.findIndex((s) => s.y() > window.scrollY + 8))
    if (i < 0) i = STOPS.length - 1
    for (; i < STOPS.length; i++) {
      if (c.signal.aborted) return
      const s = STOPS[i]
      setIndex(i)
      await scrollToY(s.y(), s.dur)
      if (c.signal.aborted) return
      if (s.drinks) {
        // walk the menu: two drinks from each glass category, and one dish from every food category,
        // held long enough to watch it being cooked start to finish
        const picks = CATEGORIES.flatMap((cat) => {
          const drinks = cat.items[0]?.kind === 'glass'
          return cat.items.slice(0, drinks ? 2 : 1).map((_, i) => ({ cat: cat.id, i, ms: drinks ? 2200 : MAKE_SECONDS * 1000 + 1800 }))
        })
        for (const { ms, ...detail } of picks) {
          if (c.signal.aborted) break
          window.dispatchEvent(new CustomEvent('tour:drink', { detail }))
          await sleep(ms, c.signal)
        }
      }
      await sleep(s.hold, c.signal)
    }
    if (c.signal.aborted) return
    ctrl.current = null
    setPlaying(false)
    setDone(true)
  }, [])

  // Starts on its own once the page has finished loading its 3D scenes: it waits for the main
  // thread to stay free for a full second (at least 1.8 s, at most 8 s after load), so the first
  // moves never stutter. Reduced-motion visitors start it themselves.
  useEffect(() => {
    if (prefersReduced) return
    const t0 = performance.now()
    let last = t0, calm = 0
    const id = window.setInterval(() => {
      const now = performance.now()
      calm = now - last < 150 ? calm + 1 : 0 // a late tick means something blocked the page
      last = now
      const waited = now - t0
      if ((waited > 1800 && calm >= 10) || waited > 8000) {
        clearInterval(id)
        if (window.scrollY < 10) play(0)
      }
    }, 100)
    return () => clearInterval(id)
  }, [play])

  // The visitor takes over: wheel, touch, keys or a nav click pause the tour.
  useEffect(() => {
    const keys = new Set(['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'])
    const onKey = (e: KeyboardEvent) => { if (keys.has(e.key)) pause() }
    window.addEventListener('wheel', pause, { passive: true })
    window.addEventListener('touchstart', pause, { passive: true })
    window.addEventListener('keydown', onKey)
    window.addEventListener('tour:pause', pause)
    return () => {
      window.removeEventListener('wheel', pause)
      window.removeEventListener('touchstart', pause)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('tour:pause', pause)
      ctrl.current?.abort()
    }
  }, [pause])

  const label = done ? 'Tour finished' : STOPS[index].label
  const Icon = done ? RotateCcw : playing ? Pause : Play
  return (
    <div className="fixed z-[60] bottom-4 right-4 md:bottom-6 md:right-6 flex items-center gap-3 rounded-full bg-[#2a190e]/90 text-cream-50 pl-1.5 pr-4 py-1.5 shadow-[0_12px_30px_-12px_rgba(0,0,0,.6)] ring-1 ring-cream-50/10">
      <button
        onClick={() => (done ? play(0) : playing ? pause() : play())}
        aria-label={done ? 'Replay the tour' : playing ? 'Pause the tour' : 'Play the tour'}
        className="w-9 h-9 rounded-full bg-latte-200 text-espresso grid place-items-center hover:bg-[#ead2ad] transition-colors"
      >
        <Icon size={16} fill={playing || done ? 'none' : 'currentColor'} />
      </button>
      <div className="min-w-[9.5rem]">
        <div className="text-[.6rem] tracking-[.25em] uppercase text-cream-100/60">{playing ? 'Auto tour' : done ? 'Replay' : 'Paused'} · {Math.min(index + 1, STOPS.length)}/{STOPS.length}</div>
        <div className="text-sm leading-tight" aria-live="polite">{label}</div>
        <div className="mt-1 h-[2px] rounded-full bg-cream-50/15 overflow-hidden">
          <div className="h-full bg-latte-200 transition-[width] duration-700" style={{ width: `${((done ? STOPS.length : index + 1) / STOPS.length) * 100}%` }} />
        </div>
      </div>
    </div>
  )
}
