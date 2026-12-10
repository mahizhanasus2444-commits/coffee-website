export default function Footer() {
  return (
    <footer id="contact" className="relative z-20 bg-espresso text-cream-100/75 px-[6vw] py-16">
      <div className="max-w-[1400px] mx-auto grid md:grid-cols-[1.4fr_1fr_1fr] gap-10">
        <div>
          <div className="font-serif text-3xl text-cream-50">Brew &amp; Bite</div>
          <div className="text-[.55rem] tracking-[.35em] mt-1">CAFE · KITCHEN</div>
          <p className="mt-5 max-w-sm text-sm leading-relaxed">Roasted in small batches and served with care since 1998.</p>
        </div>
        <div className="text-sm leading-7">
          <p className="eyebrow text-latte-200 mb-3">Visit</p>
          <p>12 Bean Street</p>
          <p>Open daily, 7am – 9pm</p>
        </div>
        <div className="text-sm leading-7">
          <p className="eyebrow text-latte-200 mb-3">Contact</p>
          <p>hello@brewandbite.example</p>
          <p>+91 00000 00000</p>
        </div>
      </div>
      <p className="max-w-[1400px] mx-auto mt-12 pt-6 border-t border-cream-100/10 text-xs">© {new Date().getFullYear()} Brew &amp; Bite. Demo website.</p>
    </footer>
  )
}
