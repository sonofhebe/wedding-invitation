import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, type InstancedMesh, MathUtils, MeshStandardMaterial, Object3D, ShaderMaterial, SRGBColorSpace,
} from 'three'
import { groundY, journey, light, pathX, type Quality, seeded, stops, stopZ } from './journey.ts'
import { bulbs, pathLanterns, pendopoLamps } from './Props.tsx'
import { floats } from './Water.tsx'
import { foliageUniforms } from './foliage.ts'

/** Pendar semua lampu, digambar sekaligus. Tiap titik: posisi, ukuran, dan kapan menyala. */
export function Glows() {
  const { geo, mat } = useMemo(() => {
    const list: [number, number, number, number, number][] = [
      ...pathLanterns.map(([x, y, z]) => [x, y + 0.3, z, 1.5, 1.6] as [number, number, number, number, number]),
      ...pendopoLamps.map(([x, y, z]) => [x, y, z, 2.4, 1.5] as [number, number, number, number, number]),
      ...bulbs.map(([x, y, z]) => [x, y - 0.05, z, 0.42, 1.3] as [number, number, number, number, number]),
      ...floats.flatMap(([x, y, z]) => [[x, y + 0.12, z, 0.8, 2.4], [x, y - 0.14, z, 0.62, 2.4]] as [number, number, number, number, number][]),
    ]
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(list.flatMap((l) => l.slice(0, 3))), 3))
    g.setAttribute('aSize', new BufferAttribute(new Float32Array(list.map((l) => l[3])), 1))
    g.setAttribute('aOn', new BufferAttribute(new Float32Array(list.map((l) => l[4])), 1))
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uT: { value: 0 }, uH: { value: 800 }, uTime: foliageUniforms.uWind },
      vertexShader: `attribute float aSize, aOn; uniform float uT, uH, uTime; varying float vA;
        void main(){ vec4 m = modelViewMatrix * vec4(position, 1.0); float d = max(0.4, -m.z);
          float flick = 0.9 + 0.1 * sin(uTime * 7.0 + position.x * 9.0) * sin(uTime * 4.3 + position.z * 5.0);
          vA = smoothstep(aOn, aOn + 0.6, uT) * flick * smoothstep(48.0, 18.0, d) * smoothstep(0.5, 1.6, d);
          gl_PointSize = min(aSize * uH / d, uH * 0.5); m.z += 0.12; gl_Position = projectionMatrix * m; }`,
      fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0;
        float g = pow(max(0.0, 1.0 - d), 3.0) * 0.55 + pow(max(0.0, 1.0 - d * 4.0), 2.0) * 0.9;
        gl_FragColor = vec4(mix(vec3(1.0, 0.42, 0.12), vec3(1.0, 0.85, 0.55), g) * g * vA, 1.0); }`,
    })
    return { geo: g, mat: m }
  }, [])
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  useFrame(({ size, viewport }) => {
    mat.uniforms.uT.value = light.t
    mat.uniforms.uH.value = size.height * viewport.dpr
  })
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={3} />
}

function wingTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const x = c.getContext('2d')!
  const wing = () => {
    x.beginPath()
    x.moveTo(6, 128)
    x.bezierCurveTo(40, 40, 150, -6, 240, 18); x.bezierCurveTo(256, 60, 220, 118, 150, 132)
    x.bezierCurveTo(206, 150, 214, 214, 168, 242); x.bezierCurveTo(110, 256, 40, 200, 6, 128)
  }
  wing()
  x.save()
  x.clip()
  const g = x.createRadialGradient(10, 128, 8, 60, 128, 220)
  g.addColorStop(0, '#6b5a4a'); g.addColorStop(0.25, '#ffffff'); g.addColorStop(0.72, '#e9dcd4'); g.addColorStop(1, '#6e5a55')
  x.fillStyle = g
  x.fillRect(0, 0, 256, 256)
  x.strokeStyle = 'rgba(40,24,20,.55)'
  x.lineWidth = 2.5
  for (let i = 0; i < 11; i++) { x.beginPath(); x.moveTo(8, 128); x.quadraticCurveTo(110, 60 + i * 14, 250, i * 27 - 10); x.stroke() }
  x.lineWidth = 17
  x.strokeStyle = '#1d1210'
  wing(); x.stroke()
  x.fillStyle = '#fff'
  for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(236 - Math.abs(i - 2) * 6, 24 + i * 12, 2.6, 0, 7); x.fill() }
  x.restore()
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

/** Kupu-kupu di siang hari, mengitari jalan di depan pengunjung. */
export function Butterflies({ count }: { count: number }) {
  const ref = useRef<InstancedMesh>(null)
  const { geo, mat, list, o, p } = useMemo(() => {
    const rnd = seeded(17)
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, -0.5, 1, 0, -0.5, 1, 0, 0.5, 0, 0, 0.5]), 3))
    g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), 2))
    g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3))
    g.setIndex([0, 2, 1, 0, 3, 2])
    return {
      geo: g, mat: new MeshStandardMaterial({ map: wingTexture(), alphaTest: 0.5, side: DoubleSide, roughness: 0.7 }), o: new Object3D(), p: new Object3D(),
      list: Array.from({ length: count }, () => ({ z: -rnd() * 80 + 8, side: rnd() < 0.5 ? -1 : 1, r: 0.6 + rnd() * 1.3, off: 1.2 + rnd() * 2.6, y: 0.9 + rnd() * 1.3, s: rnd() * 100, size: 0.1 + rnd() * 0.06, v: 0.5 + rnd() * 0.5 })),
    }
  }, [count])
  useEffect(() => {
    const colors = ['#ff9c3a', '#ffffff', '#7fb4ff', '#ffd45c', '#ff8fb0'].map((c) => new Color(c))
    for (let i = 0; i < count * 2; i++) ref.current!.setColorAt(i, colors[Math.floor(i / 2) % 5])
    ref.current!.instanceColor!.needsUpdate = true
    return () => { geo.dispose(); mat.map?.dispose(); mat.dispose() }
  }, [count, geo, mat])
  useFrame(() => {
    const m = ref.current!
    m.visible = light.t < 2.3 && journey.enter > 0.2
    if (!m.visible) return
    const t = foliageUniforms.uWind.value
    list.forEach((b, i) => {
      const at = (tt: number): [number, number, number] => {
        const a = tt * b.v + b.s
        const z = b.z + Math.sin(a * 0.7) * b.r * 1.5
        return [pathX(z) + b.side * b.off + Math.cos(a) * b.r, b.y + Math.sin(a * 2.3) * 0.22 + Math.sin(a * 7) * 0.05 + Math.max(0, groundY(b.side * b.off, z)), z]
      }
      p.position.set(...at(t))
      p.lookAt(...at(t + 0.12))
      p.updateMatrix()
      const flap = 0.25 + Math.abs(Math.sin(t * (9 + b.v * 5) + b.s)) * 1.1
      for (const side of [0, 1]) {
        o.position.set(0, 0, 0)
        o.rotation.set(0, 0, side ? flap : Math.PI - flap)
        o.scale.set(b.size, b.size, b.size * 1.15)
        o.updateMatrix()
        m.setMatrixAt(i * 2 + side, o.matrix.premultiply(p.matrix))
      }
    })
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[geo, mat, count * 2]} frustumCulled={false} />
}

/** Kawanan burung di kejauhan. */
export function Birds() {
  const ref = useRef<InstancedMesh>(null)
  const { geo, o, list } = useMemo(() => {
    const rnd = seeded(29)
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, -0.16, 0, 0, 0.14, 0.5, 0.08, 0.02, 1, 0, 0.16]), 3))
    g.setIndex([0, 1, 2, 2, 1, 3])
    return { geo: g, o: new Object3D(), list: Array.from({ length: 11 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 1.5 + rnd(), z: Math.ceil(i / 2) * 1.2, y: rnd() * 0.8, s: rnd() * 6 })) }
  }, [])
  useEffect(() => () => geo.dispose(), [geo])
  useFrame(({ camera }) => {
    const m = ref.current!
    m.visible = light.t < 2.4
    if (!m.visible) return
    const t = foliageUniforms.uWind.value
    const cx = ((t * 1.3 + 14) % 64) - 32
    list.forEach((b, i) => {
      const f = Math.sin(t * 6 + b.s) * 0.55 * (0.6 + 0.4 * Math.sin(t * 0.7 + b.s))
      for (const side of [0, 1]) {
        o.position.set(camera.position.x + cx - b.z, 11 + b.y + Math.sin(t * 0.5) * 0.4, camera.position.z - 40 + b.x)
        o.rotation.set(0, side ? Math.PI / 2 : -Math.PI / 2, f, 'YXZ')
        o.scale.setScalar(0.62)
        o.updateMatrix()
        m.setMatrixAt(i * 2 + side, o.matrix)
      }
    })
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[geo, undefined, 22]} frustumCulled={false}><meshBasicMaterial color="#2b2a33" side={DoubleSide} /></instancedMesh>
}

/** Kunang-kunang di rerumputan malam. */
export function Fireflies({ count }: { count: number }) {
  const { geo, mat } = useMemo(() => {
    const rnd = seeded(61)
    const zA = stopZ(stops.indexOf('event')) - 4
    const zB = stopZ(stops.length - 1) - 10
    const pos: number[] = [], seed: number[] = []
    for (let i = 0; i < count; i++) {
      const z = zA + rnd() * (zB - zA)
      const x = pathX(z) + (rnd() - 0.5) * 16
      pos.push(x, Math.max(0, groundY(x, z)) + 0.25 + rnd() * 1.5, z)
      seed.push(rnd())
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
    g.setAttribute('aSeed', new BufferAttribute(new Float32Array(seed), 1))
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uTime: foliageUniforms.uWind, uN: { value: 0 }, uH: { value: 800 } },
      vertexShader: `attribute float aSeed; uniform float uTime, uN, uH; varying float vA;
        void main(){ vec3 p = position; float s = aSeed * 40.0;
          p += vec3(sin(uTime * 0.5 + s) * 0.7, sin(uTime * 0.8 + s * 2.0) * 0.25, cos(uTime * 0.43 + s) * 0.7);
          vec4 m = viewMatrix * vec4(p, 1.0); vA = uN * pow(0.5 + 0.5 * sin(uTime * (1.0 + aSeed) + s), 3.0) * smoothstep(26.0, 9.0, -m.z);
          gl_PointSize = 0.16 * uH / max(1.0, -m.z); gl_Position = projectionMatrix * m; }`,
      fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float g = pow(max(0.0, 1.0 - d), 2.5);
        gl_FragColor = vec4(vec3(0.85, 1.0, 0.35) * g * vA * 1.4, 1.0); }`,
    })
    return { geo: g, mat: m }
  }, [count])
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  useFrame(({ size, viewport }) => { mat.uniforms.uN.value = light.night; mat.uniforms.uH.value = size.height * viewport.dpr })
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={3} />
}

/** Kembang api di atas kolam pada bagian penutup. */
export function Fireworks({ quality }: { quality: Quality }) {
  const { geo, mat } = useMemo(() => {
    const rnd = seeded(83)
    const [B, N] = [7, [50, 80, 130][quality.detail]]
    const z = stopZ(stops.length - 1) - 24
    const pos: number[] = [], dir: number[] = [], info: number[] = [], col: number[] = []
    const colors = ['#ffb84d', '#ff6f9c', '#ffe9c4', '#8fb4ff', '#ff8a5c', '#d9a2ff', '#ffd76b'].map((c) => new Color(c))
    for (let b = 0; b < B; b++) {
      const c = [pathX(z) + (b % 2 ? 1 : -1) * (3 + rnd() * 9), 11 + rnd() * 6, z - rnd() * 6]
      const speed = 2.8 + rnd() * 1.6
      for (let i = 0; i < N; i++) {
        const [u, a] = [rnd() * 2 - 1, rnd() * 6.283]
        const s = Math.sqrt(1 - u * u)
        const v = speed * (0.86 + rnd() * 0.14)
        for (let k = 0; k < 5; k++) { // ekor cahaya
          pos.push(...c); dir.push(Math.cos(a) * s * v, u * v, Math.sin(a) * s * v); info.push(b / B, k * 0.05, rnd())
          col.push(...colors[b].toArray())
        }
      }
    }
    const g = new BufferGeometry()
    for (const [n, a] of [['position', pos], ['aDir', dir], ['aInfo', info], ['aCol', col]] as const) g.setAttribute(n, new BufferAttribute(new Float32Array(a), 3))
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uTime: foliageUniforms.uWind, uA: { value: 0 }, uH: { value: 800 } },
      vertexShader: `attribute vec3 aDir, aInfo, aCol; uniform float uTime, uA, uH; varying vec3 vC;
        void main(){ float cyc = fract(uTime / 9.0 + aInfo.x) * 9.0 - aInfo.y; float t = clamp(cyc, 0.0, 3.0);
          vec3 p = position + aDir * (1.0 - exp(-t * 1.7)) - vec3(0.0, 0.42 * t * t, 0.0);
          vec4 m = viewMatrix * vec4(p, 1.0);
          float life = step(0.0, cyc) * pow(max(0.0, 1.0 - t / 2.7), 1.6);
          life *= 0.65 + 0.35 * sin(uTime * 22.0 + aInfo.z * 60.0);
          vC = mix(vec3(1.0, 0.95, 0.85), aCol, smoothstep(0.0, 0.45, t)) * life * (1.0 - aInfo.y * 3.6) * uA;
          gl_PointSize = 0.24 * uH / -m.z; gl_Position = projectionMatrix * m; }`,
      fragmentShader: 'varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC * pow(max(0.0, 1.0 - d), 2.0) * 1.5, 1.0); }',
    })
    return { geo: g, mat: m }
  }, [quality])
  const ref = useRef<Object3D>(null)
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  useFrame(({ size, viewport }) => {
    const a = MathUtils.smoothstep(journey.p, stops.length - 1.75, stops.length - 1.25)
    ref.current!.visible = a > 0
    mat.uniforms.uA.value = a
    mat.uniforms.uH.value = size.height * viewport.dpr
  })
  return <points ref={ref as never} geometry={geo} material={mat} frustumCulled={false} />
}
