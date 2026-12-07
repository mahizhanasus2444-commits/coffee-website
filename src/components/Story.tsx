import { useMemo } from 'react'
import { motion } from 'framer-motion'
import { anchor } from '../anchors'
import { glassCupPhoto, topCupPhoto, url } from '../art'

const reveal = (d = 0) => ({
  initial: { opacity: 0, y: 40 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-12% 0px' },
  transition: { duration: .9, ease: [.22, 1, .36, 1], delay: d }
})

// Cream section the glass latte drops into: photo card, the cup, copy and two product blocks.
export default function Story() {
  const img = useMemo(() => ({ glass: url(glassCupPhoto(640, 760, 5)), a: url(topCupPhoto(640, 640, 11)), b: url(topCupPhoto(640, 640, 23)) }), [])
  return (
    <section id="story" className="relative bg-cream-100 overflow-hidden">
      {/* soft cream waves */}
      {/* gradients instead of CSS blur filters: same softness, no per-frame blur cost while scrolling */}
      <div aria-hidden className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse 30% 32% at 41% 36%, rgba(248,241,230,.85), transparent 70%), radial-gradient(ellipse 26% 30% at 92% 52%, rgba(230,214,191,.7), transparent 70%)' }} />

      <div className="relative z-20 px-[6vw] pt-6 pb-24 max-w-[1400px] mx-auto">
        <div className="grid md:grid-cols-[0.9fr_1.15fr_1fr] gap-8 md:gap-6 items-center">
          <motion.figure {...reveal()} className="relative">
            <img src={img.glass} alt="Layered latte in a glass mug on a cafe table" className="w-full aspect-[4/5] object-cover rounded-[18px] shadow-[0_24px_50px_-20px_rgba(60,35,15,.45)]" />
            <div ref={anchor('bean-s1')} className="absolute -right-4 -top-5 w-12 h-12" />
          </motion.figure>

          <div className="relative h-[44vh] md:h-[56vh]">
            <div ref={anchor('cup-story')} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[72%] aspect-[3/4]" />
            <div ref={anchor('bean-s2')} className="absolute left-[8%] bottom-[12%] w-10 h-10" />
          </div>

          <motion.div {...reveal(.1)} className="relative">
            <div aria-hidden className="absolute -top-16 right-0 font-serif italic text-[7rem] leading-none text-espresso/[.06] select-none">Coffee</div>
            <p className="font-serif text-espresso text-[clamp(1.5rem,2.2vw,2.2rem)] leading-snug">Slow-poured,<br />velvet-smooth,<br />made to order.</p>
            <p className="mt-4 text-espresso/65 max-w-xs leading-relaxed">Every latte starts with a double shot pulled at 93°C and milk steamed to a silky 60°C.</p>
            <div ref={anchor('bean-s3')} className="absolute right-[10%] -bottom-12 w-9 h-9" />
          </motion.div>
        </div>

        <div className="mt-14 grid sm:grid-cols-2 md:grid-cols-[1fr_1fr_0.9fr_0.9fr] gap-8 md:gap-6 items-end">
          <motion.div {...reveal()}>
            <p className="eyebrow text-latte-500">House favourite</p>
            <h3 className="font-serif text-espresso text-3xl mt-2">Signature Blends</h3>
            <p className="mt-3 text-espresso/65 leading-relaxed">Chocolatey Brazilian and bright Ethiopian beans, balanced for milk.</p>
            <button className="btn-espresso mt-5">Read More</button>
          </motion.div>
          <motion.div {...reveal(.08)}>
            <p className="eyebrow text-latte-500">Pulled to order</p>
            <h3 className="font-serif text-espresso text-3xl mt-2">Espresso Bar</h3>
            <p className="mt-3 text-espresso/65 leading-relaxed">Ristretto, cortado or flat white, made exactly the way you like it.</p>
            <button className="btn-outline mt-5">Read More</button>
          </motion.div>
          <motion.img {...reveal(.16)} src={img.a} alt="Latte art in a white cup, seen from above" className="w-full aspect-square object-cover rounded-[16px] shadow-[0_20px_40px_-20px_rgba(60,35,15,.5)]" />
          <motion.img {...reveal(.24)} src={img.b} alt="Cappuccino with a rosetta, seen from above" className="w-full aspect-square object-cover rounded-[16px] shadow-[0_20px_40px_-20px_rgba(60,35,15,.5)]" />
        </div>
      </div>
    </section>
  )
}
