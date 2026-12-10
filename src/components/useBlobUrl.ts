import { useEffect, useState } from 'react'
import { blobUrl } from '../art'

// A painted canvas as an <img> URL, made after first paint and JPEG-encoded off the main thread.
export function useBlobUrl(make: () => HTMLCanvasElement, q?: number) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    let live = true
    blobUrl(make(), q).then((u) => { if (live) setSrc(u) })
    return () => { live = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return src
}
