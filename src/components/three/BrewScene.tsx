import { useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { FresnelGlassMaterial, Steam } from './Coffee'
import { Backdrop, Counter, Shadows, StudioLights, portraitFit, tex } from './sceneKit'
import { latteArt } from '../../art'
import { smooth } from '../../stage'

const { lerp, clamp } = THREE.MathUtils
const v2 = (x: number, y: number) => new THREE.Vector2(x, y)

// Scroll phases of the brew (0..1 of the pinned section)
export const PHASES = { grind: [0, .2], shot: [.2, .44], milk: [.44, .76], art: [.76, 1] } as const

// Liquid fill (glass units: liquid base at -0.42, rim at 0.5)
const BASE = -.42, FULL = .84, SHOT = .24

// ---------- liquid: espresso -> latte, with a growing foam cap ----------
const liquidVert = `
varying vec3 vN; varying vec3 vV; varying float vY;
void main(){
  vY = position.y;
  vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`
const liquidFrag = `
uniform float uMix; uniform float uFoam; uniform float uTime; uniform float uSwirl;
varying vec3 vN; varying vec3 vV; varying float vY;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
void main(){
  float y = vY;
  vec3 esp = vec3(.07,.03,.012), crema = vec3(.42,.2,.07);
  vec3 espresso = mix(esp, crema, smoothstep(.72, 1., y));
  float swirl = n(vec2(atan(vN.x, vN.z) * 2. + uTime * .8, y * 6. - uTime * 1.5)) * uSwirl;
  vec3 latte = mix(esp, vec3(.36,.18,.07), smoothstep(.0, .3, y + swirl * .15));
  latte = mix(latte, vec3(.74,.55,.36), smoothstep(.25, .85, y + swirl * .2));
  vec3 c = mix(espresso, latte, uMix);
  float foamStart = 1. - uFoam;
  c = mix(c, vec3(.7,.63,.54), smoothstep(foamStart - .02, foamStart + .03, y) * step(.002, uFoam));
  vec3 N = normalize(vN), V = normalize(vV);
  float diff = .55 + .45 * max(dot(N, normalize(vec3(.4, .8, .6))), 0.);
  float spec = pow(max(dot(reflect(-normalize(vec3(.4,.8,.6)), N), V), 0.), 40.) * .12;
  float rim = pow(1. - abs(dot(N, V)), 3.) * .12;
  gl_FragColor = vec4(c * diff + spec + rim, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

// ---------- pouring stream: flowing, wobbling column ----------
const streamVert = `
uniform float uTime; uniform float uWobble; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){
  vUv = uv;
  vec3 p = position;
  p.x += sin(uv.y * 14. + uTime * 9.) * uWobble * (1. - uv.y);
  vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`
const streamFrag = `
uniform float uTime; uniform vec3 uColor; uniform vec3 uLight; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
void main(){
  float flow = n(vec2(vUv.x * 6., vUv.y * 10. + uTime * 7.));
  vec3 N = normalize(vN), V = normalize(vV);
  float fres = pow(1. - abs(dot(N, V)), 2.);
  vec3 c = mix(uColor, uLight, flow * .45 + fres * .5);
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export function useStreamMaterial(color: string, light: string, wobble: number) {
  return useMemo(() => new THREE.ShaderMaterial({
    vertexShader: streamVert, fragmentShader: streamFrag,
    uniforms: { uTime: { value: 0 }, uWobble: { value: wobble }, uColor: { value: new THREE.Color(color) }, uLight: { value: new THREE.Color(light) } }
  }), [color, light, wobble])
}

// Unit-height cylinder hanging down from y=0 to y=-1 (so it can be scaled to any length).
export function streamGeo(r: number) {
  const g = new THREE.CylinderGeometry(r, r * .8, 1, 24, 24, true)
  g.translate(0, -.5, 0)
  return g
}

// ---------- props ----------
const CREMA = new THREE.Color('#6b3a17'), FOAM = new THREE.Color('#cfc0a8')
const CHROME = new THREE.MeshStandardMaterial({ color: '#e3e6ea', metalness: 1, roughness: .14 })
const STEEL = new THREE.MeshStandardMaterial({ color: '#e4e8ec', metalness: .9, roughness: .3, envMapIntensity: 1.8, side: THREE.DoubleSide })
const BRUSHED = new THREE.MeshStandardMaterial({ color: '#c9ced4', metalness: .85, roughness: .38, envMapIntensity: 1.4 })
const BLACK = new THREE.MeshStandardMaterial({ color: '#141414', roughness: .5, metalness: .25 })
const RUBBER = new THREE.MeshStandardMaterial({ color: '#1d1a18', roughness: .95 })
const WOOD = new THREE.MeshStandardMaterial({ color: '#6b4426', roughness: .6 })

// Layout (scene units): the machine stands at the back, its group head over the drip tray.
const SPOUT_Y = 1.32 // tips of the portafilter spouts when locked in
const GLASS_Y = .6 // glass centre (it stands on the drip tray, top surface y = .1)
const DOSE = new THREE.Vector3(1.05, .2, .62) // portafilter basket centre while dosing on the tamping mat
const LOCK = new THREE.Vector3(0, 1.5, 0) // basket centre when locked into the group head
const WAND_TIP = new THREE.Vector3(-.93, .98, .14)

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d')!)
  return tex(c)
}

// Pressure gauge face: ticks 0–15 bar, the brewing zone marked in green.
function gaugeFace() {
  return canvasTexture(256, 256, (g) => {
    g.fillStyle = '#f6f1e6'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill()
    const a0 = Math.PI * .75, span = Math.PI * 1.5
    g.strokeStyle = '#3aa55b'; g.lineWidth = 14
    g.beginPath(); g.arc(128, 128, 96, a0 + span * (8 / 15), a0 + span * (11 / 15)); g.stroke()
    g.strokeStyle = '#c0392b'; g.beginPath(); g.arc(128, 128, 96, a0 + span * (12 / 15), a0 + span); g.stroke()
    g.strokeStyle = '#222'; g.fillStyle = '#222'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 18px Inter, sans-serif'
    for (let i = 0; i <= 15; i++) {
      const a = a0 + span * (i / 15), long = i % 3 === 0
      g.lineWidth = long ? 4 : 2
      g.beginPath(); g.moveTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112); g.lineTo(128 + Math.cos(a) * (long ? 92 : 100), 128 + Math.sin(a) * (long ? 92 : 100)); g.stroke()
      if (long) g.fillText(String(i), 128 + Math.cos(a) * 74, 128 + Math.sin(a) * 74)
    }
    g.font = '700 20px Inter, sans-serif'; g.fillText('BAR', 128, 176)
  })
}

function brandPlate() {
  return canvasTexture(512, 128, (g) => {
    g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, 512, 128)
    g.fillStyle = '#d9b98f'; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.font = '600 54px "Playfair Display", serif'; g.fillText('Coffee House', 256, 58)
    g.font = '500 18px Inter, sans-serif'; g.fillText('ESPRESSO  ·  SINCE 1998', 256, 102)
  })
}

// A commercial-style espresso machine: body, drip tray, group head, steam wand, gauge and lights.
function Machine({ needle, light }: { needle: MutableRefObject<THREE.Mesh | null>; light: MutableRefObject<THREE.MeshStandardMaterial | null> }) {
  const gauge = useMemo(gaugeFace, [])
  const plate = useMemo(brandPlate, [])
  const wand = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(-.93, 1.62, -.36), new THREE.Vector3(-.93, 1.55, -.1), new THREE.Vector3(-.93, 1.3, .08), WAND_TIP.clone()
  ]), 48, .028, 12, false), [])
  return (
    <group>
      {/* body: black housing with a brushed steel front */}
      <RoundedBox args={[2.5, 1.95, 1.2]} radius={.06} position={[0, .975, -.95]} material={BLACK} />
      <RoundedBox args={[2.3, 1.75, .04]} radius={.02} position={[0, 1.05, -.34]} material={BRUSHED} />
      {/* cup rail on top */}
      {[-1.1, 1.1].map((x) => <mesh key={x} position={[x, 2.02, -.95]} material={CHROME}><boxGeometry args={[.04, .12, 1.1]} /></mesh>)}
      <mesh position={[0, 2.08, -.4]} material={CHROME}><boxGeometry args={[2.24, .04, .04]} /></mesh>
      {/* group head */}
      <mesh position={[0, 1.74, -.26]} material={CHROME}><boxGeometry args={[.55, .22, .18]} /></mesh>
      <mesh position={[0, 1.64, 0]} material={CHROME}><cylinderGeometry args={[.32, .34, .16, 48]} /></mesh>
      {/* drip tray with grate */}
      <mesh position={[0, .05, -.02]} material={BRUSHED}><boxGeometry args={[1.7, .1, .78]} /></mesh>
      {Array.from({ length: 11 }, (_, i) => (
        <mesh key={i} position={[-.75 + i * .15, .106, -.02]} material={CHROME}><boxGeometry args={[.035, .012, .72]} /></mesh>
      ))}
      {/* steam wand + knob */}
      <mesh geometry={wand} material={CHROME} />
      <mesh position={[-.93, 1.86, -.3]} rotation-x={Math.PI / 2} material={BLACK}><cylinderGeometry args={[.07, .07, .1, 24]} /></mesh>
      {/* pressure gauge */}
      <group position={[.78, 1.62, -.31]}>
        <mesh material={CHROME}><torusGeometry args={[.2, .025, 12, 48]} /></mesh>
        <mesh><circleGeometry args={[.19, 48]} /><meshStandardMaterial map={gauge} roughness={.4} /></mesh>
        <mesh ref={needle} position-z={.01}>
          <boxGeometry args={[.012, .15, .004]} />
          <meshStandardMaterial color="#c0392b" />
        </mesh>
      </group>
      {/* buttons and the brewing light */}
      {[-.55, -.3].map((x) => <mesh key={x} position={[x, 1.62, -.3]} rotation-x={Math.PI / 2} material={BLACK}><cylinderGeometry args={[.06, .06, .05, 24]} /></mesh>)}
      <mesh position={[.45, 1.62, -.31]}>
        <sphereGeometry args={[.035, 16, 12]} />
        <meshStandardMaterial ref={light} color="#1b3a22" emissive="#36ff7a" emissiveIntensity={0} />
      </mesh>
      <mesh position={[0, .55, -.315]}><planeGeometry args={[1.1, .27]} /><meshStandardMaterial map={plate} roughness={.4} metalness={.3} /></mesh>
    </group>
  )
}

// Portafilter: basket at the origin, twin spouts below, handle along +x. The powder bed sits in the basket.
function Portafilter({ bed }: { bed: MutableRefObject<THREE.Mesh | null> }) {
  return (
    <group>
      <mesh material={CHROME}><cylinderGeometry args={[.28, .25, .14, 48, 1, true]} /></mesh>
      <mesh position-y={-.07} material={CHROME}><cylinderGeometry args={[.25, .2, .03, 48]} /></mesh>
      <mesh position-y={.07} rotation-x={Math.PI / 2} material={CHROME}><torusGeometry args={[.28, .018, 10, 48]} /></mesh>
      <mesh ref={bed} position-y={-.05} scale={[1, .01, 1]}>
        <cylinderGeometry args={[.255, .24, 1, 40]} />
        <meshStandardMaterial color="#3b2112" roughness={1} />
      </mesh>
      <mesh position={[.3, 0, 0]} rotation-z={Math.PI / 2} material={CHROME}><cylinderGeometry args={[.05, .05, .12, 16]} /></mesh>
      <mesh position={[.66, -.03, 0]} rotation-z={Math.PI / 2 - .08} material={BLACK}><capsuleGeometry args={[.055, .5, 8, 16]} /></mesh>
      {[-.07, .07].map((x) => <mesh key={x} position={[x, -.13, 0]} material={CHROME}><cylinderGeometry args={[.022, .032, .12, 16]} /></mesh>)}
    </group>
  )
}

// Stainless milk pitcher whose origin is the spout lip, so it tilts around the pour point.
export function Pitcher({ spout }: { spout: MutableRefObject<THREE.Object3D | null> }) {
  const body = useMemo(() => new THREE.LatheGeometry([v2(0, -.62), v2(.24, -.62), v2(.27, -.56), v2(.27, -.3), v2(.23, -.05), v2(.22, 0)], 64), [])
  return (
    <group>
      <group position={[.24, -.02, 0]}>
        <mesh geometry={body} material={STEEL} />
        <mesh position={[0, -.04, 0]} rotation-x={-Math.PI / 2}><circleGeometry args={[.215, 48]} /><meshStandardMaterial color="#f4efe6" roughness={.6} /></mesh>
        <mesh position={[.3, -.32, 0]} rotation-z={-Math.PI / 2} material={STEEL}><torusGeometry args={[.13, .025, 12, 32, Math.PI]} /></mesh>
      </group>
      {/* pointed spout */}
      <mesh position={[.05, -.02, 0]} rotation-z={Math.PI / 2.4} material={STEEL}><coneGeometry args={[.09, .2, 24, 1, true]} /></mesh>
      <object3D ref={spout} position={[-.02, -.04, 0]} />
    </group>
  )
}

// Clear glass mug; unit height, local y -0.5 .. 0.5. Also used by the menu.
// Fresnel glass keeps the rim and silhouette crisp without a costly transmission pass.
export function Glass() {
  const outer = useMemo(() => new THREE.LatheGeometry([v2(.3, -.5), v2(.335, -.46), v2(.35, -.3), v2(.37, .2), v2(.38, .5), v2(.372, .5), v2(.362, .2), v2(.342, -.3), v2(.326, -.42), v2(.29, -.43), v2(0, -.43)], 96), [])
  return (
    <group>
      <mesh geometry={outer}><FresnelGlassMaterial /></mesh>
      <mesh position={[.4, .02, 0]} rotation-z={-Math.PI / 2}>
        <torusGeometry args={[.22, .045, 20, 64, Math.PI]} />
        <FresnelGlassMaterial edge={.9} base={.1} />
      </mesh>
    </group>
  )
}

// Camera keyframes: [progress, look-at, camera position]; blended smoothly between neighbours.
const SHOTS: [number, [number, number, number], [number, number, number]][] = [
  [0, [.9, .45, .55], [1.9, 1.45, 2.7]], // portafilter on the tamping mat
  [.12, [.9, .45, .55], [1.7, 1.5, 2.5]],
  [.22, [0, 1.25, 0], [.9, 1.75, 3.6]], // locked in, machine in frame
  [.42, [0, 1.15, 0], [-.4, 1.45, 3.1]], // the shot pours
  [.5, [-.6, 1.15, .1], [-1.7, 1.6, 2.8]], // frothing at the steam wand
  [.6, [-.05, 1.1, 0], [.9, 1.55, 3]], // pouring the milk
  [.76, [-.05, 1.1, 0], [.6, 1.6, 2.9]],
  [.92, [0, .95, .95], [.15, 2.45, 2.45]], // served on the saucer: looking down on the latte art
  [1, [0, .95, .95], [.1, 2.4, 2.35]]
]
const SERVE_Z = .95 // the saucer at the front of the counter
const _look = new THREE.Vector3(), _pos = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3()
function cameraAt(p: number) {
  let i = 0
  while (i < SHOTS.length - 2 && p > SHOTS[i + 1][0]) i++
  const [p0, l0, c0] = SHOTS[i], [p1, l1, c1] = SHOTS[i + 1]
  const k = smooth(p0, p1, p)
  _look.lerpVectors(_a.set(...l0), _b.set(...l1), k)
  _pos.lerpVectors(_a.set(...c0), _b.set(...c1), k)
}

// ---------- the scene ----------
export default function BrewScene({ progress }: { progress: MutableRefObject<number> }) {
  const liquid = useRef<THREE.Mesh>(null)
  const surface = useRef<THREE.Mesh>(null)
  const art = useRef<THREE.Mesh>(null)
  const needle = useRef<THREE.Mesh | null>(null)
  const light = useRef<THREE.MeshStandardMaterial | null>(null)
  const pf = useRef<THREE.Group>(null)
  const bed = useRef<THREE.Mesh | null>(null)
  const scoop = useRef<THREE.Group>(null)
  const tamper = useRef<THREE.Group>(null)
  const powder = useRef<THREE.Points>(null)
  const pitcher = useRef<THREE.Group>(null)
  const spout = useRef<THREE.Object3D | null>(null)
  const shotL = useRef<THREE.Mesh>(null), shotR = useRef<THREE.Mesh>(null)
  const milk = useRef<THREE.Mesh>(null)
  const ripple = useRef<THREE.Mesh>(null)
  const steam = useRef<THREE.Group>(null)
  const wandSteam = useRef<THREE.Group>(null)
  const cup = useRef<THREE.Group>(null)
  const saucerGeo = useMemo(() => new THREE.LatheGeometry([v2(0, 0), v2(.36, 0), v2(.5, .03), v2(.58, .07), v2(.56, .08), v2(.46, .05), v2(.36, .03), v2(0, .03)], 64), [])

  const liquidGeo = useMemo(() => new THREE.LatheGeometry([v2(0, 0), v2(.29, 0), v2(.322, .06), v2(.336, .22), v2(.352, .7), v2(.356, 1)], 96), [])
  const liquidMat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: liquidVert, fragmentShader: liquidFrag,
    uniforms: { uMix: { value: 0 }, uFoam: { value: 0 }, uTime: { value: 0 }, uSwirl: { value: 0 } }
  }), [])
  const surfaceMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#6b3a17', roughness: .5 }), [])
  const artMat = useMemo(() => new THREE.MeshStandardMaterial({ map: tex(latteArt(512)), roughness: .7, transparent: true, opacity: 0 }), [])
  const espresso = useStreamMaterial('#2a1206', '#b0662a', .004)
  const milkMat = useStreamMaterial('#efe6d8', '#ffffff', .01)
  const shotGeo = useMemo(() => streamGeo(.02), [])
  const milkGeo = useMemo(() => streamGeo(.034), [])
  const N = 220
  const powderPos = useMemo(() => new Float32Array(N * 3), [])
  const powderSeed = useMemo(() => Array.from({ length: N }, (_, i) => [Math.sin(i * 12.9898) * .5 + .5, Math.sin(i * 78.233) * .06, Math.cos(i * 37.719) * .06]), [])
  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), q: new THREE.Quaternion() }), [])

  useFrame(({ camera, clock, size }) => {
    const p = progress.current, t = clock.elapsedTime
    const fit = portraitFit(size.width, size.height)
    const [s0, s1] = PHASES.shot, [m0, m1] = PHASES.milk, [a0] = PHASES.art

    // camera follows the action: dosing -> group head -> shot -> steam wand -> pour -> latte art
    cameraAt(p)
    _pos.sub(_look).multiplyScalar(fit).add(_look)
    _look.y += (fit - 1) * .45
    camera.position.set(_pos.x + Math.sin(t * .3) * .05, _pos.y + (fit - 1) * .45, _pos.z)
    camera.lookAt(_look)

    // 1. dose: the scoop tips powder into the basket, the tamper presses it, the portafilter locks in
    const pour = smooth(.02, .05, p) * (1 - smooth(.085, .1, p))
    const dosed = smooth(.03, .09, p)
    const tamp = smooth(.1, .115, p) * (1 - smooth(.125, .14, p))
    const tamped = smooth(.11, .12, p)
    const lift = smooth(.145, .185, p)
    const twist = smooth(.185, .2, p)
    if (scoop.current) {
      scoop.current.visible = p < .11
      scoop.current.position.set(DOSE.x + .12, DOSE.y + .62, DOSE.z)
      scoop.current.rotation.z = pour * .85 // tipped forward, handle still in hand
    }
    if (powder.current) {
      powder.current.visible = pour > .3
      powderSeed.forEach(([o, dx, dz], i) => {
        const k = (o + t * 1.6) % 1
        powderPos.set([DOSE.x + .02 + dx, DOSE.y + .5 - k * .42, DOSE.z + dz], i * 3)
      })
      powder.current.geometry.attributes.position.needsUpdate = true
    }
    if (bed.current) {
      // loose mound -> compressed flat puck
      const h = lerp(.01, .12, dosed) * lerp(1, .55, tamped)
      bed.current.scale.y = Math.max(h, .01)
      bed.current.position.y = -.06 + h / 2
    }
    if (tamper.current) {
      tamper.current.visible = p > .08 && p < .16
      tamper.current.position.set(DOSE.x, lerp(DOSE.y + .75, DOSE.y + .12, tamp), DOSE.z)
    }
    if (pf.current) {
      pf.current.position.lerpVectors(DOSE, LOCK, lift)
      pf.current.position.y += Math.sin(lift * Math.PI) * .25
      pf.current.rotation.y = lerp(-.25, -.95, lift) + (1 - twist) * .5 * lift
    }

    // 2. shot: the light comes on, the gauge climbs to 9 bar, two ribbons of espresso fall
    const brewing = smooth(s0 + .01, s0 + .03, p) * (1 - smooth(s1 - .02, s1, p))
    if (light.current) light.current.emissiveIntensity = brewing * 2.2
    if (needle.current) needle.current.rotation.z = lerp(2.2, -.05, brewing) // 0 -> ~9 bar
    if (needle.current) needle.current.position.set(Math.sin(-needle.current.rotation.z) * .055, Math.cos(needle.current.rotation.z) * .055, .01)

    const shotK = smooth(s0 + .03, s1 - .02, p), milkK = smooth(m0 + .16, m1 - .02, p)
    const level = SHOT * shotK + (FULL - SHOT) * milkK
    if (liquid.current) {
      liquid.current.visible = level > .005
      liquid.current.scale.y = Math.max(level, .001)
    }
    liquidMat.uniforms.uMix.value = smooth(m0 + .16, m0 + .26, p)
    liquidMat.uniforms.uFoam.value = smooth(m0 + .2, m1, p) * .16
    liquidMat.uniforms.uSwirl.value = milkK > 0 && milkK < 1 ? 1 : .2
    liquidMat.uniforms.uTime.value = t
    const surfY = BASE + level + GLASS_Y
    if (surface.current) {
      surface.current.visible = level > .005
      surface.current.position.y = surfY + .001
      surface.current.scale.setScalar(lerp(.3, .356, clamp(level / FULL, 0, 1) ** .3))
      surfaceMat.color.lerpColors(CREMA, FOAM, smooth(m0 + .18, m0 + .32, p))
      surfaceMat.roughness = lerp(.35, .9, smooth(m0 + .18, m0 + .32, p))
    }
    if (art.current) {
      art.current.position.y = surfY + .003
      artMat.opacity = smooth(m1 - .06, a0 + .1, p)
    }
    const shotOn = brewing > .5
    ;[shotL.current, shotR.current].forEach((s, i) => {
      if (!s) return
      s.visible = shotOn
      s.position.set(i ? .07 : -.07, SPOUT_Y, 0)
      s.scale.set(brewing, SPOUT_Y - surfY, brewing)
    })
    espresso.uniforms.uTime.value = t

    // 3. milk: froth under the steam wand, then carry the pitcher over and pour
    const enter = smooth(m0 - .02, m0 + .03, p)
    const toGlass = smooth(m0 + .1, m0 + .15, p)
    const tilt = smooth(m0 + .15, m0 + .19, p) * (1 - smooth(m1 - .05, m1, p))
    const leave = smooth(m1 - .02, m1 + .05, p)
    const frothing = enter * (1 - toGlass) * (p < m0 + .12 ? 1 : 0)
    if (pitcher.current) {
      pitcher.current.visible = enter > .01 && leave < .99
      // frothing spot: the wand tip sits inside the jug
      tmp.a.set(WAND_TIP.x - .24, WAND_TIP.y + .22, WAND_TIP.z)
      tmp.b.set(.16, lerp(1.45, 1.25, tilt), 0)
      pitcher.current.position.lerpVectors(tmp.a, tmp.b, toGlass)
      pitcher.current.position.x += leave * 2.2
      pitcher.current.position.y += (1 - enter) * -.6 + Math.sin(t * 30) * .003 * frothing
      pitcher.current.rotation.z = tilt * .95
    }
    if (wandSteam.current) { wandSteam.current.visible = frothing > .3; wandSteam.current.position.set(WAND_TIP.x + .05, WAND_TIP.y + .45, WAND_TIP.z) }
    const pourOn = tilt > .6 && milkK < 1
    if (milk.current && spout.current) {
      milk.current.visible = pourOn
      if (pourOn) {
        spout.current.getWorldPosition(tmp.a)
        tmp.b.set(lerp(tmp.a.x, 0, .7), surfY, 0)
        milk.current.position.copy(tmp.a)
        tmp.q.setFromUnitVectors(tmp.up, tmp.a.clone().sub(tmp.b).normalize())
        milk.current.quaternion.copy(tmp.q)
        milk.current.scale.set(1, tmp.a.distanceTo(tmp.b), 1)
      }
    }
    milkMat.uniforms.uTime.value = t

    if (ripple.current) {
      ripple.current.visible = (shotOn || pourOn) && level > .02
      const k = (t * 1.6) % 1
      ripple.current.position.y = surfY + .004
      ripple.current.scale.setScalar(.05 + k * .25)
      ;(ripple.current.material as THREE.MeshBasicMaterial).opacity = (1 - k) * .5
    }

    // 4. serve: the glass is lifted off the drip tray onto the saucer, steam rising
    if (cup.current) {
      const k = smooth(a0 + .02, a0 + .12, p)
      // from the drip tray (top .1) down onto the saucer (top .03), with a small lift on the way
      cup.current.position.set(0, -.07 * k + Math.sin(k * Math.PI) * .14, SERVE_Z * k)
    }
    if (steam.current) {
      const s = smooth(a0, a0 + .12, p)
      steam.current.visible = s > .01
      steam.current.position.y = surfY + .85
      steam.current.scale.setScalar(.9 * s)
    }
  })

  return (
    <>
      <Backdrop />
      <fog attach="fog" args={['#3a281c', 11, 24]} />
      <StudioLights />
      {/* key light on the glass and a soft fill from the front so the action reads clearly */}
      <spotLight position={[1.8, 3.6, 3]} angle={.45} penumbra={.7} intensity={40} color="#fff1dc" target-position={[0, 1, 0]} />
      <directionalLight position={[-2, 2, 4]} intensity={.8} color="#ffe7c8" />

      <Counter />
      <Shadows />
      <Machine needle={needle} light={light} />

      {/* tamping mat, scoop and tamper for dosing */}
      <mesh position={[DOSE.x, .025, DOSE.z]} material={RUBBER}><boxGeometry args={[.9, .05, .7]} /></mesh>
      <group ref={scoop}>
        <mesh material={STEEL} rotation-x={Math.PI}><sphereGeometry args={[.09, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
        <mesh position={[.22, .02, 0]} rotation-z={Math.PI / 2} material={STEEL}><cylinderGeometry args={[.012, .012, .3, 8]} /></mesh>
      </group>
      <points ref={powder} visible={false}>
        <bufferGeometry><bufferAttribute attach="attributes-position" args={[powderPos, 3]} /></bufferGeometry>
        <pointsMaterial color="#3b2112" size={.016} sizeAttenuation />
      </points>
      <group ref={tamper} visible={false}>
        <mesh material={CHROME}><cylinderGeometry args={[.245, .245, .05, 48]} /></mesh>
        <mesh position-y={.14} material={WOOD}><capsuleGeometry args={[.07, .16, 8, 16]} /></mesh>
      </group>
      <group ref={pf}><Portafilter bed={bed} /></group>

      {/* saucer waiting at the front of the counter */}
      <mesh geometry={saucerGeo} position={[0, .002, SERVE_Z]}><meshPhysicalMaterial color="#f7f4ef" roughness={.25} clearcoat={.6} /></mesh>

      {/* the glass and everything in it move together when it is served */}
      <group ref={cup}>
        <group position-y={GLASS_Y}>
          <Glass />
          <mesh ref={liquid} geometry={liquidGeo} material={liquidMat} position-y={BASE} />
        </group>
        <mesh ref={surface} rotation-x={-Math.PI / 2} material={surfaceMat}><circleGeometry args={[1, 64]} /></mesh>
        <mesh ref={art} rotation-x={-Math.PI / 2} material={artMat} scale={.27}><circleGeometry args={[1, 64]} /></mesh>
        <mesh ref={ripple} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[.8, 1, 48]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={.4} depthWrite={false} />
        </mesh>
        <group ref={steam} visible={false}><Steam scale={[.8, 1.2, 1]} /></group>
      </group>

      <mesh ref={shotL} geometry={shotGeo} material={espresso} visible={false} />
      <mesh ref={shotR} geometry={shotGeo} material={espresso} visible={false} />

      <group ref={pitcher} visible={false}><Pitcher spout={spout} /></group>
      <mesh ref={milk} geometry={milkGeo} material={milkMat} visible={false} />
      <group ref={wandSteam} visible={false}><Steam scale={[.7, 1.1, 1]} opacity={.8} /></group>
    </>
  )
}
