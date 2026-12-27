import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { BoxGeometry, CircleGeometry, Color, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, ShaderMaterial, SphereGeometry } from 'three'
import { light, pathX, pondAt, ponds, type Quality, seeded, WATER_Y } from './journey.ts'
import { lotusGeometry } from './flowers.ts'
import { foliageDepth, foliageMaterial, type FoliageOptions } from './foliage.ts'
import { skyGlsl, skyUniforms } from './sky.glsl.ts'
import { disposeTree, instances, inView, type Item, pick, zone } from './instances.ts'
import { useTextures } from './assets.ts'

const water = () =>
  new ShaderMaterial({
    transparent: true,
    uniforms: skyUniforms,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${skyGlsl} varying vec3 vW;
      void main(){
        vec3 v = vW - cameraPosition; float dist = length(v); v /= dist;
        vec2 p = vW.xz; float t = uTime;
        float e = 0.06;
        #define H(q) (noise(q * 1.7 + vec2(t * 0.25, t * 0.18)) * 0.6 + noise(q * 4.6 - vec2(t * 0.35, -t * 0.22)) * 0.3 + noise(q * 11.0 + t * 0.6) * 0.1)
        float h = H(p); vec2 g = vec2(H(p + vec2(e, 0.0)) - h, H(p + vec2(0.0, e)) - h) / e;
        vec3 n = normalize(vec3(-g.x * 0.075, 1.0, -g.y * 0.075));
        vec3 r = reflect(v, n); r.y = abs(r.y);
        float f = 0.03 + 0.97 * pow(1.0 - max(dot(-v, n), 0.0), 4.2);
        vec3 deep = mix(vec3(0.02, 0.075, 0.07), vec3(0.006, 0.01, 0.035), uNight);
        vec3 col = mix(deep, skyColor(normalize(r), 0.0), clamp(f + 0.12, 0.0, 1.0));
        col = mix(col, uHorizon, smoothstep(14.0, 62.0, dist));
        gl_FragColor = vec4(col, mix(0.86, 1.0, f));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })

/** Lilin terapung; dipakai juga oleh cahaya malam di Life.tsx. */
export const floats = (() => {
  const rnd = seeded(55)
  const out: [number, number, number][] = []
  for (const p of ponds) for (let i = 0; i < 90 && out.length < 60; i++) {
    const z = p.z + (rnd() - 0.5) * 2 * p.hz
    const x = pathX(z) + (rnd() - 0.5) * 2 * p.hx * 0.7
    if (pondAt(x, z) > 0.6 && (p !== ponds[0] || Math.abs(x - pathX(z)) > 1.9)) out.push([x, WATER_Y, z])
  }
  return out
})()

export function Ponds({ quality }: { quality: Quality }) {
  const { kayu } = useTextures(['kayu'])
  const zones = useMemo(() => {
    const rnd = seeded(23)
    const mat = water()
    const lotusOpt: FoliageOptions = { sway: 0, height: 0.02, petals: true, shrink: [0.8, 1.8] }
    const lotusMat = foliageMaterial(lotusOpt, { vertexColors: true, roughness: 0.5 }, quality.antialias)
    const lotus = lotusGeometry(quality.detail)
    const pad = new CircleGeometry(0.34, 26, 0.16, Math.PI * 2 - 0.32)
    pad.rotateX(-Math.PI / 2)
    const pp = pad.attributes.position
    for (let i = 1; i < pp.count; i++) pp.setY(i, 0.012 + 0.01 * Math.sin(i * 1.9))
    pad.computeVertexNormals()
    const padOpt: FoliageOptions = { sway: 0, height: -0.01, glow: 0.3 }
    const padMat = foliageMaterial(padOpt, { color: '#ffffff', roughness: 0.38 }, false)
    const cup = new SphereGeometry(0.1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)
    cup.translate(0, 0.07, 0)
    const cupMat = new MeshStandardMaterial({ color: '#ffe2b8', emissive: '#ff8a2a', emissiveIntensity: 0, roughness: 0.4, side: 2 })

    const all = ponds.map((p) => {
      const g = zone(p.z + p.hz * 1.3, p.z - p.hz * 1.3)
      const plane = new PlaneGeometry(p.hx * 2.6, p.hz * 2.7)
      plane.rotateX(-Math.PI / 2)
      const w = new Mesh(plane, mat)
      w.renderOrder = 1
      w.position.set(pathX(p.z), WATER_Y, p.z)
      g.add(w)
      const pads: Item[] = []
      const blooms: Item[] = []
      for (let c = 0; c < 26; c++) {
        const z = p.z + (rnd() - 0.5) * 2 * p.hz
        const x = pathX(z) + (rnd() - 0.5) * 1.5 * p.hx
        for (let k = 0; k < 6; k++) {
          const [px, pz] = [x + (rnd() - 0.5) * 1.7, z + (rnd() - 0.5) * 1.7]
          if (pondAt(px, pz) < 0.45 || (p === ponds[0] && Math.abs(px - pathX(pz)) < 1.6)) continue
          pads.push({ pos: [px, WATER_Y + 0.012 + k * 0.003, pz], yaw: rnd() * 6.3, scale: 0.6 + rnd() * 0.8, tint: new Color().setHSL(0.27 + rnd() * 0.05, 0.42, 0.17 + rnd() * 0.1) })
          if (k === 0) blooms.push({ pos: [px + 0.2, WATER_Y + 0.05, pz + 0.1], yaw: rnd() * 6.3, scale: 0.7 + rnd() * 0.45, seed: rnd(), tint: pick(['#ff9dbb', '#ffd9e2', '#ffffff', '#f77fa6'], rnd()) })
        }
      }
      g.add(instances(pad, padMat, pads), instances(lotus, lotusMat, blooms, quality.shadow ? foliageDepth(lotusOpt) : undefined))
      const mine = floats.filter((f) => Math.abs(f[2] - p.z) < p.hz * 1.2)
      g.add(instances(cup, cupMat, mine.map((f) => ({ pos: f, scale: 1 }))))
      return g
    })

    // Jembatan papan di kolam pertama, melengkung sedikit seperti jembatan taman
    const p = ponds[0]
    const wood = new MeshStandardMaterial({ map: kayu, roughness: 0.82, color: '#e9d8c4' })
    const deckY = (z: number) => 0.02 + 0.3 * Math.cos(Math.min(1, Math.abs(z - p.z) / (p.hz + 1.1)) * (Math.PI / 2))
    const planks: Item[] = []
    for (let z = p.z - p.hz - 1; z <= p.z + p.hz + 1; z += 0.235)
      planks.push({ pos: [pathX(z) + (rnd() - 0.5) * 0.04, deckY(z), z], yaw: -Math.atan(Math.cos(z * 0.07) * 0.168) + (rnd() - 0.5) * 0.015, scale: [1, 1, 1] })
    const plank = new BoxGeometry(2.5, 0.06, 0.215)
    const posts: Item[] = []
    const rails: Item[] = []
    const o = new Object3D()
    for (const side of [-1, 1]) {
      let prev: [number, number, number] | null = null
      for (let z = p.z + p.hz + 1; z >= p.z - p.hz - 1.01; z -= 1.44) {
        const x = pathX(z) + side * 1.2
        const y = deckY(z)
        posts.push({ pos: [x, y + 0.1, z], scale: 1 })
        const cur: [number, number, number] = [x, y + 0.72, z]
        if (prev) for (const drop of [0, 0.36]) {
          const len = Math.hypot(cur[0] - prev[0], cur[1] - prev[1], cur[2] - prev[2])
          o.position.set((cur[0] + prev[0]) / 2, (cur[1] + prev[1]) / 2 - drop, (cur[2] + prev[2]) / 2)
          o.lookAt(cur[0], cur[1] - drop, cur[2])
          rails.push({ pos: o.position.toArray() as [number, number, number], quat: o.quaternion.clone(), scale: [1, 1, len] })
        }
        prev = cur
      }
    }
    const cast = quality.shadow > 0
    for (const [geo, list] of [[plank, planks], [new BoxGeometry(0.1, 1.35, 0.1), posts], [new BoxGeometry(0.075, 0.075, 1.02), rails]] as const) {
      const m = instances(geo, wood, list)
      m.castShadow = cast
      all[0].add(m)
    }
    return { all, cupMat }
  }, [kayu, quality])
  useEffect(() => () => zones.all.forEach(disposeTree), [zones])
  useFrame(({ camera }) => {
    zones.cupMat.emissiveIntensity = light.night * 1.6
    zones.all.forEach((z) => void inView(z, camera.position.z, 60))
  })
  return zones.all.map((z, i) => <primitive key={i} object={z} />)
}

