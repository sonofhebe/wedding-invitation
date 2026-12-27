import { useLoader } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, type Material, type Mesh, RepeatWrapping, SRGBColorSpace, type Texture, TextureLoader } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

const load = (url: string) => useLoader(GLTFLoader, url, (l) => void l.setMeshoptDecoder(MeshoptDecoder))

export type Part = { geometry: BufferGeometry; material: Material }
const cache = new WeakMap<object, Record<string, Part[]>>()

/** Kembalikan ke float dan terapkan transformasi simpul, supaya bisa di-instance. */
function bake(m: Mesh): Part {
  const g = new BufferGeometry()
  for (const name of ['position', 'normal', 'uv'] as const) {
    const a = m.geometry.getAttribute(name)
    if (!a) continue
    const out = new Float32Array(a.count * a.itemSize)
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k)
    g.setAttribute(name, new BufferAttribute(out, a.itemSize))
  }
  g.setIndex(m.geometry.index)
  g.applyMatrix4(m.matrixWorld)
  return { geometry: g, material: m.material as Material }
}

function parts(url: string) {
  const gltf = load(url)
  let r = cache.get(gltf)
  if (!r) {
    r = {}
    gltf.scene.updateMatrixWorld(true)
    gltf.scene.traverse((o) => {
      if (!(o as Mesh).isMesh) return
      // Benda dengan beberapa material dimuat sebagai grup berisi beberapa mesh
      let n = o
      while (n.parent && n.parent !== gltf.scene) n = n.parent
      ;(r![(n.userData.name as string) || n.name] ??= []).push(bake(o as Mesh))
    })
    cache.set(gltf, r)
  }
  return r
}
export const usePlants = () => parts('/aset/tanaman.glb')
export const useProps = () => parts('/aset/benda.glb')

export function useTextures<const T extends readonly string[]>(names: T) {
  const list = useLoader(TextureLoader, names.map((n) => `/aset/${n}.webp`)) as Texture[]
  return Object.fromEntries(names.map((n, i) => {
    const t = list[i]
    t.wrapS = t.wrapT = RepeatWrapping
    t.anisotropy = 8
    if (!n.endsWith('_n')) t.colorSpace = SRGBColorSpace
    return [n, t]
  })) as Record<T[number], Texture>
}

/** Tunggu semua berkas sekaligus. Tanpa ini taman dibangun ulang tiap satu berkas selesai. */
export function useAllAssets(photos: string[]) {
  usePlants()
  useProps()
  for (const set of sets) useTextures(set)
  for (const src of photos) useLoader(TextureLoader, src)
}
const sets = [['aerial_grass_rock', 'aerial_grass_rock_n', 'grey_stone_path', 'grey_stone_path_n'], ['gugus'], ['bark_willow', 'bark_willow_n', 'gugus'], ['kayu', 'grey_stone_path'], ['kayu']]
export function preloadAssets(photos: string[]) {
  for (const url of ['/aset/tanaman.glb', '/aset/benda.glb']) useLoader.preload(GLTFLoader, url, (l) => void l.setMeshoptDecoder(MeshoptDecoder))
  for (const set of sets) useLoader.preload(TextureLoader, set.map((n) => `/aset/${n}.webp`))
  for (const src of photos) useLoader.preload(TextureLoader, src)
}
