import { useState } from 'react'
import { Menu, Search, X } from 'lucide-react'
import { scrollToId, useScrollFrame } from '../scroll'
import { pinProgress } from '../stage'
import { NAV } from '../data'

export default function Nav() {
  const [shown, setShown] = useState(false)
  const [solid, setSolid] = useState(false)
  const [open, setOpen] = useState(false)
  useScrollFrame(() => {
    const top = document.getElementById('top')
    const pinned = !!top && top.offsetHeight > window.innerHeight + 1
    setShown(!pinned || pinProgress(top) > .88)
    setSolid(window.scrollY > (top?.offsetHeight ?? 0) - 80)
  })
  const go = (id: string) => { setOpen(false); scrollToId(id) }

  return (
    <header className={`fixed top-0 inset-x-0 z-50 transition-all duration-500 ${shown ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-3 pointer-events-none'}`}>
      <nav aria-label="Main" className={`flex items-center justify-between px-[6vw] py-4 transition-colors duration-500 ${solid ? 'bg-[#2a190e]/90 shadow-[0_6px_24px_-12px_rgba(0,0,0,.5)]' : ''}`}>
        <button onClick={() => go('home')} className="text-left leading-none text-cream-50">
          <span className="font-serif text-2xl md:text-[1.7rem]">Brew &amp; Bite</span>
          <span className="block text-[.55rem] tracking-[.35em] mt-1 text-cream-100/70">CAFE · KITCHEN</span>
        </button>
        <ul className="hidden md:flex gap-9 text-[.82rem] text-cream-100/85">
          {NAV.map(([l, id], i) => (
            <li key={l}><button onClick={() => go(id)} className={`relative py-1 hover:text-cream-50 transition-colors after:absolute after:left-0 after:-bottom-0.5 after:h-px after:bg-latte-200 after:transition-all ${i === 0 ? 'text-cream-50 after:w-full' : 'after:w-0 hover:after:w-full'}`}>{l}</button></li>
          ))}
        </ul>
        <div className="flex items-center gap-4 text-cream-50">
          <button aria-label="Search" className="hidden md:block hover:text-latte-200 transition-colors"><Search size={17} /></button>
          <button onClick={() => go('luxury')} className="btn-latte !py-2 !px-5 !text-xs">Order Now</button>
          <button className="md:hidden" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
        </div>
      </nav>
      {open && (
        <ul className="md:hidden mx-4 rounded-2xl bg-[#2a190e]/95 p-5 grid gap-3 text-cream-50">
          {NAV.map(([l, id]) => <li key={l}><button className="w-full text-left py-1" onClick={() => go(id)}>{l}</button></li>)}
        </ul>
      )}
    </header>
  )
}
