export const prefersReduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const isMobile = typeof window !== 'undefined' && window.innerWidth < 768
// Integrated / mobile GPUs (Intel UHD & Iris, Mali, Adreno...) run out of fill rate long before
// the CPU is busy, so on those every canvas renders at 1:1 pixels instead of retina.
function detectLowGPU() {
  if (typeof window === 'undefined') return false
  try {
    const gl = document.createElement('canvas').getContext('webgl')
    const ext = gl?.getExtension('WEBGL_debug_renderer_info')
    const name = ext && gl ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : ''
    gl?.getExtension('WEBGL_lose_context')?.loseContext() // free the probe context straight away
    return /intel|uhd|iris|mali|adreno|powervr|swiftshader|llvmpipe|basic render/i.test(name) || (navigator.hardwareConcurrency || 8) <= 4
  } catch {
    return true
  }
}
export const lowGPU = detectLowGPU()

// 3D canvas resolution: retina sharpness on capable GPUs; if frames drop we never go below MIN_DPR.
export const MAX_DPR = lowGPU ? 1 : isMobile ? 1.5 : 2
export const MIN_DPR = lowGPU ? 1 : isMobile ? 1.25 : 1.5

export const hasWebGL = () => {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

export const NAV: [string, string][] = [['Home', 'home'], ['Menu', 'menu'], ['About', 'origin'], ['Tea', 'tea'], ['Shop', 'luxury'], ['Contact', 'contact']]

// Drink recipes for the menu. Layers are listed bottom-up; `h` is the share of the glass height.
export interface Layer { name: string; color: string; h: number; ml: number }
export type Category = 'coffee' | 'tea'
export interface Drink { id: string; name: string; note: string; price: number; hot: boolean; ice?: boolean; layers: Layer[]; cat?: Category }

const L = {
  espresso: (h = .16, ml = 30): Layer => ({ name: 'Espresso', color: '#2a1208', h, ml }),
  milk: (h: number, ml: number): Layer => ({ name: 'Steamed milk', color: '#e6d6bc', h, ml }),
  foam: (h: number, ml: number): Layer => ({ name: 'Milk foam', color: '#f6efe4', h, ml })
}

export const MENU: Drink[] = [
  { id: 'espresso', name: 'Espresso', note: 'A short, intense double shot with a thick crema.', price: 140, hot: true, layers: [L.espresso(.18, 60)] },
  { id: 'americano', name: 'Americano', note: 'Espresso lengthened with hot water. Clean and bright.', price: 170, hot: true, layers: [L.espresso(.16, 60), { name: 'Hot water', color: '#3e1d0c', h: .52, ml: 180 }] },
  { id: 'cappuccino', name: 'Cappuccino', note: 'Equal thirds of espresso, milk and airy foam.', price: 210, hot: true, layers: [L.espresso(.18, 60), L.milk(.26, 60), L.foam(.3, 60)] },
  { id: 'latte', name: 'Caffè Latte', note: 'Mostly silky milk over a double shot, with a thin foam cap.', price: 230, hot: true, layers: [L.espresso(.16, 60), L.milk(.5, 180), L.foam(.12, 30)] },
  { id: 'mocha', name: 'Mocha', note: 'Dark chocolate, espresso and milk under whipped cream.', price: 260, hot: true, layers: [{ name: 'Chocolate', color: '#3b1a0d', h: .12, ml: 30 }, L.espresso(.16, 60), L.milk(.38, 120), { name: 'Whipped cream', color: '#fbf7f0', h: .16, ml: 40 }] },
  { id: 'iced', name: 'Iced Latte', note: 'Espresso poured over cold milk and ice.', price: 240, hot: false, ice: true, layers: [L.milk(.5, 180), L.espresso(.16, 60)] },
  { id: 'filter', name: 'Filter Coffee', note: 'South Indian style: chicory decoction and boiled milk, frothed high.', price: 120, hot: true, layers: [{ name: 'Decoction + milk', color: '#a9744a', h: .58, ml: 150 }, { name: 'Froth', color: '#e9d6b8', h: .14, ml: 30 }] }
]

const froth = (h = .08, ml = 20): Layer => ({ name: 'Froth', color: '#e6d3b4', h, ml })
export const TEA_MENU: Drink[] = [
  { id: 'masala', name: 'Masala Chai', note: 'Strong tea boiled with milk, ginger, cardamom and a little clove.', price: 90, hot: true, cat: 'tea', layers: [{ name: 'Spiced milk tea', color: '#b98a5c', h: .58, ml: 150 }, froth(.1, 25)] },
  { id: 'ginger', name: 'Ginger Tea', note: 'Adrak chai: lots of fresh crushed ginger for a warming bite.', price: 80, hot: true, cat: 'tea', layers: [{ name: 'Ginger milk tea', color: '#a8784a', h: .6, ml: 150 }, froth()] },
  { id: 'elaichi', name: 'Elaichi Tea', note: 'Light and fragrant, simmered with green cardamom.', price: 80, hot: true, cat: 'tea', layers: [{ name: 'Cardamom milk tea', color: '#c09466', h: .6, ml: 150 }, froth()] },
  { id: 'lemon', name: 'Lemon Tea', note: 'Black tea, no milk, brightened with fresh lemon and honey.', price: 70, hot: true, cat: 'tea', layers: [{ name: 'Black tea', color: '#9a4a12', h: .6, ml: 160 }, { name: 'Lemon & honey', color: '#c98a2a', h: .04, ml: 10 }] },
  { id: 'green', name: 'Green Tea', note: 'Unoxidised leaves steeped gently at 80°C. Grassy and clean.', price: 100, hot: true, cat: 'tea', layers: [{ name: 'Green tea', color: '#b3ac48', h: .64, ml: 170 }] },
  { id: 'iced-lemon', name: 'Iced Lemon Tea', note: 'Chilled black tea over ice with lemon and a touch of mint.', price: 120, hot: false, ice: true, cat: 'tea', layers: [{ name: 'Iced black tea', color: '#a5521a', h: .56, ml: 180 }] }
]
