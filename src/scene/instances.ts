import { type BufferGeometry, Color, Group, InstancedBufferAttribute, InstancedMesh, type Material, Object3D, type Quaternion } from 'three'

export type Item = {
  pos: [number, number, number]; yaw?: number; scale: number | [number, number, number]; tint?: string | Color; seed?: number; quat?: Quaternion
}

export function instances(base: BufferGeometry, material: Material, items: Item[], depth?: Material) {
  const g = base.clone()
  const tint = new Float32Array(items.length * 3)
  const seed = new Float32Array(items.length)
  const mesh = new InstancedMesh(g, material, items.length)
  const o = new Object3D()
  const c = new Color()
  items.forEach((it, i) => {
    o.position.set(...it.pos)
    if (it.quat) o.quaternion.copy(it.quat)
    else o.rotation.set(0, it.yaw ?? 0, 0)
    if (typeof it.scale === 'number') o.scale.setScalar(it.scale)
    else o.scale.set(...it.scale)
    o.updateMatrix()
    mesh.setMatrixAt(i, o.matrix)
    c.set(it.tint ?? '#fff').toArray(tint, i * 3)
    seed[i] = it.seed ?? 0
  })
  g.setAttribute('iTint', new InstancedBufferAttribute(tint, 3))
  g.setAttribute('iSeed', new InstancedBufferAttribute(seed, 1))
  mesh.frustumCulled = false
  mesh.receiveShadow = true
  if (depth) {
    mesh.castShadow = true
    mesh.customDepthMaterial = depth
  }
  return mesh
}

/** Kelompok benda di rentang z tertentu; digambar hanya bila mungkin terlihat. */
export function zone(near: number, far: number, ...children: Object3D[]) {
  const g = new Group()
  g.userData = { near, far }
  if (children.length) g.add(...children)
  return g
}
export const inView = (g: Object3D, camZ: number, range: number) => (g.visible = g.userData.far < camZ + 1.5 && g.userData.near > camZ - range)

export function disposeTree(root: Object3D) {
  root.traverse((o) => {
    const m = o as InstancedMesh
    m.geometry?.dispose()
    if (m.isInstancedMesh) m.dispose()
  })
}
export const pick = <T,>(a: readonly T[], r: number) => a[Math.min(a.length - 1, Math.floor(r * a.length))]
