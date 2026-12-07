import { Component, Suspense, lazy, useEffect, type ReactNode } from 'react'
import { hasWebGL } from './data'
import { initSmoothScroll } from './scroll'
import Nav from './components/Nav'
import Story from './components/Story'
import Luxury from './components/Luxury'
import Footer from './components/Footer'
import AutoTour from './components/AutoTour'
import OrderBag from './components/OrderBag'
import { CartProvider } from './cart'

const IntroHero = lazy(() => import('./components/IntroHero'))
const CoffeeStage = lazy(() => import('./components/three/CoffeeStage'))
// The bean-to-cup journey: powder -> brew -> menu (each loads its own 3D scene on demand)
const Origin = lazy(() => import('./components/Origin'))
const Brew = lazy(() => import('./components/Brew'))
const Tea = lazy(() => import('./components/Tea'))
const Menu = lazy(() => import('./components/Menu'))

// If WebGL fails at runtime, keep the page and drop only the 3D layer.
class Boundary extends Component<{ children: ReactNode }, { err: boolean }> {
  state = { err: false }
  static getDerivedStateFromError() { return { err: true } }
  render() { return this.state.err ? null : this.props.children }
}

export default function App() {
  const gl = hasWebGL()
  useEffect(() => initSmoothScroll(), [])
  return (
    <CartProvider>
      <Nav />
      <AutoTour />
      <OrderBag />
      {gl && <Boundary><Suspense fallback={null}><CoffeeStage /></Suspense></Boundary>}
      <main>
        <Suspense fallback={<section className="h-[100svh] bg-espresso" />}><IntroHero gl={gl} /></Suspense>
        <Story />
        <Luxury />
        <Suspense fallback={<section className="h-[300vh] bg-espresso" />}><Origin gl={gl} /></Suspense>
        <Suspense fallback={<section className="h-[280vh] bg-espresso" />}><Brew gl={gl} /></Suspense>
        <Suspense fallback={<section className="h-[580vh] bg-espresso" />}><Tea gl={gl} /></Suspense>
        <Suspense fallback={<section className="h-[900px] bg-cream-100" />}><Menu gl={gl} /></Suspense>
      </main>
      <Footer />
    </CartProvider>
  )
}
