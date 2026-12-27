import { useEffect, useMemo, useRef } from 'react'
import { type ThreeEvent, useFrame, useLoader, useThree } from '@react-three/fiber'
import { openPhoto } from '../Foto.tsx'
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, type Group, type InstancedMesh, LatheGeometry,
  MathUtils, MeshBasicMaterial, Object3D, PMREMGenerator, type Points, ShaderMaterial, SRGBColorSpace, TextureLoader, Vector2,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { storyPhoto, wedding } from '../wedding.ts'
import { journey, light, pathX, type Quality, seeded, stops, stopZ, storyX } from './journey.ts'
import { useTextures } from './assets.ts'
import { Arch } from './Garden.tsx'
import type { Species } from './flowers.ts'
import { foliageUniforms as wind } from './foliage.ts'

/** Kelopak gugur. Dianimasikan di shader dan selalu mengitari kamera. */
export function FallingPetals({ count }: { count: number }) {
  const { geo, mat } = useMemo(() => {
    const rnd = seeded(3)
    const pos: number[] = [], org: number[] = [], sd: number[] = [], col: number[] = [], idx: number[] = []
    const colors = ['#ffffff', '#ffc2d4', '#ff8fb3', '#ffe2b8'].map((c) => new Color(c))
    const quad = [[-0.6, -1], [0.6, -1], [0.6, 1], [-0.6, 1]]
    for (let i = 0; i < count; i++) {
      const o = [rnd(), rnd(), rnd()]
      const s = rnd()
      const c = colors[Math.floor(rnd() * 4)]
      quad.forEach(([x, y]) => { pos.push(x * 0.075, y * 0.075, 0); org.push(...o); sd.push(s); col.push(c.r, c.g, c.b) })
      const b = i * 4
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3)
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
    g.setAttribute('aOrg', new BufferAttribute(new Float32Array(org), 3))
    g.setAttribute('aSeed', new BufferAttribute(new Float32Array(sd), 1))
    g.setAttribute('aCol', new BufferAttribute(new Float32Array(col), 3))
    g.setIndex(idx)
    const m = new ShaderMaterial({
      side: DoubleSide, transparent: true, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uShade: { value: new Color() }, uAlpha: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute vec3 aOrg, aCol; attribute float aSeed; uniform float uTime; varying vec3 vC; varying float vF; varying vec2 vP;
        void main(){
          vP = position.xy / 0.075;
          vec3 box = vec3(13.0, 7.0, 14.0);
          vec3 q = aOrg * box;
          q.y -= uTime * (0.35 + aSeed * 0.3);
          q.x += uTime * 0.25 + sin(uTime * 0.8 + aSeed * 20.0) * 0.6;
          vec3 c = cameraPosition + vec3(0.0, 0.6, -7.5);
          vec3 w = c + mod(q - c, box) - box * 0.5;
          float a = uTime * (0.8 + aSeed) + aSeed * 40.0;
          vec3 p = position;
          p.yz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.yz;
          p.xy = mat2(cos(a * 0.7), -sin(a * 0.7), sin(a * 0.7), cos(a * 0.7)) * p.xy;
          vC = aCol; vF = smoothstep(14.0, 10.0, cameraPosition.z - w.z) * smoothstep(0.8, 2.0, cameraPosition.z - w.z);
          gl_Position = projectionMatrix * viewMatrix * vec4(w + p, 1.0);
        }`,
      fragmentShader: `uniform vec3 uShade; uniform float uAlpha; varying vec3 vC; varying float vF; varying vec2 vP;
        void main(){ if (length(vec2(vP.x / (0.42 + 0.16 * vP.y), vP.y)) > 1.0) discard; gl_FragColor = vec4(vC * uShade, vF * uAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    })
    return { geo: g, mat: m }
  }, [count])
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  useFrame(({ clock }) => {
    mat.uniforms.uTime.value = clock.elapsedTime
    mat.uniforms.uShade.value.set('#ffffff').lerp(light.horizon, 0.25 + light.night * 0.55)
    mat.uniforms.uAlpha.value = journey.enter * (1 - light.night * 0.65)
  })
  return <mesh geometry={geo} material={mat} frustumCulled={false} />
}

/** Lentera malam. Lentera pertama milik tamu yang baru mengirim ucapan. */
export function Lanterns({ count, still, portrait }: { count: number; still: boolean; portrait: boolean }) {
  const mesh = useRef<InstancedMesh>(null)
  const glow = useRef<Points>(null)
  const zW = stopZ(stops.indexOf('wishes'))
  const zEnd = stopZ(stops.length - 1)
  const data = useMemo(() => {
    const rnd = seeded(9)
    const items = Array.from({ length: count }, () => {
      const z = zW - 1 + rnd() * (zEnd - 12 - zW)
      const side = rnd() < 0.5 ? -1 : 1
      return { z, x: pathX(z) + side * (portrait ? 1.1 + rnd() * 4 : 2.4 + rnd() * 8), y: rnd() * 9, speed: 0.1 + rnd() * 0.16, seed: rnd() * 10, scale: 0.75 + rnd() * 0.6 }
    })
    const g = new LatheGeometry(
      [[0.13, 0], [0.2, 0.08], [0.24, 0.24], [0.22, 0.42], [0.12, 0.5], [0.0, 0.5]].map(([x, y]) => new Vector2(x, y)), 8)
    const lo = new Color('#ffe2a0')
    const hi = new Color('#c9481a')
    const p = g.attributes.position
    const col = new Float32Array(p.count * 3)
    const c = new Color()
    for (let i = 0; i < p.count; i++) c.lerpColors(lo, hi, p.getY(i) / 0.5).toArray(col, i * 3)
    g.setAttribute('color', new BufferAttribute(col, 3))
    const pts = new BufferGeometry()
    pts.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3))
    const mat = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uA: { value: 0 }, uH: { value: 800 } },
      vertexShader: `uniform float uH; varying float vF; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.0);
        vF = smoothstep(40.0, 14.0, -m.z); gl_PointSize = 0.95 * uH / max(1.0, -m.z); gl_Position = projectionMatrix * m; }`,
      fragmentShader: `uniform float uA; varying float vF; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0;
        float g = pow(max(0.0, 1.0 - d), 2.2); gl_FragColor = vec4(vec3(1.0, 0.55, 0.2) * g * 0.55 * uA * vF, 1.0); }`,
    })
    return { items, g, pts, mat, body: new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), o: new Object3D() }
  }, [count, zW, zEnd, portrait])
  useEffect(() => () => { data.g.dispose(); data.pts.dispose(); data.mat.dispose(); data.body.dispose() }, [data])

  useFrame(({ clock, camera, size, viewport }) => {
    const on = light.night > 0.15
    mesh.current!.visible = glow.current!.visible = on
    if (!on) return
    const t = still ? 0 : clock.elapsedTime
    const { o } = data
    const p = data.pts.attributes.position as BufferAttribute
    data.items.forEach((l, i) => {
      let { x, z } = l
      let y = ((l.y + t * l.speed) % 9.5) + 0.3
      let s = l.scale * MathUtils.smoothstep(light.night, 0.2, 0.9) * MathUtils.smoothstep(y, 0.3, 1) * (1 - MathUtils.smoothstep(y, 8.6, 9.8))
      if (i === 0 && journey.lanternLaunch >= 0) {
        const e = (performance.now() - journey.lanternLaunch) / 1000
        x = camera.position.x + Math.sin(e * 0.5) * 0.5
        y = 0.7 + e * 0.42
        z = camera.position.z - 4.5 - e * 0.35
        s = Math.min(1, e) * 1.4
        if (e > 24) journey.lanternLaunch = -1
      }
      o.position.set(x + Math.sin(t * 0.4 + l.seed) * 0.25, y, z)
      o.rotation.set(Math.sin(t * 0.6 + l.seed) * 0.08, l.seed, 0)
      o.scale.setScalar(Math.max(0.0001, s))
      o.updateMatrix()
      mesh.current!.setMatrixAt(i, o.matrix)
      p.setXYZ(i, o.position.x, s > 0.05 ? y + 0.2 : -50, z)
    })
    mesh.current!.instanceMatrix.needsUpdate = true
    p.needsUpdate = true
    data.mat.uniforms.uA.value = light.night
    data.mat.uniforms.uH.value = size.height * viewport.dpr
  })
  return (
    <>
      <instancedMesh ref={mesh} args={[data.g, data.body, count]} frustumCulled={false} />
      <points ref={glow} geometry={data.pts} material={data.mat} frustumCulled={false} />
    </>
  )
}

const frameKinds: Species[][] = [['mawar', 'melati', 'kamboja'], ['kamboja', 'melati', 'lavender'], ['mawar', 'kamboja']]

/** Foto cerita, tergantung di gapura kecil sepanjang jalan. */
export function StoryFrames({ quality }: { quality: Quality }) {
  const first = stops.indexOf('story')
  return wedding.story.map((s, i) => {
    const z = stopZ(first + i)
    const x = storyX(i)
    return (
      <group key={i}>
        <Arch position={[x, 0, z]} half={1.25} height={3.45} count={[70, 110, 170][quality.detail]} seed={40 + i} kinds={frameKinds[i % 3]} quality={quality} />
        <Frame position={[x, 3.05, z]} src={storyPhoto(i)} alt={s.title} index={i} />
      </group>
    )
  })
}

/** Tekanan di kartu, menu, atau jendela foto bukan untuk bingkai di belakangnya. */
const onGarden = (e: ThreeEvent<MouseEvent | PointerEvent>) =>
  journey.enter > 0.95 && e.distance < 16 && !(e.nativeEvent.target as Element).closest?.('.kaca, .kaca-malam, .awan, nav, button, a, dialog')

function Frame({ position, src, alt, index }: { position: [number, number, number]; src: string; alt: string; index: number }) {
  const swing = useRef<Group>(null)
  const photo = useLoader(TextureLoader, src)
  const { kayu } = useTextures(['kayu'])
  useMemo(() => {
    photo.colorSpace = SRGBColorSpace
    photo.anisotropy = 8
    // Potong tengah, jadi foto ukuran apa pun tidak gepeng
    const img = photo.image as { width: number; height: number }
    const k = img.width / img.height / (1.24 / 1.5)
    photo.repeat.set(k > 1 ? 1 / k : 1, k > 1 ? 1 : k)
    photo.offset.set((1 - photo.repeat.x) / 2, (1 - photo.repeat.y) / 2)
  }, [photo])
  useFrame(({ camera }) => {
    const g = swing.current!
    g.visible = camera.position.z > position[2] - 1 && camera.position.z < position[2] + 50
    g.rotation.z = Math.sin(wind.uWind.value * 0.7 + index) * 0.02
  })
  const wood = <meshStandardMaterial map={kayu} color="#d8b79a" roughness={0.6} />
  return (
    <group
      ref={swing}
      position={position}
      onClick={(e) => {
        if (e.delta > 8 || !swing.current!.visible || !onGarden(e)) return
        e.stopPropagation()
        openPhoto({ src, alt })
      }}
      onPointerMove={(e) => { document.body.style.cursor = swing.current!.visible && onGarden(e) ? 'zoom-in' : '' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      {[-0.5, 0.5].map((x) => (
        <mesh key={x} position={[x, -0.18, 0]}>
          <cylinderGeometry args={[0.009, 0.009, 0.62, 6]} />
          <meshStandardMaterial color="#c9a878" roughness={1} />
        </mesh>
      ))}
      {([[0, -0.46, 1.6, 0.1], [0, -2.18, 1.6, 0.1], [-0.75, -1.32, 0.1, 1.64], [0.75, -1.32, 0.1, 1.64]] as const).map(([x, y, w, h], i) => (
        <mesh key={i} position={[x, y, 0]} castShadow receiveShadow>
          <boxGeometry args={[w, h, 0.075]} />
          {wood}
        </mesh>
      ))}
      <mesh position={[0, -1.32, -0.01]}>
        <boxGeometry args={[1.42, 1.64, 0.02]} />
        <meshStandardMaterial color="#fffaf4" roughness={0.9} />
      </mesh>
      <mesh position={[0, -1.32, 0.012]}>
        <planeGeometry args={[1.24, 1.5]} />
        <meshStandardMaterial map={photo} emissiveMap={photo} emissive="#ffffff" emissiveIntensity={0.42} roughness={0.35} />
      </mesh>
    </group>
  )
}

export function Rings() {
  const g = useRef<Group>(null)
  const { gl } = useThree()
  const env = useMemo(() => {
    const pm = new PMREMGenerator(gl)
    const room = new RoomEnvironment()
    const rt = pm.fromScene(room, 0.02)
    room.dispose()
    pm.dispose()
    return rt
  }, [gl])
  useEffect(() => () => env.dispose(), [env])
  const z = stopZ(stops.length - 1)
  useFrame(() => {
    const t = wind.uWind.value
    const a = MathUtils.smoothstep(journey.p, stops.length - 1.7, stops.length - 1.1)
    g.current!.visible = a > 0.001
    g.current!.scale.setScalar(Math.max(0.001, a))
    g.current!.position.y = 4.55 + Math.sin(t * 0.8) * 0.06
    g.current!.rotation.y = Math.sin(t * 0.35) * 0.55
  })
  const gold = <meshStandardMaterial color="#f3b04b" metalness={1} roughness={0.13} envMap={env.texture} envMapIntensity={1.15} />
  // Penampang cincin asli: rata di dalam, membulat di luar
  const band = (r: number, w: number, h: number) =>
    new LatheGeometry(Array.from({ length: 25 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2
      return new Vector2(r + (Math.cos(a) > 0 ? Math.cos(a) * h : Math.cos(a) * h * 0.25), Math.sin(a) * w)
    }), 96)
  const [a, b] = useMemo(() => [band(0.6, 0.085, 0.05), band(0.5, 0.065, 0.042)], [])
  return (
    <group ref={g} position={[pathX(z), 4.55, z]}>
      <mesh geometry={a} position={[-0.36, 0, 0]} rotation={[Math.PI / 2 - 0.25, 0, -0.55]}>{gold}</mesh>
      <group position={[0.36, 0.03, 0]} rotation={[0.18, -0.6, -0.12]}>
        <mesh geometry={b} rotation={[Math.PI / 2, 0, 0]}>{gold}</mesh>
        <group position={[0, 0.665, 0]}>
          <mesh position={[0, -0.02, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.13, 0.17, 12]} />
            <meshPhysicalMaterial color="#ffffff" metalness={0.1} roughness={0} envMap={env.texture} envMapIntensity={2.6} flatShading ior={2.4} iridescence={0.6} />
          </mesh>
          <mesh position={[0, 0.095, 0]}>
            <cylinderGeometry args={[0.078, 0.13, 0.06, 12]} />
            <meshPhysicalMaterial color="#ffffff" metalness={0.1} roughness={0} envMap={env.texture} envMapIntensity={2.6} flatShading ior={2.4} iridescence={0.6} />
          </mesh>
          {[0, 1, 2, 3].map((k) => (
            <mesh key={k} position={[Math.cos(k * 1.57 + 0.78) * 0.085, -0.02, Math.sin(k * 1.57 + 0.78) * 0.085]} rotation={[Math.sin(k * 1.57 + 0.78) * 0.5, 0, -Math.cos(k * 1.57 + 0.78) * 0.5]}>
              <cylinderGeometry args={[0.011, 0.011, 0.2, 6]} />{gold}
            </mesh>
          ))}
        </group>
      </group>
    </group>
  )
}
