import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, CanvasTexture, DoubleSide, type Group, LatheGeometry, type PerspectiveCamera, Shape, ShapeGeometry, SRGBColorSpace, Vector2 } from 'three'
import { wedding } from '../wedding.ts'
import { journey } from './journey.ts'

const W = 3
const H = 2.1

function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  draw(el.getContext('2d', { willReadFrequently: true })!)
  const t = new CanvasTexture(el)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

type P = [number, number]
/** Bidang kertas; uv mengikuti kotak amplop supaya bayangan lipatan bisa dilukis di tekstur. */
function sheet(pts: P[], y0: number, h: number) {
  const g = new ShapeGeometry(new Shape(pts.map(([x, y]) => new Vector2(x, y))))
  const p = g.attributes.position
  const uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / W + 0.5; uv[i * 2 + 1] = (p.getY(i) - y0) / h }
  g.setAttribute('uv', new BufferAttribute(uv, 2))
  return g
}

/** Serat kertas halus. */
function grain(c: CanvasRenderingContext2D, w: number, h: number) {
  const d = c.getImageData(0, 0, w, h)
  let s = 7
  const column = Float32Array.from({ length: w }, (_, x) => Math.sin(x * 0.7) * 1.2)
  for (let y = 0; y < h; y++) {
    const line = Math.sin(y * 0.9) * 1.6
    for (let x = 0; x < w; x++) {
      s = (s * 16807) % 2147483647
      const n = ((s / 2147483647) - 0.5) * 13 + line + column[x]
      const i = (y * w + x) * 4
      d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n
    }
  }
  c.putImageData(d, 0, 0)
}
const poly = (c: CanvasRenderingContext2D, pts: P[]) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath() }

export function Envelope({ guest }: { guest: string }) {
  const root = useRef<Group>(null)
  const flap = useRef<Group>(null)
  const seal = useRef<Group>(null)
  const letter = useRef<Group>(null)
  const shade = useRef<Group>(null)

  const tex = useMemo(() => {
    const name = canvas(1200, 360, (c) => {
      c.fillStyle = '#ffe9d6'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = '500 46px "Albert Sans Variable", sans-serif'
      c.fillText('Kepada', 600, 52)
      // Nama panjang dibagi dua baris lalu dikecilkan sampai muat
      const words = guest.split(' ')
      let lines = [guest]
      if (guest.length > 20 && words.length > 1) {
        const mid = guest.length / 2
        let cut = 1
        for (let i = 1; i < words.length; i++)
          if (Math.abs(words.slice(0, i).join(' ').length - mid) < Math.abs(words.slice(0, cut).join(' ').length - mid)) cut = i
        lines = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')]
      }
      let size = lines.length > 1 ? 104 : 132
      do c.font = `400 ${(size -= 4)}px Elsie, serif`
      while (size > 28 && lines.some((l) => c.measureText(l).width > 1120))
      lines.forEach((l, i) => c.fillText(l, 600, (lines.length > 1 ? 150 : 200) + i * size * 1.12))
    })
    const front = canvas(1200, 840, (c) => {
      const [w, h] = [1200, 840]
      const fill = (pts: P[], a: string, b: string, y1: number, y2: number, blur: number) => {
        c.save()
        c.shadowColor = 'rgba(50,0,22,.6)'
        c.shadowBlur = blur
        const g = c.createLinearGradient(0, y1, 0, y2)
        g.addColorStop(0, a); g.addColorStop(1, b)
        c.fillStyle = g
        poly(c, pts); c.fill()
        c.restore()
      }
      c.fillStyle = '#a02157'
      c.fillRect(0, 0, w, h)
      fill([[0, 0], [648, 428], [0, h]], '#b52a63', '#a32058', 0, h, 0)
      fill([[w, 0], [552, 428], [w, h]], '#b52a63', '#a32058', 0, h, 0)
      fill([[-20, h + 20], [540, 372], [570, 356], [630, 356], [660, 372], [w + 20, h + 20]], '#c93a74', '#b02a61', 356, h, 34)
      grain(c, w, h)
    })
    const lid = canvas(1200, 480, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 480)
      g.addColorStop(0, '#9c1c51'); g.addColorStop(0.08, '#b32b64'); g.addColorStop(1, '#c23a72')
      c.fillStyle = g
      c.fillRect(0, 0, 1200, 480)
      grain(c, 1200, 480)
    })
    const wax = canvas(256, 256, (c) => {
      c.fillStyle = '#777'
      c.fillRect(0, 0, 256, 256)
      c.filter = 'blur(1.5px)'
      c.strokeStyle = '#eee'
      c.lineWidth = 7
      c.beginPath(); c.arc(128, 128, 88, 0, 7); c.stroke()
      c.fillStyle = '#fff'
      c.font = '700 74px Elsie, serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(wedding.couple.initials, 128, 134)
    })
    const page = canvas(1024, 720, (c) => {
      c.fillStyle = '#fff3f1'
      c.fillRect(0, 0, 1024, 720)
      c.strokeStyle = '#e8528a'
      c.lineWidth = 5
      c.strokeRect(34, 34, 956, 652)
      c.fillStyle = '#b3205c'
      c.textAlign = 'center'
      c.font = '400 128px "Elsie Swash Caps", serif'
      c.fillText(wedding.couple.short.join(' & '), 512, 250, 900)
      c.font = '500 44px "Albert Sans Variable", sans-serif'
      c.fillText(wedding.dateLabel, 512, 350)
      grain(c, 1024, 720)
    })
    return { name, wax, page, front, lid }
  }, [guest])
  useEffect(() => () => Object.values(tex).forEach((t) => t.dispose()), [tex])

  const geo = useMemo(() => {
    const seal = new LatheGeometry([[0, 0.05], [0.17, 0.05], [0.195, 0.066], [0.225, 0.07], [0.258, 0.05], [0.268, 0.02], [0.262, 0]].reverse().map(([x, y]) => new Vector2(x, y)), 64)
    seal.rotateX(Math.PI / 2)
    const p = seal.attributes.position
    const uv = seal.attributes.uv
    for (let i = 0; i < p.count; i++) {
      // Tepi lilin meleber tidak rata
      const [x, y] = [p.getX(i), p.getY(i)]
      const a = Math.atan2(y, x)
      const r = Math.hypot(x, y)
      const k = 1 + Math.max(0, r - 0.17) * (0.55 * Math.sin(a * 3 + 1) + 0.4 * Math.sin(a * 7) + 0.25 * Math.sin(a * 13))
      p.setXY(i, x * k, y * k)
      uv.setXY(i, x / 0.48 + 0.5, y / 0.48 + 0.5)
    }
    seal.computeVertexNormals()
    return {
      seal,
      pocket: sheet([[-W / 2, H / 2], [-W / 2, -H / 2], [W / 2, -H / 2], [W / 2, H / 2], [0.12, 0.02], [0.06, 0.16], [-0.06, 0.16], [-0.12, 0.02]], -H / 2, H),
      flap: sheet([[-W / 2, 0], [-0.16, -H * 0.55], [0, -H * 0.575], [0.16, -H * 0.55], [W / 2, 0]], -H * 0.575, H * 0.575),
    }
  }, [])
  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo])

  useFrame(({ camera, clock, pointer }) => {
    const g = root.current!
    g.visible = journey.away < 0.999
    if (!g.visible) return
    const cam = camera as PerspectiveCamera
    const dist = 5
    const visH = 2 * Math.tan((cam.fov * Math.PI) / 360) * dist
    const scale = Math.min((visH * cam.aspect * 0.86) / W, (visH * 0.44) / H)
    g.position.copy(cam.position)
    g.quaternion.copy(cam.quaternion)
    g.translateZ(-dist)
    g.translateY(Math.sin(clock.elapsedTime * 0.9) * 0.05 - journey.letter * 0.25 - journey.away * visH * 1.1)
    g.rotateX(-pointer.y * 0.07 + journey.away * 0.6)
    g.rotateY(pointer.x * 0.12)
    g.scale.setScalar(scale)
    // Lipatan berputar ke arah pengunjung, lalu berada di belakang surat
    flap.current!.rotation.x = -journey.flap * Math.PI * 1.02
    flap.current!.position.z = journey.flap > 0.5 ? -0.03 : 0.05
    shade.current!.visible = journey.flap < 0.35
    seal.current!.scale.setScalar(Math.max(0.0001, 1 - journey.seal))
    seal.current!.rotation.z = journey.seal * 1.2 - 0.12
    letter.current!.position.y = -0.04 + journey.letter * 1.15
  })

  const paper = (color: string) => <meshBasicMaterial color={color} side={DoubleSide} fog={false} toneMapped={false} />
  return (
    <group ref={root}>
      <mesh position={[0, 0, -0.02]}><planeGeometry args={[W, H]} />{paper('#5f0e33')}</mesh>
      <group ref={letter}>
        <mesh><planeGeometry args={[W * 0.93, H * 0.9]} /><meshBasicMaterial map={tex.page} fog={false} toneMapped={false} /></mesh>
      </group>
      <mesh geometry={geo.pocket} position={[0, 0, 0.02]}><meshBasicMaterial map={tex.front} fog={false} toneMapped={false} /></mesh>
      <mesh position={[0, -0.64, 0.03]}>
        <planeGeometry args={[2.3, 0.69]} />
        <meshBasicMaterial map={tex.name} transparent fog={false} toneMapped={false} />
      </mesh>
      <group ref={flap} position={[0, H / 2, 0.05]}>
        {/* Bayangan lembut lipatan di atas kantong */}
        <group ref={shade}>{[0.012, 0.026, 0.042].map((d) => (
          <mesh key={d} geometry={geo.flap} position={[0, -d, -0.012]} scale={[1 + d * 0.4, 1 + d * 0.4, 1]}><meshBasicMaterial color="#3a0519" transparent opacity={0.16} depthWrite={false} fog={false} side={DoubleSide} /></mesh>
        ))}</group>
        <mesh geometry={geo.flap}><meshBasicMaterial map={tex.lid} side={DoubleSide} fog={false} toneMapped={false} /></mesh>
        <group ref={seal} position={[0, -H * 0.5, 0.004]}>
          <mesh geometry={geo.seal}>
            <meshPhysicalMaterial color="#c98518" metalness={0.45} roughness={0.34} bumpMap={tex.wax} bumpScale={3.5} clearcoat={0.5} clearcoatRoughness={0.25} emissive="#a35c08" emissiveIntensity={0.35} fog={false} />
          </mesh>
        </group>
      </group>
    </group>
  )
}
