import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

// Dev-only: lets automated screenshots step scroll effects and WebGL frames manually
// when the browser throttles requestAnimationFrame (e.g. a background tab).
if (import.meta.env.DEV) {
  Promise.all([import('framer-motion'), import('./scroll')]).then(([fm, scroll]) => {
    Object.assign(window, {
      __step: (n = 4) => {
        fm.MotionGlobalConfig.skipAnimations = true
        const roots = (window as unknown as { __roots?: Set<(t: number) => void> }).__roots
        for (let i = 0; i < n; i++) { scroll.pumpScroll(); roots?.forEach((f) => f(performance.now() + i * 16)) }
      }
    })
  })
}

createRoot(document.getElementById('root')!).render(<App />)
