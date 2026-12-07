import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'

// Dev-only: registers this canvas so window.__step() can render frames on demand.
const roots = new Set<(t: number) => void>()
if (import.meta.env.DEV) Object.assign(window, { __roots: roots })

export default function DevStep() {
  const advance = useThree((s) => s.advance)
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const f = (t: number) => advance(t, true)
    roots.add(f)
    return () => { roots.delete(f) }
  }, [advance])
  return null
}
