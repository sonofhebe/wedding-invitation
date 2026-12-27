import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BufferAttribute, BufferGeometry, Color, Group, MeshStandardMaterial, Object3D, PlaneGeometry, Vector3,
} from 'three'
import { blocked, groundY, journey, pathX, pondAt, type Quality, seeded, SPACING, stops, stopZ } from './journey.ts'
import { type Detail, headGeometry, plantGeometry, type Species, speciesList, tints } from './flowers.ts'
import { foliageDepth, foliageMaterial, type FoliageOptions, foliageUniforms } from './foliage.ts'
import { disposeTree, instances, inView, type Item, pick, zone } from './instances.ts'
import { usePlants, useTextures } from './assets.ts'

const RANGE = 58

// Campuran bunga tiap ruas: hias (dibuat dari kode) dan liar (hasil pindaian asli)
type Mix = { hias: Species[]; liar: string[] }
const mixes: Mix[] = [
  { hias: ['mawar', 'mawar', 'kamboja', 'melati'], liar: ['periwinkle_plant', 'flower_empodium'] },
  { hias: ['kamboja', 'mawar', 'melati'], liar: ['periwinkle_plant', 'flower_empodium'] },
  { hias: ['lavender', 'mawar', 'melati'], liar: ['flower_gazania', 'flower_ursinia'] },
  { hias: ['lavender', 'lavender', 'melati'], liar: ['flower_gazania', 'periwinkle_plant', 'flower_ursinia'] },
  { hias: ['mawar', 'lavender', 'kamboja'], liar: ['periwinkle_plant', 'flower_gazania'] },
  { hias: ['mawar', 'mawar', 'kamboja'], liar: ['flower_gazania', 'periwinkle_plant'] },
]
const wildScale: Record<string, number> = { periwinkle_plant: 1.9, flower_gazania: 2.3, flower_ursinia: 2.3, flower_empodium: 2.2 }

export function Garden({ quality }: { quality: Quality }) {
  const plants = usePlants()
  const { gugus } = useTextures(['gugus'])
  const msaa = quality.antialias

  const built = useMemo(() => {
    const rnd = seeded(12)
    const lod: Detail[] = [quality.detail, Math.max(0, quality.detail - 1) as Detail, 0]
    const opt: FoliageOptions = { sway: 0.05, height: 0.32, petals: true, shrink: [0.9, 2.2] }
    const mat = foliageMaterial(opt, { vertexColors: true, roughness: 0.58 }, msaa)
    const matDepth = foliageDepth(opt)
    const geos = Object.fromEntries(speciesList.map((s) => [s, lod.map((d) => plantGeometry(s, d))])) as Record<Species, BufferGeometry[]>

    const wild = Object.keys(plants).filter((k) => k.endsWith('@0')).map((k) => {
      const name = k.slice(0, -2)
      const kind = Object.keys(wildScale).find((w) => name.startsWith(w))!
      const map = (plants[k][0].material as MeshStandardMaterial).map!
      map.anisotropy = 4
      const o: FoliageOptions = { sway: 0.02, height: 0.07, shrink: [0.9, 2.2] }
      return { kind, geo: [plants[k][0].geometry, plants[name + '@1'][0].geometry], mat: foliageMaterial(o, { map }, msaa), depth: foliageDepth(o, map) }
    })

    const grassOpt: FoliageOptions = { sway: 0.07, height: 0.2, shrink: [0.6, 1.5], glow: 1.25 }
    const grassMat = foliageMaterial(grassOpt, { vertexColors: true, roughness: 0.7 }, msaa)
    const blade = grassGeometry(quality.detail)
    const bushOpt: FoliageOptions = { sway: 0.03, height: 0.4, shrink: [1.2, 2.6], glow: 0.8 }
    const bushMat = foliageMaterial(bushOpt, { map: gugus, roughness: 0.6 }, msaa)
    const bushDepth = foliageDepth(bushOpt, gugus)
    const bush = bushGeometry()
    const shadows = quality.shadow > 0

    const zones: Group[] = []
    const total = stops.length + 3
    for (let ci = -1; ci < total; ci++) {
      const mix = mixes[(ci + mixes.length) % mixes.length]
      // Setengah ruas per zona supaya tingkat detail bisa diganti lebih rapat
      for (let half = 0; half < 2; half++) {
        const z0 = stopZ(ci) + SPACING / 2 - (half * SPACING) / 2
        const len = SPACING / 2
        const spot = (inner: number, spread: number, pow: number): [number, number] | null => {
          for (let t = 0; t < 6; t++) {
            const z = z0 - rnd() * len
            const x = pathX(z) + (rnd() < 0.5 ? -1 : 1) * (inner + Math.pow(rnd(), pow) * spread)
            if (!blocked(x, z)) return [x, z]
          }
          return null
        }
        const groups = [zone(z0, z0 - len), zone(z0, z0 - len), zone(z0, z0 - len)]
        const hias = new Map<Species, Item[]>()
        const liar = new Map<number, Item[]>()
        const n = Math.round(quality.plants / 2)
        for (let i = 0; i < n; i++) {
          const p = spot(1.45, 9.5, 1.5)
          if (!p) continue
          const [x, z] = p
          const base = { pos: [x, groundY(x, z) - 0.01, z] as [number, number, number], seed: rnd() }
          if (rnd() < 0.55) {
            const s = pick(mix.hias, rnd())
            const list = hias.get(s) ?? []
            hias.set(s, list)
            const tint = new Color(pick(tints[s], rnd())).offsetHSL((rnd() - 0.5) * 0.02, 0, (rnd() - 0.5) * 0.06)
            list.push({ ...base, yaw: (rnd() - 0.5) * 2.4, scale: 0.85 + rnd() * 0.5, tint })
          } else {
            const kind = pick(mix.liar, rnd())
            const options = wild.map((w, k) => (w.kind === kind ? k : -1)).filter((k) => k >= 0)
            const k = pick(options, rnd())
            const list = liar.get(k) ?? []
            liar.set(k, list)
            list.push({ ...base, yaw: rnd() * 6.3, scale: wildScale[kind] * (0.8 + rnd() * 0.5), tint: new Color().setScalar(0.9 + rnd() * 0.25) })
          }
        }
        groups.forEach((g, l) => {
          const cast = shadows && l === 0
          hias.forEach((items, s) => g.add(instances(geos[s][l], mat, items, cast ? matDepth : undefined)))
          liar.forEach((items, k) => g.add(instances(wild[k].geo[Math.min(l, 1)], wild[k].mat, items, cast ? wild[k].depth : undefined)))
          g.userData.lod = l
          zones.push(g)
        })

        const common = zone(z0, z0 - len)
        const grass: Item[] = []
        for (let i = 0; i < quality.grass / 2; i++) {
          const z = z0 - rnd() * len
          const x = pathX(z) + (rnd() < 0.5 ? -1 : 1) * (1.0 + Math.pow(rnd(), 1.25) * 12)
          if (pondAt(x, z) > 0.12) continue
          const dry = rnd()
          grass.push({
            pos: [x, groundY(x, z) - 0.02, z], yaw: rnd() * 6.3, scale: 0.65 + rnd() * 0.75, seed: rnd(),
            tint: new Color().setHSL(0.235 - dry * 0.05 + rnd() * 0.03, 0.42 + rnd() * 0.12, 0.42 + dry * 0.1),
          })
        }
        common.add(instances(blade, grassMat, grass))
        const bushes: Item[] = []
        for (let i = 0; i < 5 + quality.detail * 2; i++) {
          const p = spot(3.4, 9, 0.9)
          if (p) bushes.push({ pos: [p[0], groundY(...p) - 0.05, p[1]], yaw: rnd() * 6.3, scale: 0.7 + rnd() * 0.7, seed: rnd(), tint: new Color().setHSL(0.28, 0.12, 0.62 + rnd() * 0.2) })
        }
        if (bushes.length) common.add(instances(bush, bushMat, bushes, shadows ? bushDepth : undefined))
        zones.push(common)
      }
    }
    return zones
  }, [plants, gugus, quality, msaa])

  useEffect(() => () => built.forEach(disposeTree), [built])

  useFrame(({ camera }) => {
    foliageUniforms.uBloom.value = journey.bloom
    for (const g of built) {
      const seen = inView(g, camera.position.z, RANGE)
      const l = g.userData.lod as number | undefined
      if (!seen || l === undefined) continue
      const d = camera.position.z - g.userData.near
      g.visible = l === (d < 5 ? 0 : d < 17 ? 1 : 2)
    }
  })

  return (
    <>
      <Ground detail={quality.detail} />
      {built.map((c, i) => <primitive key={i} object={c} />)}
    </>
  )
}

function grassGeometry(detail: Detail) {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = []
  const rnd = seeded(5)
  const [lo, hi, c] = [new Color('#5c6b3a'), new Color('#ffffff'), new Color()]
  for (let i = 0; i < 9 + detail * 2; i++) {
    const a = rnd() * 6.3
    const r = Math.sqrt(rnd()) * 0.19
    const h = 0.16 + rnd() * 0.26
    const lean = (0.25 + rnd() * 0.6) * h
    const w = 0.006 + rnd() * 0.006
    const [cx, cz, dx, dz] = [Math.cos(a) * r, Math.sin(a) * r, Math.cos(a + rnd()), Math.sin(a + rnd())]
    const s = pos.length / 3
    const N = 3
    for (let k = 0; k <= N; k++) {
      const u = k / N
      const ww = w * (1 - u * u)
      const px = cx + dx * lean * u * u
      const pz = cz + dz * lean * u * u
      c.lerpColors(lo, hi, 0.2 + u * 0.8)
      for (const side of k === N ? [0] : [-1, 1]) {
        pos.push(px - dz * ww * side, h * u * (1 - 0.18 * u), pz + dx * ww * side)
        nor.push(dx * -0.35, 0.93, dz * -0.35)
        col.push(c.r, c.g, c.b)
      }
    }
    idx.push(s, s + 1, s + 2, s + 2, s + 1, s + 3, s + 2, s + 3, s + 4, s + 4, s + 3, s + 5, s + 4, s + 5, s + 6)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
  g.setIndex(idx)
  return g
}

/** Kartu daun/bunga dari foto asli. Normal dibuat membulat supaya rimbunnya terasa bervolume. */
export function cardsGeometry(cards: { c: Vector3; size: number; bloom: boolean; n: Vector3; spin: number }[]) {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = []
  const o = new Object3D()
  const v = new Vector3()
  for (const k of cards) {
    o.position.copy(k.c)
    o.lookAt(v.copy(k.c).add(k.n))
    o.rotateZ(k.spin)
    o.updateMatrix()
    const s = pos.length / 3
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      v.set((x * k.size) / 2, (y * k.size) / 2, 0).applyMatrix4(o.matrix)
      pos.push(v.x, v.y, v.z)
      nor.push(k.n.x, k.n.y, k.n.z)
      uv.push((k.bloom ? 0 : 0.5) + (x + 1) / 4, (y + 1) / 2)
    }
    idx.push(s, s + 1, s + 2, s, s + 2, s + 3)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  g.setIndex(idx)
  return g
}

function bushGeometry() {
  const rnd = seeded(31)
  return cardsGeometry(Array.from({ length: 46 }, (_, i) => {
    const a = i * 2.4
    const e = rnd()
    const r = 0.5 * (0.5 + rnd() * 0.5)
    const n = new Vector3(Math.cos(a) * Math.sqrt(1 - e * e), e * 0.9 + 0.1, Math.sin(a) * Math.sqrt(1 - e * e)).normalize()
    return { c: n.clone().multiplyScalar(r).setY(n.y * r + 0.1), size: 0.36, bloom: rnd() < 0.22, n: n.add(new Vector3(rnd() - 0.5, rnd() - 0.2, rnd() - 0.5).multiplyScalar(0.7)).normalize(), spin: rnd() * 6.3 }
  }))
}

function Ground({ detail }: { detail: Detail }) {
  const t = useTextures(['aerial_grass_rock', 'aerial_grass_rock_n', 'grey_stone_path', 'grey_stone_path_n'])
  const [geo, mat] = useMemo(() => {
    const len = SPACING * (stops.length + 6)
    const g = new PlaneGeometry(90, len, detail ? 150 : 90, Math.round(len * (detail ? 1.6 : 1)))
    g.rotateX(-Math.PI / 2)
    g.translate(0, 0, SPACING * 2 - len / 2)
    const p = g.attributes.position
    const mask = new Float32Array(p.count * 2)
    for (let i = 0; i < p.count; i++) {
      const [x, z] = [p.getX(i), p.getZ(i)]
      p.setY(i, groundY(x, z))
      mask[i * 2] = x - pathX(z)
      mask[i * 2 + 1] = pondAt(x, z)
    }
    g.setAttribute('aMask', new BufferAttribute(mask, 2))
    g.computeVertexNormals()
    const m = new MeshStandardMaterial({ roughness: 0.95 })
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, {
        tG: { value: t.aerial_grass_rock }, tGn: { value: t.aerial_grass_rock_n }, tP: { value: t.grey_stone_path }, tPn: { value: t.grey_stone_path_n },
      })
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aMask; varying vec2 vMask; varying vec3 vW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMask = aMask; vW = position;')
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vMask; varying vec3 vW; uniform sampler2D tG, tGn, tP, tPn; float gPath;')
        .replace('#include <color_fragment>', `
          vec2 uvP = vW.xz * 0.36;
          vec3 stone = texture2D(tP, uvP).rgb;
          vec3 g1 = texture2D(tG, vW.xz * 0.22).rgb;
          vec3 g2 = texture2D(tG, vW.zx * 0.061 + 0.3).rgb;
          float edge = abs(vMask.x) + (g2.g - 0.35) * 0.9 + (0.32 - stone.g) * 0.7;
          gPath = smoothstep(1.32, 1.02, edge);
          vec3 soil = mix(g1, g2, 0.35) * vec3(0.62, 0.82, 0.55);
          soil = mix(soil, vec3(0.05, 0.045, 0.03), smoothstep(0.02, 0.5, vMask.y));
          diffuseColor.rgb = mix(soil, stone * vec3(1.75, 1.62, 1.46), gPath);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.97, 0.7, gPath);')
        .replace('#include <normal_fragment_maps>', `
          vec3 nm = mix(texture2D(tGn, vW.xz * 0.22).xyz, texture2D(tPn, uvP).xyz, gPath) * 2.0 - 1.0;
          normal = normalize(normal + (viewMatrix * vec4(nm.x, 0.0, -nm.y, 0.0)).xyz * mix(0.8, 1.5, gPath));`)
    }
    return [g, m] as const
  }, [t, detail])
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  return <mesh geometry={geo} material={mat} receiveShadow />
}

/** Gapura bunga: rangka tertutup daun, dengan bunga hias di atasnya. */
export function Arch({ half, height, count, seed, kinds, position, quality }: {
  half: number; height: number; count: number; seed: number; kinds: Species[]; position: [number, number, number]; quality: Quality
}) {
  const { gugus } = useTextures(['gugus'])
  const [px, , pz] = position
  const obj = useMemo(() => {
    const rnd = seeded(seed)
    const g = zone(pz + 1, pz - 1)
    const post = height - half
    const total = post * 2 + Math.PI * half
    const at = (t: number): [number, number, number, number] => {
      const d = t * total
      if (d < post) return [-half, d, -1, 0]
      if (d > total - post) return [half, total - d, 1, 0]
      const a = Math.PI - (d - post) / half
      return [Math.cos(a) * half, post + Math.sin(a) * half, Math.cos(a), Math.sin(a)]
    }
    const cards = Array.from({ length: Math.round(count * 1.7) }, (_, i) => {
      const [x, y, nx, ny] = at((i + rnd()) / (count * 1.7))
      const a = rnd() * 6.3
      const n = new Vector3(nx * Math.cos(a), ny * Math.cos(a), Math.sin(a) * 0.9 + 0.25).normalize()
      return { c: new Vector3(x, y, 0).addScaledVector(n, 0.07 + rnd() * 0.13), size: 0.3 + rnd() * 0.16, bloom: rnd() < 0.18, n, spin: rnd() * 6.3 }
    })
    const lo: FoliageOptions = { sway: 0, height: 0.02, shrink: [0.35, 1.3], glow: 0.8 }
    // Ukuran dihitung dari titik asal, jadi daun gapura tidak ikut mengecil
    const leafOpt: FoliageOptions = { sway: 0.012, height: 0.5, glow: 0.8 }
    const cast = quality.shadow > 0
    g.add(instances(cardsGeometry(cards), foliageMaterial(leafOpt, { map: gugus }, quality.antialias), [{ pos: [px, 0, pz], scale: 1, tint: '#d5dccb' }], cast ? foliageDepth(leafOpt, gugus) : undefined))

    const headOpt: FoliageOptions = { ...lo, petals: true, height: 0.001 }
    const mat = foliageMaterial(headOpt, { vertexColors: true, roughness: 0.58 }, quality.antialias)
    const depth = foliageDepth(headOpt)
    const o = new Object3D()
    const up = new Vector3(0, 1, 0)
    kinds.forEach((k) => {
      const items: Item[] = Array.from({ length: Math.floor(count / kinds.length) }, () => {
        const [x, y, nx, ny] = at(rnd())
        const a = (rnd() - 0.5) * 2.7
        const dir = new Vector3(nx * Math.sin(a), ny * Math.sin(a), Math.cos(a)).normalize()
        o.quaternion.setFromUnitVectors(up, dir)
        const r = 0.17 + rnd() * 0.1
        return {
          pos: [px + x + dir.x * r, y + dir.y * r, pz + dir.z * r], quat: o.quaternion.clone(), seed: rnd() * 0.6,
          scale: (k === 'mawar' ? 0.75 : 0.85) + rnd() * 0.45, tint: new Color(pick(tints[k], rnd())).offsetHSL(0, 0, (rnd() - 0.5) * 0.06),
        }
      })
      g.add(instances(headGeometry(k, Math.min(1, quality.detail) as Detail), mat, items, cast ? depth : undefined))
    })
    return g
  }, [half, height, count, seed, kinds, px, pz, gugus, quality])
  useEffect(() => () => disposeTree(obj), [obj])
  useFrame(({ camera }) => void inView(obj, camera.position.z, RANGE))
  return <primitive object={obj} />
}
