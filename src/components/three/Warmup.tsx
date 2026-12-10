import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'

// Compiles every shader in the scene off the main thread (KHR_parallel_shader_compile) before
// the canvas draws its first frame, so a freshly built scene never freezes the page.
export default function Warmup({ onReady }: { onReady: () => void }) {
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    let live = true
    const done = () => { if (live) { live = false; onReady() } }
    // never wait forever: if compiling is slow (or unsupported), draw anyway after 4 s
    const t = window.setTimeout(done, 4000)
    try { gl.compileAsync(scene, camera).then(done, done) } catch { done() }
    return () => { live = false; clearTimeout(t) }
  }, [gl, scene, camera]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}
