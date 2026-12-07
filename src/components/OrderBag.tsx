import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Minus, Plus, ShoppingBag, X } from 'lucide-react'
import { useCart } from '../cart'
import { inr } from './format'
import { VegMark } from './VegMark'

// Floating order bag: appears once something is added; opens a drawer to review and place the order.
export default function OrderBag() {
  const cart = useCart()
  const [open, setOpen] = useState(false)
  const [placed, setPlaced] = useState(false)

  const place = () => { setPlaced(true); cart.clear(); setTimeout(() => { setPlaced(false); setOpen(false) }, 2800) }

  return (
    <>
      <AnimatePresence>
        {cart.count > 0 && !open && (
          <motion.button
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }}
            onClick={() => setOpen(true)}
            className="fixed z-[60] bottom-4 left-4 md:bottom-6 md:left-6 flex items-center gap-3 rounded-full bg-latte-200 text-espresso pl-4 pr-5 py-3 shadow-[0_12px_30px_-12px_rgba(0,0,0,.6)] font-medium"
          >
            <ShoppingBag size={18} /> {cart.count} item{cart.count > 1 ? 's' : ''} · {inr(cart.total)}
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[70] bg-black/40" onClick={() => setOpen(false)} />
            <motion.aside
              initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'tween', duration: .35 }}
              className="fixed z-[71] top-0 right-0 h-full w-full max-w-md bg-cream-100 text-espresso shadow-2xl flex flex-col" aria-label="Your order"
            >
              <div className="flex items-center justify-between px-6 py-5 border-b border-espresso/10">
                <h2 className="font-serif text-2xl">Your order</h2>
                <button onClick={() => setOpen(false)} aria-label="Close"><X /></button>
              </div>
              {placed ? (
                <div className="flex-1 grid place-items-center text-center px-8">
                  <div>
                    <p className="font-serif text-3xl">Thank you!</p>
                    <p className="mt-2 text-espresso/65">Your order has been placed (demo). It will be ready in about 15 minutes.</p>
                  </div>
                </div>
              ) : (
                <>
                  <ul className="flex-1 overflow-y-auto px-6 py-4 grid gap-3 content-start">
                    {cart.lines.length === 0 && <li className="text-espresso/60">Your bag is empty.</li>}
                    {cart.lines.map(({ item, qty }) => (
                      <li key={item.id} className="flex items-center gap-3 rounded-2xl bg-cream-50/70 px-4 py-3">
                        <VegMark veg={item.veg} />
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{item.name}</p>
                          <p className="text-sm text-espresso/55">{inr(item.price)} each</p>
                        </div>
                        <div className="flex items-center rounded-full ring-1 ring-espresso/15">
                          <button aria-label={`One less ${item.name}`} onClick={() => cart.setQty(item.id, qty - 1)} className="w-8 h-8 grid place-items-center"><Minus size={14} /></button>
                          <span className="w-5 text-center tabular-nums">{qty}</span>
                          <button aria-label={`One more ${item.name}`} onClick={() => cart.setQty(item.id, qty + 1)} className="w-8 h-8 grid place-items-center"><Plus size={14} /></button>
                        </div>
                        <span className="w-16 text-right tabular-nums">{inr(item.price * qty)}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="px-6 py-5 border-t border-espresso/10">
                    <div className="flex justify-between text-sm text-espresso/65"><span>Subtotal</span><span>{inr(cart.total)}</span></div>
                    <div className="flex justify-between text-sm text-espresso/65 mt-1"><span>GST (5%)</span><span>{inr(Math.round(cart.total * .05))}</span></div>
                    <div className="flex justify-between font-serif text-2xl mt-3"><span>Total</span><span>{inr(Math.round(cart.total * 1.05))}</span></div>
                    <button disabled={cart.count === 0} onClick={place} className="btn-espresso w-full mt-5 !py-3 disabled:opacity-40">Place order</button>
                  </div>
                </>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  )
}
