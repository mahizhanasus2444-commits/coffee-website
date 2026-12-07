import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { FresnelGlassMaterial, IceCube } from '../Coffee'
import { leafGeometry } from '../../../three/geometry'
import type { JuiceProps } from '../../../menu'
import { canvasTex, glossy, rng, v2 } from './common'
import { Blender, Board, Knife, STATION, seg, useMake, type BlendState } from './kitchen'
import { streamGeo, useStreamMaterial } from '../BrewScene'

const H = 1.5, R0 = .3, R1 = .37 // tall tumbler: height, bottom & top radius
const lerpN = (a: number, b: number, k: number) => a + (b - a) * k

function citrusWheel(flesh: string, rind: string) {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = rind; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill()
    g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.fill()
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2
      g.fillStyle = flesh; g.beginPath(); g.moveTo(128 + Math.cos(a + .05) * 10, 128 + Math.sin(a + .05) * 10)
      g.arc(128, 128, 104, a + .05, a + Math.PI / 5 - .05); g.closePath(); g.fill()
    }
  })
}

// colour of the fruit's skin and flesh, used for the cutting step
const FRUIT: Record<JuiceProps['garnish'], [string, string]> = {
  orange: ['#f08a1c', '#f7a43a'], lemon: ['#b9cf3a', '#e4ef9a'], watermelon: ['#3f8f3a', '#e8435a'], mango: ['#e9a92a', '#f7c043'], cherry: ['#3b1d10', '#5a3320']
}

export default function Juice({ p }: { p: JuiceProps }) {
  const t = useMake()
  const liquid = useRef<THREE.Mesh>(null)
  const halves = useRef<(THREE.Group | null)[]>([])
  const knife = useRef<THREE.Group>(null)
  const stream = useRef<THREE.Mesh>(null)
  const lip = useRef<THREE.Object3D | null>(null)
  const blend = useRef<BlendState>({ fill: 0, color: new THREE.Color(p.color), spin: 0, jar: new THREE.Vector3(), tilt: 0 })
  const streamMat = useStreamMaterial(p.color, '#ffffff', .006)
  const streamGeom = useMemo(() => streamGeo(.035), [])
  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), q: new THREE.Quaternion(), up: new THREE.Vector3(0, 1, 0) }), [])
  const [skin, flesh] = FRUIT[p.garnish]
  const CUT = new THREE.Vector3(1.05, .1, .45) // fruit board spot
  const top = useRef<THREE.Group>(null)
  const finish = useRef<THREE.Group>(null)
  const bubbles = useRef<THREE.InstancedMesh>(null)
  const glassGeo = useMemo(() => new THREE.LatheGeometry([v2(0, .06), v2(R0 - .02, .06), v2(R0, 0), v2(R0 + .015, 0), v2(R1 + .012, H), v2(R1, H), v2(R0 - .01, .08)], 72), [])
  const liqGeo = useMemo(() => { const g = new THREE.CylinderGeometry(R1 - .02, R0 - .02, 1, 56); g.translate(0, .5, 0); return g }, [])
  const liqMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: p.color, roughness: p.shake ? .55 : .15, clearcoat: p.shake ? .2 : .8, transparent: !p.shake, opacity: p.soda ? .7 : .95 }), [p.color, p.shake, p.soda])
  const straw = useMemo(() => canvasTex(64, 256, (g) => {
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#ffffff' : (p.shake ? '#c0392b' : '#2e86c1'); g.fillRect(0, i * 16, 64, 16) }
  }), [p.shake])
  const fill = p.shake ? .78 : .72
  const garnish = useMemo(() => {
    if (p.garnish === 'orange') return citrusWheel('#f39c12', '#e67e22')
    if (p.garnish === 'lemon') return citrusWheel('#d4e157', '#9ccc65')
    return null
  }, [p.garnish])
  const bubbleSeeds = useMemo(() => { const r = rng(9); return Array.from({ length: 40 }, () => [(r() - .5) * .45, r(), (r() - .5) * .45, .012 + r() * .014]) }, [])
  const m = useMemo(() => new THREE.Matrix4(), []), q = useMemo(() => new THREE.Quaternion(), []), v = useMemo(() => new THREE.Vector3(), []), s = useMemo(() => new THREE.Vector3(), [])

  useFrame(({ clock }, dt) => {
    const k = t.current, time = clock.elapsedTime
    // 1. cut: the knife halves the fruit on the board
    const cut = seg(k, .1, .2), apart = seg(k, .2, .28)
    if (knife.current) {
      knife.current.visible = k > .06 && k < .3
      knife.current.position.set(CUT.x - .2, .75 - cut * .5, CUT.z)
      knife.current.rotation.set(0, Math.PI / 2, -.3)
    }
    // 2. blend: the halves fly into the jar, the blade spins and the jar fills
    halves.current.forEach((h, i) => {
      if (!h) return
      const fly = seg(k, .36 + i * .03, .44 + i * .03)
      h.visible = k < .47
      const side = i ? 1 : -1
      tmp.a.set(CUT.x + side * apart * .18, CUT.y + .22, CUT.z)
      tmp.b.set(STATION.x, 1.35, STATION.z)
      h.position.lerpVectors(tmp.a, tmp.b, fly)
      h.position.y += Math.sin(fly * Math.PI) * .6
      // the halves rock open so the cut flesh shows, then tumble into the jar
      h.rotation.set(0, 0, -side * apart * .5 + fly * 4)
    })
    const b = blend.current
    b.spin = seg(k, .46, .5) * (1 - seg(k, .6, .63))
    b.fill = seg(k, .47, .62) * (1 - seg(k, .74, .9))
    // 3. pour: the jar lifts over the glass and tips; the glass fills; garnish goes on
    const lift = seg(k, .66, .73) * (1 - seg(k, .9, .95))
    b.jar.set(lift * .4, lift * 1.45, 0) // lifted so the tipped spout sits over the glass
    b.tilt = seg(k, .72, .76) * (1 - seg(k, .88, .91)) * 1.25
    const pouring = k > .74 && k < .9
    if (stream.current && lip.current) {
      stream.current.visible = pouring
      if (pouring) {
        lip.current.getWorldPosition(tmp.a)
        tmp.b.set(lerpN(tmp.a.x, 0, .6), .1 + H * fill * seg(k, .74, .9), 0)
        stream.current.position.copy(tmp.a)
        tmp.q.setFromUnitVectors(tmp.up, tmp.a.clone().sub(tmp.b).normalize())
        stream.current.quaternion.copy(tmp.q)
        stream.current.scale.set(1, tmp.a.distanceTo(tmp.b), 1)
      }
    }
    streamMat.uniforms.uTime.value = time
    void dt
    const h = Math.max(.001, H * fill * seg(k, .74, .9))
    if (liquid.current) { liquid.current.scale.y = h; liquid.current.visible = h > .01 }
    if (top.current) { top.current.position.y = .08 + h; top.current.visible = k > .91 }
    if (finish.current) finish.current.visible = k > .93
    if (bubbles.current) {
      bubbles.current.visible = !!p.soda && k > .3
      bubbleSeeds.forEach(([x, o, z, r], i) => {
        const y = .1 + ((o + clock.elapsedTime * .35) % 1) * h
        bubbles.current!.setMatrixAt(i, m.compose(v.set(x, y, z), q, s.setScalar(r)))
      })
      bubbles.current.instanceMatrix.needsUpdate = true
      bubbles.current.visible = !!p.soda && k > .8
    }
  })

  const cream = glossy('#fbf6ee', .7, .2)
  const skinMat = useMemo(() => glossy(skin, .35, .5), [skin]), fleshMat = useMemo(() => glossy(flesh, .5, .4), [flesh])
  return (
    <group>
      {/* kitchen: fruit board, knife, blender and the pour */}
      <group position={[CUT.x, 0, CUT.z]} scale={[.55, 1, .55]}><Board /></group>
      {[0, 1].map((i) => (
        <group key={i} ref={(g) => { halves.current[i] = g }}>
          <mesh material={skinMat} rotation-z={i ? -Math.PI / 2 : Math.PI / 2}><sphereGeometry args={[.22, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
          <mesh material={fleshMat} rotation-y={i ? -Math.PI / 2 : Math.PI / 2}><circleGeometry args={[.215, 32]} /></mesh>
        </group>
      ))}
      <group ref={knife} visible={false}><Knife /></group>
      <group position={[STATION.x, 0, STATION.z]}><Blender s={blend} lip={lip} /></group>
      <mesh ref={stream} geometry={streamGeom} material={streamMat} visible={false} />

      <mesh geometry={glassGeo}><FresnelGlassMaterial /></mesh>
      <mesh ref={liquid} geometry={liqGeo} material={liqMat} position-y={.08} scale-y={.001} />
      <instancedMesh ref={bubbles} args={[undefined, undefined, bubbleSeeds.length]} visible={false}>
        <sphereGeometry args={[1, 8, 6]} /><meshPhysicalMaterial color="#ffffff" roughness={.1} transparent opacity={.6} />
      </instancedMesh>

      {/* what sits on top of the drink: ice, cream & drizzle */}
      <group ref={top} visible={false}>
        {p.ice && [[-.12, 0, .08], [.12, -.03, -.06], [.02, .02, .14]].map((pos, i) => <IceCube key={i} position={pos as [number, number, number]} rotation={[i, i * 1.7, .3]} scale={.17} />)}
        {p.shake && (
          <group>
            {/* piped whipped cream swirl, kept inside the rim */}
            {[.33, .27, .2, .13, .06].map((r, i) => <mesh key={i} position-y={.03 + i * .055} rotation-x={Math.PI / 2} material={cream}><torusGeometry args={[r * .62, r * .4, 16, 40]} /></mesh>)}
            <mesh position-y={.36} material={glossy('#b0122a', .2, 1)}><sphereGeometry args={[.065, 24, 16]} /></mesh>
            <mesh position={[.02, .44, 0]} rotation-z={.3}><cylinderGeometry args={[.006, .006, .12, 6]} /><meshStandardMaterial color="#3e5b1f" /></mesh>
            {/* fudge drizzle over the cream */}
            <mesh position-y={.17} rotation={[Math.PI / 2 - .25, 0, 0]}><torusGeometry args={[.17, .012, 8, 48]} /><meshPhysicalMaterial color="#3b1d10" roughness={.2} clearcoat={1} /></mesh>
          </group>
        )}
      </group>

      {/* straw and garnish go on once it is poured */}
      <group ref={finish} visible={false}>
      {/* straw */}
      <mesh position={[.12, H * .78, -.05]} rotation={[.1, 0, -.22]}>
        <cylinderGeometry args={[.025, .025, H * 1.05, 16]} />
        <meshStandardMaterial map={straw} roughness={.4} />
      </mesh>

      {/* garnish on the rim */}
      {garnish && (
        // a wheel slotted onto the front-left of the rim, face towards the viewer
        <mesh position={[-R1 + .06, H - .04, .16]} rotation={[Math.PI / 2 - .15, 0, .35]}>
          <cylinderGeometry args={[.2, .2, .03, 40]} />
          <meshStandardMaterial attach="material-0" color={p.garnish === 'orange' ? '#e67e22' : '#9ccc65'} />
          <meshStandardMaterial attach="material-1" map={garnish} roughness={.5} />
          <meshStandardMaterial attach="material-2" map={garnish} roughness={.5} />
        </mesh>
      )}
      {p.garnish === 'watermelon' && (
        <group position={[-R1 + .05, H - .02, .05]} rotation={[0, .3, -.4]}>
          <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[.22, .22, .06, 3, 1, false, 0, Math.PI * 2]} /><meshStandardMaterial color="#e8435a" roughness={.6} /></mesh>
          <mesh position={[0, 0, -.035]} rotation-x={Math.PI / 2}><cylinderGeometry args={[.23, .23, .015, 3]} /><meshStandardMaterial color="#3f8f3a" /></mesh>
        </group>
      )}
      {p.garnish === 'mango' && <mesh position={[-R1 + .04, H + .02, .04]} rotation={[.4, .2, .9]} material={glossy('#f7b52c', .4, .4)}><boxGeometry args={[.22, .1, .1]} /></mesh>}
      {(p.garnish === 'watermelon' || p.garnish === 'lemon') && [0, 1].map((i) => (
        <mesh key={i} geometry={leafGeometry()} position={[.05 + i * .06, H + .05, .1]} rotation={[-.6, i * 1.4, .3]} scale={.14}>
          <meshPhysicalMaterial color="#3d8b3d" roughness={.4} clearcoat={.6} side={THREE.DoubleSide} />
        </mesh>
      ))}
      </group>
    </group>
  )
}
