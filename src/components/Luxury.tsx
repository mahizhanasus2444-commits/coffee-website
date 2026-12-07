import { useRef } from 'react'
import { motion } from 'framer-motion'
import { anchor } from '../anchors'
import { pinProgress, stage } from '../stage'
import { useScrollFrame } from '../scroll'

const rise = (d = 0) => ({
  initial: { opacity: 0, y: 30 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { duration: 1, ease: [.22, 1, .36, 1], delay: d }
})

// Pinned caramel hero: the latte lands on the pedestal while ice cubes fall in with scroll.
export default function Luxury() {
  const sec = useRef<HTMLElement>(null)
  useScrollFrame(() => { stage.lux = pinProgress(sec.current) })

  return (
    <section ref={sec} id="luxury" className="relative h-[180vh] bg-caramel-500">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <div aria-hidden className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 60% 55% at 50% 42%, #d8b48a 0%, #b88a5c 45%, #94683f 100%)' }} />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-[38%]" style={{ background: 'linear-gradient(180deg, transparent, rgba(90,58,30,.35))' }} />

        <div ref={anchor('lux-stage')} className="absolute left-[8%] right-[8%] top-[38%] bottom-[16%] md:left-[22%] md:right-[22%] md:top-[12%] md:bottom-[10%]" />

        <div className="relative z-20 h-full px-[6vw] pt-24 md:pt-0 flex flex-col md:flex-row md:items-center justify-between pointer-events-none">
          <motion.div {...rise()} className="max-w-[22rem] pointer-events-auto">
            <p className="eyebrow text-cream-50/85">Luxury Collection</p>
            <h2 className="font-serif text-cream-50 text-[clamp(2.4rem,4.4vw,4.6rem)] leading-[1.02] mt-3 drop-shadow-[0_2px_20px_rgba(80,45,15,.35)]">Luxury<br />Collection</h2>
            <p className="mt-4 text-cream-50/80 leading-relaxed hidden md:block">Single-origin espresso, house caramel and cold-pressed milk. A cup built like a dessert.</p>
            <button className="btn-ghost mt-6">Order Online</button>
          </motion.div>
          <motion.div {...rise(.15)} className="hidden md:block max-w-[16rem] pointer-events-auto text-right md:mt-[-10vh]">
            <h3 className="font-serif text-cream-50 text-2xl leading-snug">Irresistible<br />Indulgence</h3>
            <p className="mt-3 text-sm text-cream-50/75 leading-relaxed">Iced or hot, finished with a ribbon of salted caramel.</p>
            <button className="btn-ghost !py-2 !px-4 !text-xs mt-4">Learn More</button>
          </motion.div>
        </div>

        <div className="absolute z-20 bottom-[6%] inset-x-0 flex flex-col items-center gap-4">
          <button className="btn-ghost !px-10 !py-3">Order Online</button>
          <div className="flex gap-2" aria-hidden>{[0, 1, 2, 3, 4].map((i) => <span key={i} className={`h-1.5 rounded-full ${i === 2 ? 'w-5 bg-cream-50' : 'w-1.5 bg-cream-50/45'}`} />)}</div>
        </div>
        <div aria-hidden className="hidden md:flex absolute z-20 left-[2.2vw] top-1/2 -translate-y-1/2 flex-col gap-2.5">
          {[0, 1, 2].map((i) => <span key={i} className={`w-1.5 h-1.5 rounded-full ${i === 0 ? 'bg-cream-50' : 'bg-cream-50/40'}`} />)}
        </div>
      </div>
    </section>
  )
}
