// Mengolah aset mentah Poly Haven (CC0) menjadi berkas ringan di public/aset. Jalankan: npm run aset
import { readFileSync, statSync, readdirSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions'
import { dedup, getBounds, meshopt, prune, simplifyPrimitive, transformMesh, weld } from "@gltf-transform/functions"
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'

const RAW = 'aset-mentah'
const OUT = 'public/aset'
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })

/** Atlas tanaman berlatar hitam: jadikan transparan, lalu lebarkan warna tepi supaya tidak ada garis hitam. */
async function cutout(file, size) {
  const { data, info } = await sharp(file).resize(size, size).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const n = info.width
  const out = Buffer.alloc(n * n * 4)
  let solid = new Uint8Array(n * n)
  for (let i = 0; i < n * n; i++) {
    const m = Math.max(data[i * 3], data[i * 3 + 1], data[i * 3 + 2])
    const a = Math.max(0, Math.min(1, (m - 9) / 20))
    for (let k = 0; k < 3; k++) out[i * 4 + k] = data[i * 3 + k]
    out[i * 4 + 3] = a * 255
    solid[i] = a > 0.9 ? 1 : 0
  }
  for (let pass = 0; pass < 10; pass++) {
    const next = solid.slice()
    for (let y = 1; y < n - 1; y++)
      for (let x = 1; x < n - 1; x++) {
        const i = y * n + x
        if (solid[i]) continue
        let r = 0, g = 0, b = 0, c = 0
        for (const j of [i - 1, i + 1, i - n, i + n]) if (solid[j]) { r += out[j * 4]; g += out[j * 4 + 1]; b += out[j * 4 + 2]; c++ }
        if (c) { out[i * 4] = r / c; out[i * 4 + 1] = g / c; out[i * 4 + 2] = b / c; next[i] = 1 }
      }
    solid = next
  }
  return sharp(out, { raw: { width: n, height: n, channels: 4 } })
}

async function build(target, list) {
  const dst = new Document()
  dst.createBuffer()
  dst.createExtension(EXTTextureWebP).setRequired(true)
  const scene = dst.createScene()
  for (const it of list) {
    const src = await io.read(`${RAW}/${it.id}/${it.id}.gltf`)
    const mats = new Map()
    const tex = (kind) => readdirSync(`${RAW}/${it.id}/textures`).find((f) => f.startsWith(it.id + '_' + kind))
    const material = async (m) => {
      if (mats.has(m)) return mats.get(m)
      const out = dst.createMaterial(m.getName()).setRoughnessFactor(1).setMetallicFactor(0)
      mats.set(m, out)
      if (/glass|flame/.test(m.getName())) return out.setBaseColorFactor([1, 0.8, 0.5, 1])
      const img = it.plant ? await cutout(`${RAW}/${it.id}/textures/${tex('diff')}`, it.size) : sharp(`${RAW}/${it.id}/textures/${tex('diff')}`).resize(it.size, it.size)
      const add = async (name, s) => dst.createTexture(name).setMimeType('image/webp').setImage(await s.toBuffer())
      out.setBaseColorTexture(await add(it.id, img.webp({ quality: 80, alphaQuality: 85 })))
      if (it.normal) out.setNormalTexture(await add(it.id + '_n', sharp(`${RAW}/${it.id}/textures/${tex('nor_gl')}`).resize(it.normal, it.normal).webp({ quality: 82 })))
      if (it.arm) {
        const t = await add(it.id + '_arm', sharp(`${RAW}/${it.id}/textures/${tex('arm')}`).resize(it.arm, it.arm).webp({ quality: 75 }))
        out.setMetallicRoughnessTexture(t).setOcclusionTexture(t).setMetallicFactor(1)
      }
      return out
    }
    const nodes = src.getRoot().listNodes().filter((n) => n.getMesh() && (!it.only || it.only.test(n.getName())))
    const groups = it.whole ? [nodes] : nodes.map((n) => [n])
    for (const group of groups) {
      const b = getBounds(group[0])
      const off = it.whole ? [0, 0, 0] : [-(b.min[0] + b.max[0]) / 2, 0, -(b.min[2] + b.max[2]) / 2]
      const name = it.whole ? it.id : group[0].getName().replace('_LOD0', '')
      for (const [lod, ratio] of it.lods.entries()) {
        const mesh = dst.createMesh(name)
        for (const node of group) {
          const wm = [...node.getWorldMatrix()]
          for (let k = 0; k < 3; k++) wm[12 + k] += off[k]
          for (const p of node.getMesh().listPrimitives()) {
            const q = dst.createPrimitive().setMaterial(await material(p.getMaterial()))
            const acc = (a) => dst.createAccessor().setType(a.getType()).setArray(a.getArray().slice()).setBuffer(dst.getRoot().listBuffers()[0])
            for (const s of ['POSITION', 'NORMAL', 'TEXCOORD_0']) if (p.getAttribute(s)) q.setAttribute(s, acc(p.getAttribute(s)))
            q.setIndices(acc(p.getIndices()))
            const tmp = dst.createMesh().addPrimitive(q)
            transformMesh(tmp, wm)
            for (const x of tmp.listPrimitives()) { tmp.removePrimitive(x); mesh.addPrimitive(x) }
            tmp.dispose()
          }
        }
        mesh.setName(`${name}@${lod}`).setExtras({ ratio })
        scene.addChild(dst.createNode(`${name}@${lod}`).setMesh(mesh))
      }
    }
  }
  await dst.transform(dedup({ propertyTypes: ['Texture', 'Material'] }), weld())
  for (const m of dst.getRoot().listMeshes()) {
    const { ratio } = m.getExtras()
    if (ratio < 1) for (const p of m.listPrimitives()) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio, error: 0.06, lockBorder: false })
    m.setExtras({})
    console.log('  ', m.getName(), m.listPrimitives().map((p) => p.getIndices().getCount() / 3).join('+'))
  }
  await dst.transform(prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
  await io.write(`${OUT}/${target}`, dst)
  console.log(target, (statSync(`${OUT}/${target}`).size / 1e6).toFixed(2), 'MB')
}

await build('tanaman.glb', [
  { id: 'periwinkle_plant', plant: true, size: 1024, lods: [0.22, 0.07] },
  { id: 'flower_gazania', plant: true, size: 1024, lods: [0.5, 0.18], only: /_[defgh]_/ },
  { id: 'flower_ursinia', plant: true, size: 512, lods: [0.25, 0.09], only: /_[bcd]_/ },
  { id: 'flower_empodium', plant: true, size: 512, lods: [1, 0.5], only: /_[abc]_/ },
])
await build('benda.glb', [
  { id: 'rock_moss_set_01', size: 1024, normal: 512, lods: [0.12], only: /rock0[1245]/ },
  { id: 'wooden_lantern_01', size: 512, normal: 512, lods: [0.3], whole: true },
  { id: 'brass_diya_lantern', size: 512, arm: 256, lods: [0.25], whole: true },
  { id: 'painted_wooden_bench', size: 512, normal: 512, lods: [1] },
  { id: 'painted_wooden_chair_01', size: 512, lods: [1] },
  { id: 'round_wooden_table_01', size: 512, normal: 512, lods: [0.4], whole: true },
  { id: 'ceramic_vase_01', size: 128, lods: [0.25] },
])

// Tekstur tanah, jalan, dan kulit kayu
for (const [f, s] of [['grey_stone_path', 1024], ['aerial_grass_rock', 1024], ['bark_willow', 512]]) {
  await sharp(`${RAW}/tekstur/${f}_Diffuse.jpg`).resize(s, s).webp({ quality: 78 }).toFile(`${OUT}/${f}.webp`)
  await sharp(`${RAW}/tekstur/${f}_nor_gl.jpg`).resize(s / 2, s / 2).webp({ quality: 80 }).toFile(`${OUT}/${f}_n.webp`)
}
await sharp(`${RAW}/wooden_lantern_01/textures/wooden_lantern_01_diff_1k.jpg`).extract({ left: 100, top: 318, width: 420, height: 150 }).resize(512, 512, { fit: 'fill' }).webp({ quality: 80 }).toFile(`${OUT}/kayu.webp`)

// Kartu bunga pohon: gugusan bunga dan daun dari foto tapak dara, diputihkan menjadi nuansa kamboja
{
  /** Sisakan hanya objek yang ada di tengah potongan, buang serpihan di sekitarnya. */
  const only = async (img) => {
    const { data, info } = await img.raw().toBuffer({ resolveWithObject: true })
    const { width: w, height: h } = info
    const seen = new Uint8Array(w * h)
    const stack = [Math.floor(h / 2) * w + Math.floor(w / 2)]
    while (stack.length) {
      const i = stack.pop()
      if (i < 0 || i >= w * h || seen[i] || data[i * 4 + 3] < 40) continue
      seen[i] = 1
      if (i % w) stack.push(i - 1)
      if (i % w < w - 1) stack.push(i + 1)
      stack.push(i - w, i + w)
    }
    for (let i = 0; i < w * h; i++) if (!seen[i]) data[i * 4 + 3] = 0
    return { data, info }
  }
  const atlas = await (await cutout(`${RAW}/periwinkle_plant/textures/periwinkle_plant_diff_1k.jpg`, 1024)).png().toBuffer()
  const flower = async (deg, size) => {
    const { data, info } = await only(sharp(atlas).extract({ left: 285, top: 240, width: 250, height: 262 }))
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]]
      const l = Math.min(255, (r * 0.6 + b * 0.4) * 1.12)
      data[i] = Math.min(255, l * 1.04); data[i + 1] = l * 0.74 + g * 0.24; data[i + 2] = l * 0.86
      const x = (i / 4) % 250 - 125, y = Math.floor(i / 4 / 250) - 131, d = Math.hypot(x, y)
      if (d < 34) { const k = 1 - d / 34; data[i] = data[i] * (1 - k) + 255 * k; data[i + 1] = data[i + 1] * (1 - k) + 190 * k; data[i + 2] = data[i + 2] * (1 - k) + 60 * k }
    }
    return sharp(data, { raw: info }).rotate(deg, { background: '#0000' }).resize(size, size, { fit: 'inside' }).png().toBuffer()
  }
  const cutLeaf = await only(sharp(atlas).extract({ left: 340, top: 806, width: 290, height: 196 }))
  const leaf = async (deg, size) =>
    sharp(cutLeaf.data, { raw: cutLeaf.info }).rotate(deg, { background: '#0000' }).resize(size, size, { fit: 'inside' }).png().toBuffer()
  const at = (cx, cy, s) => ({ left: Math.round(cx - s / 2), top: Math.round(cy - s / 2) })
  const layers = []
  for (const [x, y, d, s] of [[120, 130, 20, 210], [380, 120, 140, 210], [130, 380, 250, 210], [390, 390, 60, 210], [256, 256, 330, 220]]) layers.push({ input: await leaf(d, s), ...at(x, y, s) })
  for (const [x, y, d, s] of [[150, 160, 10, 170], [330, 130, 50, 160], [250, 270, 95, 190], [120, 330, 140, 160], [370, 300, 200, 175], [260, 415, 260, 160]]) layers.push({ input: await flower(d, s), ...at(x, y, s) })
  for (const [x, y, d, s] of [[640, 130, 15, 220], [880, 130, 100, 220], [768, 256, 190, 240], [650, 390, 280, 220], [890, 385, 330, 220], [768, 110, 60, 200], [768, 410, 230, 200]]) layers.push({ input: await leaf(d, s), ...at(x, y, s) })
  await sharp({ create: { width: 1024, height: 512, channels: 4, background: '#e9b9c600' } }).composite(layers).webp({ quality: 82 }).toFile(`${OUT}/gugus.webp`)
}

// Foto langit asli sebagai pengganti sementara foto cerita
function hdr(file) {
  const b = readFileSync(file)
  let p = b.indexOf('\n\n') + 2
  const e = b.indexOf('\n', p)
  const [, h, , w] = b.toString('latin1', p, e).split(' ').map(Number)
  p = e + 1
  const out = new Float32Array(w * h * 3)
  const line = new Uint8Array(w * 4)
  for (let y = 0; y < h; y++) {
    p += 4
    for (let c = 0; c < 4; c++) for (let x = 0; x < w; ) {
      const n = b[p++]
      if (n > 128) { line.fill(b[p++], c * w + x, c * w + x + n - 128); x += n - 128 } else { for (let k = 0; k < n; k++) line[c * w + x++] = b[p++] }
    }
    for (let x = 0; x < w; x++) { const s = 2 ** (line[3 * w + x] - 136); for (let c = 0; c < 3; c++) out[(y * w + x) * 3 + c] = line[c * w + x] * s }
  }
  return { w, h, out }
}
for (const [i, [file, left, expo]] of [['belfast_sunset_puresky', 120, 0.3], ['evening_road_01_puresky', 420, 0.25], ['belfast_sunset_puresky', 620, 0.22]].entries()) {
  const { w, h, out } = hdr(`${RAW}/hdri/${file}.hdr`)
  const px = Buffer.alloc(w * h * 3)
  for (let k = 0; k < px.length; k++) { const v = out[k] * expo; px[k] = 255 * Math.min(1, (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14)) ** (1 / 2.2) }
  await sharp(px, { raw: { width: w, height: h, channels: 3 } }).extract({ left, top: 40, width: 184, height: 220 }).resize(528, 632, { kernel: 'cubic' }).webp({ quality: 82 }).toFile(`${OUT}/foto-${i + 1}.webp`)
}
let sum = 0
for (const f of readdirSync(OUT)) sum += statSync(`${OUT}/${f}`).size
console.log('Total', (sum / 1e6).toFixed(2), 'MB')
