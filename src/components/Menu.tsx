import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { AnimatePresence, motion } from 'framer-motion'
import { Candy, ChefHat, Coffee, Croissant, CupSoda, FastForward, Leaf, Minus, Plus, RotateCcw, Sandwich, Soup } from 'lucide-react'
import { MAX_DPR } from '../data'
import { CATEGORIES, MAKE_SECONDS, type IconName } from '../menu'
import { useCart } from '../cart'
import { useIdleMount } from './PinnedStory'
import { VegMark } from './VegMark'
import { inr } from './format'
import { useScrollFrame } from '../scroll'
import DevStep from './three/DevStep'
import Warmup from './three/Warmup'

const MenuScene = lazy(() => import('./three/MenuScene'))
const ICONS: Record<IconName, typeof Coffee> = { Coffee, Leaf, CupSoda, Sandwich, Soup, Croissant, Candy }

// The restaurant menu: categories, items with a live 3D model that assembles on selection,
// "how we make it" steps and an order bag.
export default function Menu({ gl }: { gl: boolean }) {
  const sec = useRef<HTMLElement>(null)
  const [cat, setCat] = useState(0)
  const [sel, setSel] = useState(3)
  const [qty, setQty] = useState(1)
  const [near, setNear] = useIdleMount()
  const [active, setActive] = useState(false)
  const [added, setAdded] = useState<string | null>(null)
  const timer = useRef(0)
  const cart = useCart()
  const list = CATEGORIES[cat].items
  const item = list[Math.min(sel, list.length - 1)]
  const food = item.kind !== 'glass'
  // every food pick is cooked on screen; prog mirrors the 3D timeline so the steps light up with it
  const [playId, setPlayId] = useState(0)
  const [skip, setSkip] = useState(false)
  const [prog, setProg] = useState(1)
  const replay = () => { setSkip(false); setPlayId((p) => p + 1) }
  useEffect(replay, [item.id])
  useEffect(() => { if (active) replay() }, [active])
  useEffect(() => {
    if (!food || skip) { setProg(1); return }
    const t0 = performance.now()
    setProg(0)
    const id = window.setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / (MAKE_SECONDS * 1000))
      setProg(k)
      if (k >= 1) clearInterval(id)
    }, 100)
    return () => clearInterval(id)
  }, [playId, skip, food])
  const cooking = food && prog < 1
  const step = cooking ? Math.min(2, Math.floor(prog * 3)) : -1
  // The dish only needs a live render loop while it is cooking, being dragged, or settling after
  // either; the rest of the time the finished frame stays on screen and the GPU rests.
  const [hover, setHover] = useState(false)
  const [settling, setSettling] = useState(true)
  useEffect(() => {
    setSettling(true)
    const id = window.setTimeout(() => setSettling(false), 2500)
    return () => clearTimeout(id)
  }, [cooking, hover, item.id, playId])
  const [warm, setWarm] = useState(false) // shaders compiled: safe to draw
  const live = active && (cooking || hover || settling)

  useScrollFrame(() => {
    const r = sec.current?.getBoundingClientRect()
    if (!r) return
    const vh = window.innerHeight
    if (r.top < vh * 1.5 && r.bottom > -vh) setNear(true)
    setActive(r.top < vh && r.bottom > 0)
  })

  // the auto tour steps through categories and items; a visitor's own click takes over from it
  useEffect(() => {
    const on = (e: Event) => {
      const { cat: c, i } = (e as CustomEvent<{ cat: string; i: number }>).detail
      const ci = CATEGORIES.findIndex((x) => x.id === c)
      if (ci >= 0) { setCat(ci); setSel(i); setQty(1) }
    }
    window.addEventListener('tour:drink', on)
    return () => window.removeEventListener('tour:drink', on)
  }, [])
  const takeOver = () => window.dispatchEvent(new Event('tour:pause'))
  const pick = (i: number) => { takeOver(); setSel(i); setQty(1) }
  const switchTo = (c: number) => { takeOver(); setCat(c); setSel(0); setQty(1) }

  const add = () => {
    takeOver()
    cart.add(item, qty)
    setAdded(`${qty} × ${item.name}`)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setAdded(null), 2600)
  }

  return (
    <section ref={sec} id="menu" className="relative z-20 bg-cream-100 px-[6vw] py-24 md:py-32">
      <div className="max-w-[1400px] mx-auto">
        <p className="eyebrow text-latte-500">Our kitchen</p>
        <h2 className="font-serif text-espresso text-[clamp(2.2rem,4vw,4rem)] leading-tight mt-2">The Menu</h2>
        <p className="mt-3 text-espresso/65 max-w-xl">Coffee, chai, fresh juices, sandwiches, Maggi, bakes and sweets, all made in our kitchen. Pick anything to see it come together.</p>

        {/* categories */}
        <div className="mt-8 -mx-[6vw] px-[6vw] overflow-x-auto [scrollbar-width:none]">
          <div className="flex gap-2 w-max" role="tablist" aria-label="Menu categories">
            {CATEGORIES.map((c, i) => {
              const Icon = ICONS[c.icon]
              return (
                <button
                  key={c.id} role="tab" aria-selected={cat === i} onClick={() => switchTo(i)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${cat === i ? 'bg-espresso text-cream-50' : 'bg-cream-50/70 text-espresso/75 hover:text-espresso ring-1 ring-espresso/10'}`}
                >
                  <Icon size={16} /> {c.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-8 grid lg:grid-cols-[1fr_1.15fr] gap-8 items-start">
          {/* items */}
          <div className="grid sm:grid-cols-2 gap-3" role="radiogroup" aria-label={CATEGORIES[cat].label}>
            {list.map((m, i) => {
              const on = sel === i
              return (
                <button
                  key={m.id} role="radio" aria-checked={on} onClick={() => pick(i)}
                  className={`text-left rounded-2xl border px-5 py-4 transition-all duration-300 ${on ? 'bg-espresso text-cream-50 border-espresso shadow-[0_18px_40px_-20px_rgba(42,25,14,.8)]' : 'bg-cream-50/60 border-espresso/10 hover:border-espresso/30 text-espresso'}`}
                >
                  <span className="flex items-center gap-2">
                    <VegMark veg={m.veg} />
                    <span className="font-serif text-lg leading-tight flex-1">{m.name}</span>
                    <span className={`text-sm ${on ? 'text-latte-200' : 'text-latte-500'}`}>{inr(m.price)}</span>
                  </span>
                  {m.tag && <span className={`inline-block mt-2 text-[.65rem] tracking-[.15em] uppercase px-2 py-0.5 rounded-full ${on ? 'bg-latte-200/20 text-latte-200' : 'bg-latte-200/40 text-espresso/70'}`}>{m.tag}</span>}
                  <span className={`block mt-1.5 text-sm leading-snug ${on ? 'text-cream-100/75' : 'text-espresso/55'}`}>{m.note}</span>
                </button>
              )
            })}
          </div>

          {/* 3D dish + details */}
          <div className="rounded-[24px] overflow-hidden bg-espresso shadow-[0_30px_60px_-30px_rgba(42,25,14,.7)] lg:sticky lg:top-24">
            <div className="relative h-[360px] md:h-[440px]" data-cursor="Drag" onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)}>
              {gl && near ? (
                <Canvas
                  frameloop={!warm ? 'never' : live ? 'always' : 'demand'}
                  camera={{ position: [0, 1.6, 3.1], fov: 35 }}
                  dpr={[1, MAX_DPR]}
                  gl={{ antialias: true }}
                  onCreated={({ gl }) => { gl.toneMappingExposure = 1.1 }}
                  aria-label={`3D view of ${item.name}`}
                >
                  <Suspense fallback={null}><MenuScene item={item} playId={playId} skip={skip} /><Warmup onReady={() => setWarm(true)} /></Suspense>
                  {import.meta.env.DEV && <DevStep />}
                </Canvas>
              ) : (
                <div className="h-full grid place-items-center text-cream-100/50">{gl ? '' : '3D view unavailable on this device.'}</div>
              )}
              <span className="absolute bottom-3 inset-x-0 text-center text-xs text-cream-100/50 pointer-events-none">{cooking ? 'Cooking in our kitchen' : 'Drag to turn'}</span>
              {food && (
                <div className="absolute top-3 inset-x-3 flex items-center gap-2">
                  <span className="flex items-center gap-1.5 rounded-full bg-espresso/70 px-3 py-1.5 text-xs text-cream-50" aria-live="polite">
                    <ChefHat size={14} className="text-latte-200" />
                    {cooking ? `Step ${step + 1} of 3` : 'Ready to serve'}
                  </span>
                  <span className="flex-1" />
                  {cooking
                    ? <button onClick={() => { takeOver(); setSkip(true) }} className="flex items-center gap-1.5 rounded-full bg-espresso/70 px-3 py-1.5 text-xs text-cream-50 hover:text-latte-200"><FastForward size={14} /> Skip to dish</button>
                    : <button onClick={() => { takeOver(); replay() }} className="flex items-center gap-1.5 rounded-full bg-espresso/70 px-3 py-1.5 text-xs text-cream-50 hover:text-latte-200"><RotateCcw size={14} /> Watch it made</button>}
                </div>
              )}
            </div>
            <div className="p-6 md:p-7 text-cream-50">
              <div className="flex items-center gap-2">
                <VegMark veg={item.veg} />
                <h3 className="font-serif text-2xl flex-1">{item.name}</h3>
                <span className="font-serif text-2xl" aria-live="polite">{inr(item.price)}</span>
              </div>

              {item.drink ? (
                <ul className="mt-4 grid gap-1.5" aria-label="What is in the glass, top to bottom">
                  {[...item.drink.layers].reverse().map((l) => (
                    <li key={l.name} className="flex items-center gap-3 text-sm">
                      <span className="w-3 h-3 rounded-full ring-1 ring-cream-50/30" style={{ background: l.color }} />
                      <span className="flex-1 text-cream-100/85">{l.name}</span>
                      <span className="text-cream-100/55">{l.ml} ml</span>
                    </li>
                  ))}
                </ul>
              ) : item.ingredients && (
                <div className="mt-4 flex flex-wrap gap-1.5" aria-label="Ingredients">
                  {item.ingredients.map((g) => <span key={g} className="text-xs px-2.5 py-1 rounded-full bg-cream-50/10 text-cream-100/85">{g}</span>)}
                </div>
              )}

              <p className="mt-5 text-[.65rem] tracking-[.2em] uppercase text-latte-200">How we make it</p>
              <ol className="mt-2 grid grid-cols-3 gap-2">
                {item.steps.map((s, i) => (
                  <li key={s} className={`relative overflow-hidden rounded-xl p-3 text-xs leading-snug transition-colors duration-300 ${step === i ? 'bg-latte-200/20 text-cream-50 ring-1 ring-latte-200/60' : 'bg-cream-50/[.06] text-cream-100/85'}`}>
                    <span className="block font-serif text-lg text-latte-200 leading-none mb-1">{i + 1}</span>{s}
                    {food && <span className="absolute left-0 bottom-0 h-0.5 bg-latte-200" style={{ width: `${Math.min(1, Math.max(0, prog * 3 - i)) * 100}%` }} />}
                  </li>
                ))}
              </ol>

              <div className="mt-6 pt-5 border-t border-cream-50/10 flex items-center justify-between gap-4">
                <div className="flex items-center rounded-full ring-1 ring-cream-50/20">
                  <button aria-label="Fewer" onClick={() => setQty((q) => Math.max(1, q - 1))} className="w-9 h-9 grid place-items-center hover:text-latte-200"><Minus size={15} /></button>
                  <span className="w-6 text-center tabular-nums" aria-live="polite">{qty}</span>
                  <button aria-label="More" onClick={() => setQty((q) => Math.min(20, q + 1))} className="w-9 h-9 grid place-items-center hover:text-latte-200"><Plus size={15} /></button>
                </div>
                <button onClick={add} className="btn-latte">Add to order · {inr(item.price * qty)}</button>
              </div>
              <AnimatePresence>
                {added && (
                  <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3 text-sm text-emerald-300" role="status">
                    {added} added to your order.
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
