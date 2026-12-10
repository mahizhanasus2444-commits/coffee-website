// Procedural "photography" painted on canvas, so the site ships with no stock images.
// Every painter is deterministic (seeded) so the DOM hero and the laptop screen match.

type Ctx = CanvasRenderingContext2D

const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  return [c, c.getContext('2d')!] as const
}

function rng(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
}

const cache = new Map<string, HTMLCanvasElement>()
const memo = (key: string, make: () => HTMLCanvasElement) => {
  let c = cache.get(key)
  if (!c) { c = make(); cache.set(key, c) }
  return c
}
export const url = (c: HTMLCanvasElement, q = .86) => c.toDataURL('image/jpeg', q)

/** an object URL for a painted canvas, encoded off the main thread (resolves to '' on failure) */
const blobUrls = new Map<HTMLCanvasElement, Promise<string>>()
export const blobUrl = (c: HTMLCanvasElement, q = .86) => {
  let p = blobUrls.get(c)
  if (!p) { p = new Promise((res) => c.toBlob((b) => res(b ? URL.createObjectURL(b) : ''), 'image/jpeg', q)); blobUrls.set(c, p) }
  return p
}

// ---------- wood ----------
export function wood(w = 1024, h = 512, seed = 7, tone = 1) {
  return memo(`wood${w}x${h}-${seed}-${tone}`, () => {
    const [c, g] = canvas(w, h)
    const r = rng(seed)
    const base = g.createLinearGradient(0, 0, 0, h)
    base.addColorStop(0, `rgb(${92 * tone},${60 * tone},${38 * tone})`)
    base.addColorStop(1, `rgb(${70 * tone},${44 * tone},${27 * tone})`)
    g.fillStyle = base; g.fillRect(0, 0, w, h)
    const planks = 4
    for (let p = 0; p < planks; p++) {
      const y0 = (p / planks) * h, ph = h / planks
      g.fillStyle = `rgba(${r() > .5 ? '255,220,180' : '20,10,4'},${.04 + r() * .05})`
      g.fillRect(0, y0, w, ph)
      for (let i = 0; i < 70; i++) {
        const y = y0 + r() * ph, amp = 1 + r() * 5, freq = .002 + r() * .01, ph2 = r() * 9
        g.strokeStyle = r() > .5 ? `rgba(30,16,8,${.12 + r() * .25})` : `rgba(190,140,95,${.06 + r() * .12})`
        g.lineWidth = .6 + r() * 1.8
        g.beginPath()
        for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x * freq + ph2) * amp + Math.sin(x * freq * 3.1) * amp * .3)
        g.stroke()
      }
      for (let k = 0; k < 2; k++) { // knots
        const kx = r() * w, ky = y0 + ph * (.3 + r() * .4)
        for (let s = 10; s > 0; s--) {
          g.strokeStyle = `rgba(35,18,8,${.08})`; g.lineWidth = 1
          g.beginPath(); g.ellipse(kx, ky, s * 4, s * 1.2, 0, 0, 7); g.stroke()
        }
      }
      g.fillStyle = 'rgba(15,8,3,.55)'; g.fillRect(0, y0 + ph - 2, w, 2)
    }
    return c
  })
}

// ---------- coffee bean (2D) ----------
function bean2d(g: Ctx, x: number, y: number, s: number, a: number) {
  g.save(); g.translate(x, y); g.rotate(a)
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(s * .15, s * .2, s, s * .7, 0, 0, 7); g.fill()
  const gr = g.createRadialGradient(-s * .3, -s * .3, s * .1, 0, 0, s * 1.1)
  gr.addColorStop(0, '#8a5530'); gr.addColorStop(.6, '#4f2b15'); gr.addColorStop(1, '#2a160a')
  g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, s, s * .7, 0, 0, 7); g.fill()
  g.strokeStyle = '#1c0e05'; g.lineWidth = s * .14
  g.beginPath(); g.moveTo(-s * .8, 0); g.bezierCurveTo(-s * .3, -s * .25, s * .3, s * .25, s * .8, 0); g.stroke()
  g.restore()
}

// ---------- blurred cafe interior ----------
export function cafe(w = 1600, h = 1000, withTable = true, seed = 3) {
  return memo(`cafe${w}x${h}-${withTable}-${seed}`, () => {
    const [c, g] = canvas(w, h)
    // The room is blurred anyway, so it is painted at a quarter of the size (16x fewer pixels to
    // fill and blur) and scaled up; the drawing code still works in full-size coordinates.
    const Q = 4
    const [b, bg] = canvas(Math.ceil(w / Q), Math.ceil(h / Q))
    bg.scale(1 / Q, 1 / Q)
    const r = rng(seed)
    // back wall: brick left, window light right
    const wall = bg.createLinearGradient(0, 0, w, 0)
    wall.addColorStop(0, '#3b2419'); wall.addColorStop(.45, '#5a3a28'); wall.addColorStop(.7, '#8a7158'); wall.addColorStop(1, '#c9b8a0')
    bg.fillStyle = wall; bg.fillRect(0, 0, w, h)
    for (let y = 0; y < h * .7; y += 26) for (let x = (y / 26) % 2 ? 0 : 30; x < w * .45; x += 62) {
      bg.fillStyle = `rgba(${120 + r() * 50},${55 + r() * 25},${40 + r() * 15},${.25 + r() * .2})`
      bg.fillRect(x, y, 56, 21)
    }
    // windows
    for (let i = 0; i < 3; i++) {
      const x = w * (.58 + i * .15), ww = w * .12
      const wg = bg.createLinearGradient(0, 0, 0, h * .7)
      wg.addColorStop(0, '#f4eadb'); wg.addColorStop(1, '#d9c7aa')
      bg.fillStyle = wg; bg.fillRect(x, h * .02, ww, h * .62)
      bg.fillStyle = 'rgba(120,130,110,.35)'; bg.fillRect(x + ww * .1, h * .25, ww * .8, h * .3)
      bg.fillStyle = '#3c2a1e'; bg.fillRect(x + ww, 0, w * .03, h * .7)
    }
    // shelves with jars
    for (let s = 0; s < 3; s++) {
      const y = h * (.18 + s * .16)
      bg.fillStyle = '#2a1a10'; bg.fillRect(w * .04, y, w * .3, 8)
      for (let j = 0; j < 9; j++) {
        bg.fillStyle = r() > .5 ? '#a98a63' : '#6d4d33'
        bg.fillRect(w * .05 + j * w * .032, y - 40 - r() * 20, w * .02, 40 + r() * 20)
      }
    }
    // plants
    for (let i = 0; i < 14; i++) {
      bg.fillStyle = `rgba(${70 + r() * 30},${88 + r() * 30},${55 + r() * 20},.55)`
      bg.beginPath(); bg.ellipse(w * (.38 + r() * .2), h * (.28 + r() * .15), 30 + r() * 40, 18 + r() * 25, r() * 3, 0, 7); bg.fill()
    }
    // pendant lamps
    ;[[.2, .08], [.5, .05], [.78, .1]].forEach(([lx, ly]) => {
      bg.strokeStyle = '#1a100a'; bg.lineWidth = 3
      bg.beginPath(); bg.moveTo(w * lx, 0); bg.lineTo(w * lx, h * ly); bg.stroke()
      bg.fillStyle = '#20150e'; bg.beginPath(); bg.ellipse(w * lx, h * ly + 30, 90, 40, 0, Math.PI, 0); bg.fill()
      const glow = bg.createRadialGradient(w * lx, h * ly + 34, 4, w * lx, h * ly + 34, 220)
      glow.addColorStop(0, 'rgba(255,214,150,.95)'); glow.addColorStop(.25, 'rgba(255,190,110,.35)'); glow.addColorStop(1, 'rgba(255,170,90,0)')
      bg.fillStyle = glow; bg.fillRect(0, 0, w, h)
    })
    // blur the whole room
    const [s2, sg] = canvas(b.width, b.height)
    sg.filter = `blur(${Math.max(1, Math.round(w / 140 / Q))}px)`
    sg.drawImage(b, 0, 0)
    g.imageSmoothingQuality = 'high'
    g.drawImage(s2, 0, 0, w, h)
    // bokeh dots
    for (let i = 0; i < 26; i++) {
      const x = r() * w, y = r() * h * .6, s = 8 + r() * 30
      const bk = g.createRadialGradient(x, y, 0, x, y, s)
      bk.addColorStop(0, 'rgba(255,220,170,.45)'); bk.addColorStop(1, 'rgba(255,220,170,0)')
      g.fillStyle = bk; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill()
    }
    if (withTable) {
      const ty = h * .64
      const tw = wood(1024, 512, seed + 4)
      g.save()
      g.beginPath(); g.moveTo(0, ty); g.lineTo(w, ty); g.lineTo(w, h); g.lineTo(0, h); g.clip()
      g.filter = 'blur(1px)'
      g.drawImage(tw, 0, ty, w, h - ty)
      g.filter = 'none'
      const sh = g.createLinearGradient(0, ty, 0, h)
      sh.addColorStop(0, 'rgba(255,220,180,.18)'); sh.addColorStop(.08, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(10,5,2,.45)')
      g.fillStyle = sh; g.fillRect(0, ty, w, h - ty)
      g.restore()
    }
    // warm vignette
    const vg = g.createRadialGradient(w / 2, h / 2, h * .3, w / 2, h / 2, w * .75)
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(25,12,5,.55)')
    g.fillStyle = vg; g.fillRect(0, 0, w, h)
    return c
  })
}

// ---------- latte art (top view of the foam) ----------
export function latteArt(size = 512) {
  return memo(`art${size}`, () => {
    const [c, g] = canvas(size, size)
    const m = size / 2
    const crema = g.createRadialGradient(m, m, size * .1, m, m, m)
    crema.addColorStop(0, '#b97a45'); crema.addColorStop(.8, '#9a5e31'); crema.addColorStop(1, '#6e3e1c')
    g.fillStyle = crema; g.fillRect(0, 0, size, size)
    g.fillStyle = '#f6ecdc'
    // stacked rosetta leaves
    for (let i = 0; i < 6; i++) {
      const y = m + size * .22 - i * size * .075, s = size * (.3 - i * .035)
      g.beginPath()
      g.moveTo(m, y + s * .35)
      g.bezierCurveTo(m - s * 1.1, y - s * .1, m - s * .5, y - s * .75, m, y - s * .2)
      g.bezierCurveTo(m + s * .5, y - s * .75, m + s * 1.1, y - s * .1, m, y + s * .35)
      g.fill()
      g.fillStyle = i % 2 ? '#f6ecdc' : '#efe0c8'
    }
    g.strokeStyle = '#a8693a'; g.lineWidth = size * .012
    g.beginPath(); g.moveTo(m, size * .2); g.lineTo(m, size * .78); g.stroke()
    return c
  })
}

// ---------- top-down cup photo ----------
export function topCupPhoto(w = 640, h = 640, seed = 11) {
  return memo(`top${w}-${seed}`, () => {
    const [c, g] = canvas(w, h)
    const r = rng(seed)
    g.drawImage(wood(1024, 512, seed, .85), 0, 0, w * 1.6, h)
    const cx = w * (.48 + r() * .06), cy = h * (.5 + r() * .06), R = Math.min(w, h) * .3
    g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(cx + 18, cy + 22, R * 1.45, R * 1.4, 0, 0, 7); g.fill()
    const sau = g.createRadialGradient(cx - R * .4, cy - R * .4, R * .2, cx, cy, R * 1.45)
    sau.addColorStop(0, '#ffffff'); sau.addColorStop(1, '#d9d2c8')
    g.fillStyle = sau; g.beginPath(); g.arc(cx, cy, R * 1.4, 0, 7); g.fill()
    g.fillStyle = '#e8e2d9'; g.beginPath(); g.ellipse(cx + R * 1.05, cy + R * .1, R * .32, R * .14, .2, 0, 7); g.fill()
    g.fillStyle = '#fbf8f3'; g.beginPath(); g.arc(cx, cy, R * 1.04, 0, 7); g.fill()
    g.save(); g.beginPath(); g.arc(cx, cy, R * .9, 0, 7); g.clip()
    g.translate(cx, cy); g.rotate((r() - .5) * .8)
    g.drawImage(latteArt(512), -R * .9, -R * .9, R * 1.8, R * 1.8)
    g.restore()
    for (let i = 0; i < 9; i++) bean2d(g, r() * w, r() > .5 ? r() * h * .2 : h - r() * h * .2, w * .022, r() * 6)
    return c
  })
}

// ---------- side view: glass latte on a table ----------
export function glassCupPhoto(w = 640, h = 760, seed = 5) {
  return memo(`glass${w}-${seed}`, () => {
    const [c, g] = canvas(w, h)
    const r = rng(seed)
    g.drawImage(cafe(800, 600, false, seed), -w * .2, 0, w * 1.6, h * .75)
    const ty = h * .62
    g.drawImage(wood(1024, 512, seed + 2), 0, ty, w * 1.5, h - ty)
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, ty, w, 6)
    const cx = w * .5, top = h * .3, bot = h * .74, gw = w * .34
    g.fillStyle = '#f2ede6'; g.beginPath(); g.ellipse(cx, bot + 6, gw * .95, gw * .2, 0, 0, 7); g.fill()
    const layers: [number, string][] = [[0, '#3a1f10'], [.35, '#6b3d1e'], [.55, '#b27c4c'], [.8, '#d9b48a'], [.9, '#f1e3cd']]
    const lg = g.createLinearGradient(0, bot, 0, top)
    layers.forEach(([k, col]) => lg.addColorStop(k, col))
    g.fillStyle = lg
    g.beginPath(); g.moveTo(cx - gw / 2, top); g.lineTo(cx - gw / 2 + 6, bot - 20); g.quadraticCurveTo(cx, bot + 6, cx + gw / 2 - 6, bot - 20); g.lineTo(cx + gw / 2, top); g.fill()
    g.fillStyle = '#f6ecdc'; g.beginPath(); g.ellipse(cx, top, gw / 2, gw * .1, 0, 0, 7); g.fill()
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 4
    g.beginPath(); g.moveTo(cx - gw / 2 - 4, top - 14); g.lineTo(cx - gw / 2 + 2, bot - 16); g.stroke()
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 10
    g.beginPath(); g.ellipse(cx + gw / 2 + gw * .18, (top + bot) / 2 - 10, gw * .17, gw * .32, 0, -1.4, 1.4); g.stroke()
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(cx - gw / 2 + 10, top + 10, 8, bot - top - 40)
    for (let i = 0; i < 8; i++) bean2d(g, w * (.1 + r() * .8), ty + (h - ty) * (.35 + r() * .55), w * .025, r() * 6)
    return c
  })
}

// ---------- burlap ----------
export function burlap(size = 512) {
  return memo(`burlap${size}`, () => {
    const [c, g] = canvas(size, size)
    const r = rng(21)
    g.fillStyle = '#9c8a6e'; g.fillRect(0, 0, size, size)
    for (let i = 0; i < size; i += 6) {
      g.fillStyle = `rgba(60,45,28,${.15 + r() * .2})`; g.fillRect(i, 0, 2 + r() * 2, size)
      g.fillStyle = `rgba(210,195,165,${.12 + r() * .15})`; g.fillRect(0, i, size, 2 + r() * 2)
    }
    return c
  })
}

// ---------- soft round sprite (steam / bokeh) ----------
export function softDot(size = 128) {
  return memo(`dot${size}`, () => {
    const [c, g] = canvas(size, size)
    const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.4, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = gr; g.fillRect(0, 0, size, size)
    return c
  })
}

// ---------- the coffee site, painted for the laptop screen ----------
export function siteScreen(w = 1600, h = 1000) {
  return memo(`screen${w}`, () => {
    const [c, g] = canvas(w, h)
    const heroH = h * .72
    // same crop as the DOM hero's object-cover
    const src = cafe(2400, 1500, true, 3), sh = src.width * (heroH / w)
    g.drawImage(src, 0, (src.height - sh) / 2, src.width, sh, 0, 0, w, heroH)
    g.fillStyle = 'rgba(30,18,10,.28)'; g.fillRect(0, 0, w, heroH)
    // nav
    g.fillStyle = '#f5ead8'; g.font = `600 ${w * .028}px "Playfair Display", serif`; g.fillText('Brew & Bite', w * .05, h * .075)
    g.font = `${w * .008}px Inter, sans-serif`; g.fillText('CAFE · KITCHEN', w * .052, h * .095)
    g.font = `500 ${w * .011}px Inter, sans-serif`
    ;['Home', 'Menu', 'About', 'Shop', 'Contact'].forEach((t, i) => g.fillText(t, w * (.36 + i * .065), h * .072))
    g.fillStyle = '#d9b98f'; g.beginPath(); g.roundRect(w * .85, h * .045, w * .1, h * .045, h * .03); g.fill()
    g.fillStyle = '#3a2416'; g.font = `600 ${w * .011}px Inter, sans-serif`; g.fillText('Order Now', w * .868, h * .074)
    // headline
    g.fillStyle = '#e9d8bf'; g.font = `600 ${w * .009}px Inter, sans-serif`; g.fillText('FRESHLY ROASTED  ·  SINCE 1998', w * .06, h * .24)
    g.fillStyle = '#fbf3e6'; g.font = `500 ${w * .05}px "Playfair Display", serif`
    g.fillText('Crafted Coffee', w * .06, h * .32); g.fillText('Culture', w * .06, h * .39)
    g.fillStyle = 'rgba(245,234,216,.75)'; g.font = `${w * .011}px Inter, sans-serif`
    g.fillText('Small-batch beans, roasted every morning and', w * .06, h * .44)
    g.fillText('poured by people who care about every cup.', w * .06, h * .465)
    g.fillStyle = '#d9b98f'; g.beginPath(); g.roundRect(w * .06, h * .5, w * .085, h * .045, h * .03); g.fill()
    g.fillStyle = '#3a2416'; g.font = `600 ${w * .011}px Inter, sans-serif`; g.fillText('Read More', w * .072, h * .529)
    // (the glass latte, saucer cup and beans are rendered in 3D on top of this image)
    // dots
    for (let i = 0; i < 4; i++) { g.fillStyle = i === 0 ? '#f5ead8' : 'rgba(245,234,216,.4)'; g.beginPath(); g.arc(w * (.47 + i * .02), h * .66, 4, 0, 7); g.fill() }
    // cream section peeking below (mirrors the DOM band under the hero)
    g.fillStyle = '#ede4d6'; g.fillRect(0, heroH, w, h - heroH)
    const blob = g.createRadialGradient(w * .95, heroH, 0, w * .95, heroH, w * .3)
    blob.addColorStop(0, 'rgba(248,241,230,.9)'); blob.addColorStop(1, 'rgba(248,241,230,0)')
    g.fillStyle = blob; g.fillRect(0, heroH, w, h - heroH)
    g.fillStyle = '#9a7452'; g.font = `600 ${w * .0075}px Inter, sans-serif`; g.fillText('OUR SIGNATURE', w * .5, heroH + h * .075)
    g.fillStyle = '#2a190e'; g.font = `500 ${w * .03}px "Playfair Display", serif`; g.fillText('Fresh Coffee, Every Day', w * .5, heroH + h * .125)
    return c
  })
}
