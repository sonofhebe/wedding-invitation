import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, Color, MeshStandardMaterial, Quaternion, Vector3 } from 'three'
import { blocked, groundY, pathX, type Quality, seeded, SPACING, stops } from './journey.ts'
import { cardsGeometry } from './Garden.tsx'
import { foliageDepth, foliageMaterial, type FoliageOptions } from './foliage.ts'
import { disposeTree, instances, inView, type Item, pick, zone } from './instances.ts'
import { useTextures } from './assets.ts'

/** Pohon bercabang rekursif: kulit kayu dan bunganya dari foto asli. */
function tree(seed: number, detail: number) {
  const rnd = seeded(seed)
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = []
  const tips: Vector3[] = []
  const up = new Vector3(0, 1, 0)

  const branch = (from: Vector3, dir: Vector3, len: number, r: number, level: number) => {
    const N = level < 2 ? 6 : 3
    const K = [9, 6, 5, 4][level]
    const s = pos.length / 3
    const p = from.clone()
    const d = dir.clone()
    const q = new Quaternion()
    const v = new Vector3()
    for (let i = 0; i <= N; i++) {
      const u = i / N
      const rr = r * (1 - u * 0.42) * (level === 0 && i === 0 ? 1.45 : 1)
      q.setFromUnitVectors(up, d)
      for (let k = 0; k <= K; k++) {
        const a = (k / K) * Math.PI * 2
        v.set(Math.cos(a), 0, Math.sin(a)).applyQuaternion(q)
        pos.push(p.x + v.x * rr, p.y + v.y * rr, p.z + v.z * rr)
        nor.push(v.x, v.y, v.z)
        uv.push((k / K) * Math.max(1, Math.round(r * 14)), (u * len) / 1.1)
      }
      if (i === N) break
      for (let k = 0; k < K; k++) {
        const a = s + i * (K + 1) + k
        idx.push(a, a + K + 1, a + 1, a + 1, a + K + 1, a + K + 2)
      }
      p.addScaledVector(d, len / N)
      d.add(v.set(rnd() - 0.5, (rnd() - 0.42) * 0.8, rnd() - 0.5).multiplyScalar(level ? 0.34 : 0.2)).normalize()
      if (level === 3 || (level === 2 && i > 0)) tips.push(p.clone())
    }
    if (level === 3) return
    const kids = [4, 3, 3][level]
    const spin = rnd() * 6.3
    for (let k = 0; k < kids; k++) {
      const a = spin + (k / kids) * Math.PI * 2 + rnd() * 0.5
      const open = 0.55 + rnd() * 0.35
      v.set(Math.cos(a) * open, 0.5 + rnd() * 0.3, Math.sin(a) * open).applyQuaternion(q.setFromUnitVectors(up, d.clone().lerp(up, 0.35).normalize())).normalize()
      branch(p.clone().addScaledVector(d, -len * 0.12 * k), v.clone(), len * (0.66 + rnd() * 0.16), r * 0.5, level + 1)
    }
  }
  branch(new Vector3(0, -0.15, 0), new Vector3(0.06, 1, 0.03).normalize(), 2.1, 0.17, 0)

  const wood = new BufferGeometry()
  wood.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  wood.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3))
  wood.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  wood.setIndex(idx)

  const mid = tips.reduce((a, b) => a.add(b), new Vector3()).divideScalar(tips.length)
  mid.y -= 0.7
  const per = [3, 5, 7][detail]
  const cards = tips.flatMap((t) => Array.from({ length: per }, () => {
    const c = t.clone().add(new Vector3(rnd() - 0.5, rnd() - 0.4, rnd() - 0.5).multiplyScalar(0.72))
    const n = c.clone().sub(mid).normalize().add(new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.9)).normalize()
    return { c, size: 0.5 + rnd() * 0.24, bloom: rnd() < 0.72, n, spin: rnd() * 6.3 }
  }))
  return { wood, crown: cardsGeometry(cards) }
}

export function Trees({ quality }: { quality: Quality }) {
  const { bark_willow, bark_willow_n, gugus } = useTextures(['bark_willow', 'bark_willow_n', 'gugus'])
  const zones = useMemo(() => {
    const rnd = seeded(71)
    const kinds = [tree(3, quality.detail), tree(8, quality.detail)]
    const wood: FoliageOptions = { sway: 0, height: 0.6, glow: 0 }
    const crown: FoliageOptions = { sway: 0.035, height: 2.4, glow: 0.95 }
    const woodMat = foliageMaterial(wood, { map: bark_willow, normalMap: bark_willow_n, roughness: 0.95 }, false)
    ;(woodMat as MeshStandardMaterial).alphaTest = 0
    const crownMat = foliageMaterial(crown, { map: gugus, roughness: 0.55 }, quality.antialias)
    const [woodDepth, crownDepth] = [foliageDepth(wood), foliageDepth(crown, gugus)]
    const cast = quality.shadow > 0
    return Array.from({ length: (stops.length + 2) * 2 }, (_, i) => {
      const z0 = SPACING / 2 - (i * SPACING) / 2 - 3
      const g = zone(z0 + 4, z0 - SPACING / 2 - 4)
      const items: Item[][] = [[], []]
      for (const side of [-1, 1]) for (let n = 0; n < 2; n++) {
        const z = z0 - rnd() * (SPACING / 2)
        const x = pathX(z) + side * (n ? 9 + rnd() * 6 : 4.6 + rnd() * 2.2)
        if (blocked(x, z, 0.4) || (n === 0 && rnd() < 0.28)) continue
        items[rnd() < 0.5 ? 0 : 1].push({
          pos: [x, groundY(x, z), z], yaw: rnd() * 6.3, scale: 0.85 + rnd() * 0.5, seed: rnd(),
          tint: new Color(pick(['#ffffff', '#ffd3df', '#ffe9da', '#ffbdd0', '#fff6ee'], rnd())),
        })
      }
      items.forEach((list, k) => {
        if (!list.length) return
        g.add(instances(kinds[k].wood, woodMat, list.map((x) => ({ ...x, tint: '#d8cabc' })), cast ? woodDepth : undefined))
        g.add(instances(kinds[k].crown, crownMat, list, cast ? crownDepth : undefined))
      })
      return g
    })
  }, [bark_willow, bark_willow_n, gugus, quality])
  useEffect(() => () => zones.forEach(disposeTree), [zones])
  useFrame(({ camera }) => zones.forEach((z) => void inView(z, camera.position.z, 60)))
  return zones.map((z, i) => <primitive key={i} object={z} />)
}
