import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, Group, LatheGeometry, LineBasicMaterial,
  LineSegments, type Material, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D, RepeatWrapping, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { groundY, light, pathX, pendopo, type Quality, seeded, stops, stopZ, storySide, storyX } from './journey.ts'
import { type Part, useProps, useTextures } from './assets.ts'
import { disposeTree, instances, inView, type Item, zone } from './instances.ts'
import { headGeometry, tints } from './flowers.ts'
import { foliageMaterial } from './foliage.ts'

const zEvent = stopZ(stops.indexOf('event'))
const zStory = stopZ(stops.indexOf('story'))
const zGifts = stops.includes('gifts') ? stopZ(stops.indexOf('gifts')) : null

type V3 = [number, number, number]
const LANTERN = 1.5

/** Lentera di tepi jalan, dari teras cerita sampai penutup. */
export const pathLanterns: V3[] = (() => {
  const out: V3[] = []
  let side = 1
  for (let z = zStory - 27; z > stopZ(stops.length - 1) + 3; z -= 3.6) {
    const x = pathX(z) + side * 1.42
    out.push([x, groundY(x, z), z])
    side *= -1
  }
  return out
})()

/** Untaian lampu yang menyeberangi jalan. */
const strings: { a: V3; b: V3 }[] = []
{
  const row = (z0: number, n: number, gap: number, half: number, h: number) => {
    for (let i = 0; i < n; i++) {
      const [z1, z2] = [z0 - i * gap, z0 - (i + 1) * gap]
      const s = i % 2 ? 1 : -1
      strings.push({ a: [pathX(z1) + s * half, h, z1], b: [pathX(z2) - s * half, h, z2] })
    }
  }
  row(zEvent + 6.4, 5, 2.6, 4.9, 4.3)
  if (zGifts !== null) row(zGifts + 5, 4, 2.6, 4.7, 4)
}
const sag = ({ a, b }: { a: V3; b: V3 }, u: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] - Math.sin(u * Math.PI) * 0.75, a[2] + (b[2] - a[2]) * u]
export const bulbs: V3[] = strings.flatMap((s) => Array.from({ length: 13 }, (_, i) => sag(s, (i + 0.5) / 13)))

export const pendopoLamps: V3[] = [[-2.2, 0], [2.2, 0], [0, 2], [0, -2]].map(([x, z]) => {
  const [c, s] = [Math.cos(pendopo.yaw), Math.sin(pendopo.yaw)]
  return [pendopo.x + x * c + z * s, groundY(pendopo.x, pendopo.z) + 2.75, pendopo.z - x * s + z * c]
})

function put(parts: Part[], pos: V3, yaw: number, scale: number) {
  const g = new Group()
  for (const p of parts) {
    const m = new Mesh(p.geometry, p.material)
    m.castShadow = m.receiveShadow = true
    g.add(m)
  }
  g.position.set(...pos)
  g.rotation.y = yaw
  g.scale.setScalar(scale)
  return g
}

function roofTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const x = c.getContext('2d')!
  const rnd = seeded(4)
  x.fillStyle = '#2a1510'
  x.fillRect(0, 0, 256, 256)
  for (let r = 0; r < 8; r++) for (let k = -1; k < 8; k++) {
    const [px, py] = [k * 32 + (r % 2) * 16, r * 32]
    const g = x.createLinearGradient(px, py, px + 32, py + 6)
    const l = 28 + rnd() * 12
    g.addColorStop(0, `hsl(14 42% ${l - 9}%)`); g.addColorStop(0.45, `hsl(16 46% ${l + 5}%)`); g.addColorStop(1, `hsl(12 42% ${l - 13}%)`)
    x.fillStyle = g
    x.beginPath(); x.roundRect(px + 1, py - 10, 30, 39, [0, 0, 13, 13]); x.fill()
  }
  const t = new CanvasTexture(c)
  t.wrapS = t.wrapT = RepeatWrapping
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Pendopo joglo: umpak batu, saka kayu, dan atap bertingkat. */
function buildPendopo(kayu: Material, batu: Material) {
  const g = new Group()
  const add = (geo: BufferGeometry, mat: Material, x: number, y: number, z: number, ry = 0) => {
    const m = new Mesh(geo, mat)
    m.position.set(x, y, z)
    m.rotation.y = ry
    m.castShadow = m.receiveShadow = true
    g.add(m)
  }
  add(new BoxGeometry(9, 0.5, 8), batu, 0, 0.05, 0)
  add(new BoxGeometry(3, 0.25, 0.9), batu, 0, -0.05, 4.4)
  const outer = new CylinderGeometry(0.085, 0.1, 2.7, 10)
  const inner = new CylinderGeometry(0.13, 0.15, 3.9, 12)
  const foot = new CylinderGeometry(0.17, 0.24, 0.24, 8)
  for (const x of [-4, -1.35, 1.35, 4]) for (const z of [-3.5, -1.2, 1.2, 3.5]) {
    const core = Math.abs(x) < 2 && Math.abs(z) < 2
    add(core ? inner : outer, kayu, x, core ? 2.25 : 1.65, z)
    add(foot, batu, x, 0.4, z)
  }
  for (const z of [-3.5, 3.5]) add(new BoxGeometry(8.4, 0.2, 0.14), kayu, 0, 2.98, z)
  for (const x of [-4, 4]) add(new BoxGeometry(0.14, 0.2, 7.3), kayu, x, 2.98, 0)
  for (const z of [-1.2, 1.2]) add(new BoxGeometry(3.1, 0.24, 0.17), kayu, 0, 4.1, z)
  for (const x of [-1.35, 1.35]) add(new BoxGeometry(0.17, 0.24, 2.8), kayu, x, 4.1, 0)
  const map = roofTexture()
  const roofMat = new MeshStandardMaterial({ map, roughness: 0.85, side: 2, flatShading: true })
  const roof = (r1: number, r2: number, y1: number, y2: number) => {
    const [w1, d1, w2, d2] = [r1, r1 * 0.89, r2, r2 * 0.62]
    const p: number[] = [], uv: number[] = []
    const c1: V3[] = [[-w1, y1, d1], [w1, y1, d1], [w1, y1, -d1], [-w1, y1, -d1]]
    const c2: V3[] = [[-w2, y2, d2], [w2, y2, d2], [w2, y2, -d2], [-w2, y2, -d2]]
    const slope = Math.hypot(w1 - w2, y2 - y1)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      const [a, b, c, d] = [c1[i], c1[j], c2[j], c2[i]]
      const L = (i % 2 ? d1 : w1) * 2
      const l = (i % 2 ? d2 : w2) * 2
      const S = 0.7
      p.push(...a, ...b, ...c, ...a, ...c, ...d)
      const U = [[0, 0], [L, 0], [(L + l) / 2, slope], [(L - l) / 2, slope]].map(([x, y]) => [x * S, y * S])
      uv.push(...U[0], ...U[1], ...U[2], ...U[0], ...U[2], ...U[3])
    }
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(new Float32Array(p), 3))
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
    geo.computeVertexNormals()
    add(geo, roofMat, 0, 0, 0)
  }
  roof(5.4, 2.5, 2.85, 4.1)
  roof(2.5, 1.35, 4.1, 6)
  add(new CylinderGeometry(0.09, 0.09, 2.8, 8).rotateZ(Math.PI / 2), roofMat, 0, 6.05, 0)
  add(new BoxGeometry(2.7, 0.12, 1.7), kayu, 0, 5.93, 0)
  return g
}

function giftTexture(base: string, dot: string) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const x = c.getContext('2d')!
  x.fillStyle = base
  x.fillRect(0, 0, 128, 128)
  x.fillStyle = dot
  for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) {
    x.beginPath(); x.ellipse(i * 32 + (k % 2) * 16 + 8, k * 32 + 16, 3, 7, (i + k) % 2 ? 0.7 : -0.7, 0, 7); x.fill()
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

export function Props({ quality, portrait }: { quality: Quality; portrait: boolean }) {
  const parts = useProps()
  const { kayu, grey_stone_path } = useTextures(['kayu', 'grey_stone_path'])

  const { zones, glowMats } = useMemo(() => {
    const zones: Object3D[] = []
    const rnd = seeded(90)
    const cast = quality.shadow > 0
    const wood = new MeshStandardMaterial({ map: kayu, roughness: 0.75, color: '#c9a184' })
    const stone = new MeshStandardMaterial({ map: grey_stone_path, roughness: 0.9, color: '#d6cdc2' })
    const roses = foliageMaterial({ sway: 0, height: 0.001, petals: true }, { vertexColors: true }, false)
    const bouquet = (x: number, y: number, z: number, n: number, r: number, size: number) =>
      instances(headGeometry('mawar', Math.min(1, quality.detail) as 0 | 1), roses, Array.from({ length: n }, (_, i): Item => {
        const e = Math.sqrt(i / n)
        const a = i * 2.4
        const dir = new Vector3(Math.cos(a) * e, 1.05 - e * 0.75, Math.sin(a) * e).normalize()
        return {
          pos: [x + dir.x * r, y + dir.y * r, z + dir.z * r], scale: size * (0.85 + rnd() * 0.3), seed: 0,
          quat: new Mesh().quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir), tint: tints.mawar[[0, 1, 2, 5, 4][i % 5]],
        }
      }))

    // Cerita 1: meja kopi berdua
    {
      const z = zStory + (portrait ? 1.5 : 1)
      const x = storyX(0) + storySide(0) * (portrait ? -0.1 : 0.15)
      const y = groundY(x, z)
      const g = zone(z + 2, z - 2)
      const S = 0.62
      const top = y + 1.01 * S
      g.add(put(parts['round_wooden_table_01@0'], [x, y, z], 0.4, S))
      if (!portrait) g.add(put(parts['painted_wooden_chair_01@0'], [x - 0.95, y, z + 0.1], 1.45, 0.95), put(parts['painted_wooden_chair_01@0'], [x + 0.85, y, z + 0.35], -1.75, 0.95))
      g.add(put(parts['ceramic_vase_01@0'], [x, top, z - 0.12], 0, 0.62))
      g.add(bouquet(x, top + 0.22, z - 0.12, 11, 0.15, 0.55))
      const porcelain = new MeshStandardMaterial({ color: '#f7f1ea', roughness: 0.22 })
      const coffee = new MeshStandardMaterial({ color: '#2a1208', roughness: 0.12 })
      const cup = new LatheGeometry([[0, 0], [0.03, 0], [0.034, 0.008], [0.05, 0.04], [0.056, 0.075], [0.052, 0.075], [0.045, 0.04], [0, 0.012]].map(([a, b]) => new Vector2(a, b)), 28)
      const saucer = new LatheGeometry([[0, 0], [0.05, 0.002], [0.092, 0.014], [0.09, 0.018], [0.045, 0.008], [0, 0.008]].map(([a, b]) => new Vector2(a, b)), 28)
      for (const s of [-1, 1]) {
        const c = new Group()
        const liquid = new Mesh(new CircleGeometry(0.05, 24).rotateX(-Math.PI / 2).translate(0, 0.066, 0), coffee)
        const ear = new Mesh(new TorusGeometry(0.022, 0.006, 8, 16), porcelain)
        ear.position.set(0.068, 0.042, 0)
        c.add(new Mesh(cup, porcelain), new Mesh(saucer, porcelain), liquid, ear)
        c.position.set(x + s * 0.24, top, z + 0.16)
        c.rotation.y = s
        c.scale.setScalar(1.25)
        c.traverse((o) => void (o.castShadow = cast))
        g.add(c)
      }
      zones.push(g)
    }

    // Cerita 2: bebatuan berlumut, seperti di lereng gunung
    if (stops.filter((s) => s === 'story').length > 1) {
      const z = stopZ(stops.indexOf('story') + 1)
      const g = zone(z + 5, z - 5)
      const list: [string, number, number, number, number][] = [
        ['01', 1.75, 0.5, 0.42, 0.4], ['02', 2.9, -0.9, 0.55, 2], ['04', 1.45, -1.3, 0.4, 4], ['05', 3.6, 1.1, 0.42, 1.2],
        ['02', -4.2, -2.6, 0.5, 3], ['01', -5.2, -1, 0.62, 5], ['04', 0.75, 1.15, 0.16, 1],
      ]
      for (const [k, dx, dz, s, yaw] of list) {
        const x = storyX(1) + storySide(1) * dx * (portrait && Math.abs(dx) < 2 ? 0.8 : 1)
        g.add(put(parts[`rock_moss_set_01_rock${k}@0`], [x, groundY(x, z + dz) + 0.05, z + dz], yaw, s))
      }
      zones.push(g)
    }

    // Cerita 3: bangku teras
    if (stops.filter((s) => s === 'story').length > 2) {
      const z = stopZ(stops.indexOf('story') + 2) + (portrait ? 1.25 : 0.9)
      const x = storyX(2) + storySide(2) * (portrait ? 0 : 0.1)
      const g = zone(z + 2, z - 2)
      const y = groundY(x, z)
      g.add(put(parts['painted_wooden_bench@0'], [x, y, z], portrait ? 0 : -0.2, 1.05))
      g.add(put(parts['wooden_lantern_01@0'], [x + 0.85, y, z + 0.15], 0.5, 1.1))
      g.add(bouquet(x - 0.2, y + 0.5, z + 0.08, 9, 0.12, 0.55))
      zones.push(g)
    }

    // Acara: kursi tamu menghadap gapura, pendopo di kejauhan
    {
      const g = zone(zEvent + 6, zEvent - 3)
      const chairs: Item[] = []
      for (let r = 0; r < 4; r++) for (const side of [-1, 1]) for (let k = 0; k < 4; k++) {
        const z = zEvent + 1.3 + r * 1.12
        const x = pathX(z) + side * (1.75 + k * 0.72)
        chairs.push({ pos: [x, groundY(x, z) - 0.01, z], yaw: Math.PI + (rnd() - 0.5) * 0.1, scale: 1.02 })
      }
      const c = parts['painted_wooden_chair_01@0'][0]
      const m = instances(c.geometry, c.material, chairs)
      m.castShadow = cast
      g.add(m)
      // Karangan bunga di ujung baris
      for (let r = 0; r < 4; r += 1) for (const side of [-1, 1]) {
        const z = zEvent + 1.3 + r * 1.12
        g.add(bouquet(pathX(z) + side * 1.47, 0.74, z + 0.24, 7, 0.09, 0.5))
      }
      zones.push(g)
      const p = buildPendopo(wood, stone)
      p.position.set(pendopo.x, groundY(pendopo.x, pendopo.z), pendopo.z)
      p.rotation.y = pendopo.yaw
      const pz = zone(pendopo.z + 6, pendopo.z - 6, p)
      zones.push(pz)
    }

    // Tiang dan kabel untaian lampu
    const bulbMat = new MeshBasicMaterial({ color: '#fff0c8' })
    {
      const g = zone(zEvent + 8, -1e9)
      const pts: number[] = []
      const poles = new Map<string, V3>()
      for (const s of strings) {
        for (let i = 0; i < 20; i++) pts.push(...sag(s, i / 20), ...sag(s, (i + 1) / 20))
        for (const e of [s.a, s.b]) poles.set(e.map((v) => v.toFixed(1)).join(), e)
      }
      const line = new BufferGeometry()
      line.setAttribute('position', new BufferAttribute(new Float32Array(pts), 3))
      const wires = new LineSegments(line, new LineBasicMaterial({ color: '#241a16' }))
      wires.frustumCulled = false
      g.add(wires)
      const pole = instances(new CylinderGeometry(0.035, 0.05, 1, 8).translate(0, 0.5, 0), wood, [...poles.values()].map(([x, y, z]) => ({ pos: [x, groundY(x, z) - 0.1, z], scale: [1, y - groundY(x, z) + 0.12, 1] })))
      pole.castShadow = cast
      g.add(pole, instances(new SphereGeometry(0.045, 10, 8), bulbMat, bulbs.map((p) => ({ pos: [p[0], p[1] - 0.05, p[2]], scale: 1 }))))
      zones.push(g)
    }

    // Lentera kayu di tepi jalan, dan lentera kuningan di pendopo
    for (const [i, p] of pathLanterns.entries()) zones.push(zone(p[2] + 0.5, p[2] - 0.5, put(parts['wooden_lantern_01@0'], p, i * 1.3, LANTERN)))
    for (const p of pendopoLamps) zones.push(zone(p[2] + 0.5, p[2] - 0.5, put(parts['brass_diya_lantern@0'], [p[0], p[1] - 0.1, p[2]], 0, 2.4)))

    // Kado di bawah untaian lampu
    if (zGifts !== null) {
      const g = zone(zGifts + 4, zGifts - 4)
      const wraps = [['#8e1549', '#d9617f'], ['#f3e3d3', '#d8b48a'], ['#12463f', '#3d8375'], ['#c98a2b', '#f0c878']].map(([a, b]) => new MeshStandardMaterial({ map: giftTexture(a, b), roughness: 0.42 }))
      const ribbons = ['#f6d9a6', '#b3205c', '#f3e3d3', '#7c123f'].map((c) => new MeshStandardMaterial({ color: c, roughness: 0.28, metalness: 0.15 }))
      const gift = (dx: number, y: number, dz: number, w: number, h: number, k: number, yaw: number) => {
        const z = zGifts + dz
        const x = pathX(z) + dx
        const b = new Group()
        const box = (gw: number, gh: number, gd: number, mat: Material, gy: number, r = 0.012) => {
          const m = new Mesh(new RoundedBoxGeometry(gw, gh, gd, 2, r), mat)
          m.position.y = gy
          m.castShadow = m.receiveShadow = true
          b.add(m)
        }
        box(w, h * 0.8, w, wraps[k], h * 0.4)
        box(w * 1.07, h * 0.2, w * 1.07, wraps[k], h * 0.88)
        box(w * 0.14, h * 1.005, w * 1.085, ribbons[k], h * 0.5, 0.004)
        box(w * 1.085, h * 1.005, w * 0.14, ribbons[k], h * 0.5, 0.004)
        for (let i = 0; i < 4; i++) {
          const loop = new Mesh(new TorusGeometry(w * 0.13, w * 0.035, 8, 20), ribbons[k])
          loop.scale.set(1.35, 0.8, 1.6)
          loop.position.set(Math.cos(i * 1.57) * w * 0.15, h * 1.04 + w * 0.07, Math.sin(i * 1.57) * w * 0.15)
          loop.rotation.set(0.5, -i * 1.57, 0.5)
          loop.castShadow = true
          b.add(loop)
        }
        b.position.set(x, groundY(x, z) + y, z)
        b.rotation.y = yaw
        g.add(b)
      }
      const k = portrait ? 0.78 : 1
      gift(-2.5 * k, 0, 1.2, 0.75, 0.6, 0, 0.3); gift(-2.45 * k, 0.72, 1.2, 0.48, 0.38, 1, 0.9); gift(-1.75 * k, 0, 2, 0.46, 0.4, 2, -0.3)
      gift(2.4 * k, 0, 0.9, 0.8, 0.52, 3, -0.4); gift(2.4 * k, 0.63, 0.9, 0.5, 0.42, 0, 0.2); gift(1.7 * k, 0, 1.8, 0.5, 0.36, 1, 0.5); gift(3.3 * k, 0, 1.9, 0.55, 0.5, 2, 0.1)
      zones.push(g)
    }

    // Kaca dan api lentera menyala saat gelap
    const glowMats = new Set<MeshStandardMaterial>()
    for (const k of ['wooden_lantern_01@0', 'brass_diya_lantern@0']) for (const p of parts[k]) {
      const m = p.material as MeshStandardMaterial
      if (!/glass|flame/.test(m.name)) continue
      m.emissive = new Color('#ff9d3c')
      m.transparent = false
      m.roughness = 0.3
      glowMats.add(m)
    }
    return { zones, glowMats }
  }, [parts, kayu, grey_stone_path, quality, portrait])

  useEffect(() => () => zones.forEach((z) => z.traverse((o) => { if ((o as { isInstancedMesh?: boolean }).isInstancedMesh) disposeTree(o) })), [zones])
  useFrame(({ camera }) => {
    zones.forEach((z) => void inView(z, camera.position.z, 48))
    const on = Math.max(0, light.t - 1.5) / 1.5
    glowMats.forEach((m) => (m.emissiveIntensity = 0.1 + on * 2.4))
  })
  return zones.map((z, i) => <primitive key={`${portrait}-${i}`} object={z} />)
}
