import { forwardRef, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Billboard, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { beanGeometry, paintByHeight, ribbonGeometry } from '../../three/geometry'
import { latteArt, softDot } from '../../art'

const tex = (c: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 16 // clamped by three.js to the GPU maximum
  return t
}

// Clear glass: transparent physical material lit by the environment (no transmission pass,
// so it composites cleanly over the DOM behind a transparent canvas).
export function GlassMaterial({ opacity = .16 }: { opacity?: number }) {
  return <meshPhysicalMaterial color="#ffffff" transparent opacity={opacity} roughness={.04} metalness={0} clearcoat={1} clearcoatRoughness={.03} envMapIntensity={2.4} side={THREE.DoubleSide} depthWrite={false} />
}

// Fresnel glass: almost clear facing the camera, bright at the silhouette, with a sharp
// specular streak. Reads as real glass (clear edges and rim) at the cost of a simple shader.
const fresnelVert = `
varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){
  vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vV = -mv.xyz; vW = (modelMatrix * vec4(position, 1.)).xyz;
  gl_Position = projectionMatrix * mv;
}`
const fresnelFrag = `
uniform vec3 uTint; uniform float uEdge; uniform float uBase;
varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){
  vec3 N = normalize(vN), V = normalize(vV);
  float f = pow(1. - abs(dot(N, V)), 2.6);
  vec3 L1 = normalize(vec3(-.5, .8, .6)), L2 = normalize(vec3(.7, .3, .5));
  float s = pow(max(dot(reflect(-L1, N), V), 0.), 90.) + .6 * pow(max(dot(reflect(-L2, N), V), 0.), 60.);
  float a = clamp(uBase + f * uEdge + s, 0., 1.);
  vec3 c = mix(uTint, vec3(1.), clamp(s + f * .5, 0., 1.));
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
}`
export function FresnelGlassMaterial({ edge = .75, base = .04, tint = '#eaf2f4' }: { edge?: number; base?: number; tint?: string }) {
  const uniforms = useMemo(() => ({ uTint: { value: new THREE.Color(tint) }, uEdge: { value: edge }, uBase: { value: base } }), [edge, base, tint])
  return <shaderMaterial vertexShader={fresnelVert} fragmentShader={fresnelFrag} uniforms={uniforms} transparent depthWrite={false} side={THREE.DoubleSide} />
}

const v2 = (x: number, y: number) => new THREE.Vector2(x, y)

// Double-handled-look glass mug of layered latte. Unit height (y -0.5 .. 0.5).
export function LatteGlass({ steam = true }: { steam?: boolean }) {
  const { outer, liquid, art } = useMemo(() => {
    const outer = new THREE.LatheGeometry([v2(0, -.5), v2(.3, -.5), v2(.335, -.46), v2(.35, -.3), v2(.37, .2), v2(.38, .5)], 64)
    const liquid = paintByHeight(
      new THREE.LatheGeometry([v2(0, -.42), v2(.29, -.42), v2(.325, -.36), v2(.34, -.2), v2(.355, .25), v2(.358, .34)], 64),
      [[0, '#2a1409'], [.28, '#4f2a13'], [.42, '#9a6235'], [.62, '#d1ab80'], [.86, '#ead7bb'], [1, '#f3e6d1']]
    )
    return { outer, liquid, art: tex(latteArt(512)) }
  }, [])
  return (
    <group>
      <mesh geometry={liquid}><meshStandardMaterial vertexColors roughness={.45} /></mesh>
      <mesh position-y={.345} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[.357, 64]} />
        <meshStandardMaterial map={art} roughness={.8} />
      </mesh>
      <mesh geometry={outer}><GlassMaterial /></mesh>
      <mesh position-y={-.47}><cylinderGeometry args={[.3, .3, .06, 48]} /><GlassMaterial opacity={.3} /></mesh>
      <mesh position-y={.5} rotation-x={Math.PI / 2}><torusGeometry args={[.38, .008, 8, 96]} /><GlassMaterial opacity={.55} /></mesh>
      <mesh position={[.4, .02, 0]} rotation-z={-Math.PI / 2}>
        <torusGeometry args={[.22, .045, 16, 48, Math.PI]} />
        <GlassMaterial opacity={.32} />
      </mesh>
      {steam && <Steam position={[0, 1.05, 0]} scale={[.9, 1.4, 1]} />}
    </group>
  )
}

// White porcelain cup on a saucer. Unit height.
export function SaucerCup() {
  const { cup, saucer, art } = useMemo(() => ({
    cup: new THREE.LatheGeometry([v2(0, -.3), v2(.26, -.3), v2(.34, -.2), v2(.42, .05), v2(.46, .3), v2(.44, .31), v2(.4, .08), v2(.32, -.15), v2(0, -.2)], 64),
    saucer: new THREE.LatheGeometry([v2(0, -.42), v2(.5, -.42), v2(.75, -.36), v2(.8, -.32), v2(.74, -.34), v2(.48, -.38), v2(0, -.38)], 64),
    art: tex(latteArt(256))
  }), [])
  const porcelain = <meshPhysicalMaterial color="#f7f4ef" roughness={.25} clearcoat={.6} side={THREE.DoubleSide} />
  return (
    <group>
      <mesh geometry={saucer}>{porcelain}</mesh>
      <mesh geometry={cup}>{porcelain}</mesh>
      <mesh position-y={.25} rotation-x={-Math.PI / 2}><circleGeometry args={[.41, 48]} /><meshStandardMaterial map={art} roughness={.8} /></mesh>
      <mesh position={[.5, .05, 0]} rotation-z={-Math.PI / 2}><torusGeometry args={[.13, .035, 12, 32, Math.PI]} />{porcelain}</mesh>
      <Steam position={[0, .75, 0]} scale={[.7, 1, 1]} opacity={.6} />
    </group>
  )
}

// Stoneware mug used as a foreground prop in the cafe intro.
export function Mug({ color = '#5b5f63' }: { color?: string }) {
  const g = useMemo(() => new THREE.LatheGeometry([v2(0, -.5), v2(.4, -.5), v2(.45, -.4), v2(.46, .45), v2(.43, .46), v2(.42, -.4), v2(0, -.42)], 64), [])
  return (
    <group>
      <mesh geometry={g}><meshStandardMaterial color={color} roughness={.75} side={THREE.DoubleSide} /></mesh>
      <mesh position-y={.32} rotation-x={-Math.PI / 2}><circleGeometry args={[.42, 48]} /><meshStandardMaterial color="#6b4022" roughness={.3} /></mesh>
    </group>
  )
}

const BEAN_MAT = new THREE.MeshPhysicalMaterial({ color: '#4a2814', roughness: .38, clearcoat: .5, clearcoatRoughness: .4 })

export const Bean = forwardRef<THREE.Mesh, JSX.IntrinsicElements['mesh']>((props, ref) => (
  <mesh ref={ref} geometry={beanGeometry()} material={BEAN_MAT} {...props} />
))

// Many beans in one draw call. `items` are [x, y, z, rotX, rotY, rotZ, scale].
export function BeanField({ items }: { items: number[][] }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler()
    items.forEach(([x, y, z, rx, ry, rz, s], i) => {
      q.setFromEuler(e.set(rx, ry, rz))
      ref.current!.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s)))
    })
    ref.current!.instanceMatrix.needsUpdate = true
  }, [items])
  return <instancedMesh ref={ref} args={[beanGeometry(), BEAN_MAT, items.length]} />
}

export function IceCube(props: JSX.IntrinsicElements['group']) {
  return (
    <group {...props}>
      <RoundedBox args={[1, 1, 1]} radius={.14} smoothness={3}>
        <meshPhysicalMaterial color="#e4f3ff" transparent opacity={.2} roughness={.04} metalness={.1} clearcoat={1} clearcoatRoughness={.02} envMapIntensity={4} side={THREE.DoubleSide} depthWrite={false} />
      </RoundedBox>
      <RoundedBox args={[.62, .62, .62]} radius={.22} smoothness={2}>
        <meshPhysicalMaterial color="#ffffff" transparent opacity={.07} roughness={.6} depthWrite={false} />
      </RoundedBox>
    </group>
  )
}

const steamVert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }'
const steamFrag = `
uniform float uTime; uniform float uOpacity; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*n(p); p*=2.03; a*=.5; } return s; }
void main(){
  vec2 uv = vUv;
  float sway = sin(uv.y*5. - uTime*1.2)*.08*uv.y;
  float col = smoothstep(.32, .0, abs(uv.x - .5 - sway));
  float f = fbm(vec2(uv.x*3. + sway*4., uv.y*2.2 - uTime*.45));
  float a = col * smoothstep(.25,.75,f) * smoothstep(0.,.25,uv.y) * smoothstep(1.,.45,uv.y);
  gl_FragColor = vec4(1., .98, .95, a * .7 * uOpacity);
}`

export function Steam({ opacity = 1, ...props }: JSX.IntrinsicElements['group'] & { opacity?: number }) {
  const mat = useRef<THREE.ShaderMaterial>(null)
  const uniforms = useMemo(() => ({ uTime: { value: Math.random() * 10 }, uOpacity: { value: opacity } }), [opacity])
  useFrame((_, dt) => { if (mat.current) mat.current.uniforms.uTime.value += dt })
  return (
    <Billboard {...props}>
      <mesh>
        <planeGeometry args={[1, 1.4]} />
        <shaderMaterial ref={mat} vertexShader={steamVert} fragmentShader={steamFrag} uniforms={uniforms} transparent depthWrite={false} />
      </mesh>
    </Billboard>
  )
}

// Soft contact shadow sprite for objects sitting on painted (2D) surfaces.
export function SoftShadow({ w = 1, d = .35, opacity = .45, ...props }: JSX.IntrinsicElements['mesh'] & { w?: number; d?: number; opacity?: number }) {
  const t = useMemo(() => tex(softDot(128)), [])
  return (
    <mesh rotation-x={-Math.PI / 2} {...props}>
      <planeGeometry args={[w, d]} />
      <meshBasicMaterial map={t} color="#000" transparent opacity={opacity} depthWrite={false} />
    </mesh>
  )
}

export function Pedestal() {
  return (
    <group>
      <mesh position-y={-.18}><cylinderGeometry args={[1.25, 1.32, .36, 96]} /><meshPhysicalMaterial color="#c99c6b" roughness={.35} clearcoat={.4} /></mesh>
      <mesh position-y={.03}><cylinderGeometry args={[1.05, 1.1, .1, 96]} /><meshPhysicalMaterial color="#e2c39a" roughness={.3} clearcoat={.5} /></mesh>
      <mesh position-y={0} rotation-x={Math.PI / 2}><torusGeometry args={[1.25, .025, 12, 128]} /><meshStandardMaterial color="#e8c27a" metalness={1} roughness={.22} /></mesh>
    </group>
  )
}

// Satin gold: a little emissive warmth so faces turned away from the lights never go black.
export const GOLD = new THREE.MeshStandardMaterial({ color: '#e3b86c', metalness: .8, roughness: .28, emissive: '#7a5220', emissiveIntensity: .45, side: THREE.DoubleSide })
export const MILK = new THREE.MeshPhysicalMaterial({ color: '#fbf6ee', roughness: .18, clearcoat: 1, side: THREE.DoubleSide })
export const CARAMEL = new THREE.MeshPhysicalMaterial({ color: '#a8692f', roughness: .15, clearcoat: 1, side: THREE.DoubleSide })

export function Ribbon({ points, width, twist = 0, material = GOLD, ...props }: JSX.IntrinsicElements['mesh'] & { points: number[][]; width: number | ((t: number) => number); twist?: number; material?: THREE.Material }) {
  const geo = useMemo(() => ribbonGeometry(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), width, twist), [points, width, twist])
  return <mesh geometry={geo} material={material} {...props} />
}

export function Droplet(props: JSX.IntrinsicElements['mesh']) {
  return (
    <mesh material={MILK} {...props}>
      <sphereGeometry args={[1, 20, 16]} />
    </mesh>
  )
}
