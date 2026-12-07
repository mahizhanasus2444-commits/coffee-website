import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Steam } from '../Coffee'
import type { NoodleProps } from '../../../menu'
import { Bowl, canvasTex, glossy, rng } from './common'
import { Burner, During, Kadai, Land, STOVE, bez, seg, useMake, usePot } from './kitchen'

const DEPTH = .55, R = .9

// A tangle of wavy strands heaped in the bowl, merged into one mesh.
function noodleGeometry(seed: number) {
  const r = rng(seed), parts: THREE.BufferGeometry[] = []
  for (let i = 0; i < 70; i++) {
    const pts: THREE.Vector3[] = []
    let a = r() * Math.PI * 2, d = r() * .6, y = .18 + r() * .3
    for (let k = 0; k < 14; k++) {
      a += .35 + r() * .3
      d = Math.min(.68, Math.max(.05, d + (r() - .5) * .18))
      y = Math.min(DEPTH + .08, Math.max(.12, y + (r() - .5) * .07 + .006))
      // heap: higher in the middle
      const lift = (1 - d / .7) * .14
      pts.push(new THREE.Vector3(Math.cos(a) * d, y + lift, Math.sin(a) * d))
    }
    parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, .022, 6, false))
  }
  return mergeGeometries(parts)!
}

// a dry noodle cake: tight zig-zag waves
function cakeTex() {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#e8c872'; g.fillRect(0, 0, 128, 128)
    g.strokeStyle = 'rgba(150,100,30,.55)'; g.lineWidth = 2
    for (let y = 0; y < 128; y += 5) { g.beginPath(); for (let x = 0; x <= 128; x += 4) g.lineTo(x, y + Math.sin(x * .4 + y) * 2); g.stroke() }
  }, [2, 2])
}

const PAN = new THREE.Vector3(STOVE.x, .15, STOVE.z)
const POUR = new THREE.Vector3(-.85, 1.05, 0) // pan held over the bowl, tipping in
const POUR_VIA = new THREE.Vector3(-1.5, 1.2, .2)

export default function Noodles({ p }: { p: NoodleProps }) {
  const t = useMake()
  const heap = useRef<THREE.Group>(null)
  const pan = useRef<THREE.Group>(null)
  const inPan = useRef<THREE.Group>(null)
  const cake = useRef<THREE.Mesh>(null)
  const powder = useRef<THREE.Group>(null)
  const veg = useRef<THREE.Group>(null)
  const soupMesh = useRef<THREE.Mesh>(null)
  const flame = useRef(0)
  const pot = usePot('#cfe3ea')
  const water = useMemo(() => new THREE.Color('#cfe3ea'), [])
  const masalaCol = useMemo(() => new THREE.Color(p.color), [p.color])
  const tmp = useMemo(() => new THREE.Vector3(), [])

  const geo = useMemo(() => noodleGeometry(p.color.length * 7 + p.toppings.length), [p.color, p.toppings.length])
  const masala = useMemo(() => canvasTex(128, 128, (g) => {
    g.fillStyle = p.color; g.fillRect(0, 0, 128, 128)
    const r = rng(3)
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() > .5 ? '150,60,20' : '90,40,10'},${.3 + r() * .4})`; g.fillRect(r() * 128, r() * 128, 2, 2) }
  }, [6, 1]), [p.color])
  const noodleMat = useMemo(() => new THREE.MeshPhysicalMaterial({ map: masala, roughness: .45, clearcoat: .5, clearcoatRoughness: .3 }), [masala])
  const cakeMat = useMemo(() => new THREE.MeshStandardMaterial({ map: cakeTex(), roughness: .7 }), [])
  const soup = useMemo(() => glossy(p.color, .2, .9), [p.color])
  const bits = useMemo(() => {
    const r = rng(17), out: { t: string; pos: [number, number, number]; rot: number }[] = []
    p.toppings.forEach((t) => {
      const n = t === 'cheese' ? 50 : t === 'spring' ? 14 : t === 'chilli' ? 26 : 12
      for (let i = 0; i < n; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * .55; out.push({ t, pos: [Math.cos(a) * d, DEPTH + .08 + (1 - d / .6) * .14 + r() * .04, Math.sin(a) * d], rot: r() * 6 }) }
    })
    return out
  }, [p.toppings])
  // veggies that go into the pan while cooking (garnishes are kept for the bowl)
  const panVeg = useMemo(() => bits.filter((b) => b.t !== 'cheese' && b.t !== 'spring').filter((_, i) => i % 2 === 0), [bits])
  const mats = useMemo(() => ({
    peas: glossy('#5fa83a', .35, .6), carrot: glossy('#ef7d22', .45, .4), capsicum: glossy('#3c8c2c', .3, .7),
    cheese: glossy('#f7d35a', .5, .2), chilli: glossy('#c0281b', .4, .5), spring: glossy('#7fbf4d', .4, .4)
  }), [])

  useFrame(({ clock }) => {
    const k = t.current, time = clock.elapsedTime
    // 1. boil the water, tip in the masala
    flame.current = seg(k, .02, .06) * (1 - seg(k, .64, .68))
    const st = pot.current
    st.boil = seg(k, .06, .2) * (1 - seg(k, .64, .7))
    st.color.lerpColors(water, masalaCol, seg(k, .2, .32))
    st.level = .6 - seg(k, .45, .65) * .3
    st.show = k < .8 ? 1 : 0
    if (powder.current) { powder.current.visible = k > .14 && k < .32; powder.current.rotation.z = -seg(k, .15, .19) * 1.6 }
    // 2. noodle cake goes in, loosens into strands, veggies follow
    if (cake.current) {
      const d = seg(k, .34, .4), soft = seg(k, .4, .5)
      cake.current.visible = k > .33 && soft < 1
      cake.current.position.set(0, .3 + (1 - d) * 1.2, 0)
      cake.current.scale.setScalar(1 - soft * .6)
    }
    if (inPan.current) {
      const soft = seg(k, .42, .52)
      inPan.current.visible = soft > 0 && k < .8
      inPan.current.scale.set(.75 * soft, .3 * soft, .75 * soft)
      inPan.current.rotation.y = time * .8 // stirring
    }
    if (veg.current) {
      veg.current.visible = k > .5 && k < .8
      veg.current.position.y = (1 - seg(k, .5, .58)) * 1
      veg.current.rotation.y = time * .8
    }
    // 3. lift the pan and tip it into the bowl
    const lift = seg(k, .66, .74), home = seg(k, .86, .93)
    if (pan.current) {
      bez(tmp, PAN, POUR_VIA, POUR, lift)
      if (home > 0) tmp.lerp(PAN, home)
      pan.current.position.copy(tmp)
      pan.current.rotation.z = -seg(k, .74, .79) * (1 - home) * 1.05
    }
    if (heap.current) {
      const e = seg(k, .76, .86)
      heap.current.visible = e > 0
      heap.current.position.y = (1 - e) * .5
      heap.current.scale.set(.7 + .3 * e, .3 + .7 * e, .7 + .3 * e)
    }
    if (soupMesh.current) soupMesh.current.visible = k > .78
  })

  return (
    <group>
      {/* stove: burner with the kadai, which lifts off to pour */}
      <group position={STOVE}><Burner flame={flame} /></group>
      <group ref={pan} position={PAN}>
        <Kadai s={pot}>
          <group ref={inPan} position-y={.02} visible={false}><mesh geometry={geo} material={noodleMat} /></group>
          <group ref={veg} visible={false}>
            {panVeg.map((b, i) => (
              <mesh key={i} position={[b.pos[0] * .85, .2, b.pos[2] * .85]} rotation={[b.rot, b.rot * 2, 0]} material={mats[b.t as keyof typeof mats]}>
                {b.t === 'peas' ? <sphereGeometry args={[.04, 10, 8]} /> : b.t === 'capsicum' ? <boxGeometry args={[.16, .025, .035]} /> : <boxGeometry args={[.06, .06, .06]} />}
              </mesh>
            ))}
          </group>
          <RoundedBox ref={cake} args={[.62, .14, .5]} radius={.04} material={cakeMat} visible={false} />
        </Kadai>
        <group position-y={.9}><During from={.2} to={.66}><Steam scale={[.7, 1, 1]} opacity={.5} /></During></group>
      </group>
      {/* masala sachet tipping over the pan */}
      <group ref={powder} position={[PAN.x + .25, 1.1, PAN.z]} visible={false}>
        <mesh position-x={-.12}><boxGeometry args={[.28, .03, .2]} /><meshStandardMaterial color="#d9282f" roughness={.5} /></mesh>
        <mesh position={[-.28, -.35, 0]}><cylinderGeometry args={[.012, .03, .7, 8]} /><meshStandardMaterial color={p.color} roughness={.9} transparent opacity={.85} /></mesh>
      </group>

      {/* the serving bowl */}
      <mesh rotation-x={-Math.PI / 2} position-y={.005}><circleGeometry args={[1.15, 48]} /><meshStandardMaterial color="#5b3a22" roughness={.8} /></mesh>
      <Bowl radius={R} depth={DEPTH} color={p.bowl} inner={p.bowl === '#1f1f22' || p.bowl === '#2f3a44' ? '#f3efe7' : undefined} />
      <mesh ref={soupMesh} position-y={.3} rotation-x={-Math.PI / 2} material={soup} visible={false}><circleGeometry args={[.66, 40]} /></mesh>
      <group ref={heap} visible={false}><mesh geometry={geo} material={noodleMat} /></group>
      {bits.map((b, i) => (
        <Land key={i} at={.87 + (i % 12) * .006} height={.8} dur={.04}>
          <mesh position={b.pos} rotation={[b.rot, b.rot * 2, 0]} material={mats[b.t as keyof typeof mats]}>
            {b.t === 'peas' && <sphereGeometry args={[.04, 10, 8]} />}
            {b.t === 'carrot' && <boxGeometry args={[.06, .06, .06]} />}
            {b.t === 'capsicum' && <boxGeometry args={[.16, .025, .035]} />}
            {b.t === 'cheese' && <boxGeometry args={[.1, .012, .02]} />}
            {b.t === 'chilli' && <boxGeometry args={[.03, .01, .03]} />}
            {b.t === 'spring' && <torusGeometry args={[.025, .01, 6, 12]} />}
          </mesh>
        </Land>
      ))}
      {p.chopsticks && (
        <Land at={.95} height={.6}>
          {[-.05, .05].map((z, i) => (
            <mesh key={i} position={[.25, DEPTH + .12, .55 + z]} rotation={[0, .5, Math.PI / 2 - .12]}>
              <cylinderGeometry args={[.018, .028, 1.5, 10]} /><meshStandardMaterial color="#c8a06a" roughness={.6} />
            </mesh>
          ))}
        </Land>
      )}
      <group position-y={DEPTH + .95}><During from={.84}><Steam scale={[1, 1.4, 1]} opacity={.75} /></During></group>
    </group>
  )
}
