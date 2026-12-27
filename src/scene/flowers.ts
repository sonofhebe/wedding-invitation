import { BufferAttribute, BufferGeometry, Color } from 'three'

/**
 * Bunga hias dibuat dari kode. Tiap kelopak punya bentuk mekar (position) dan
 * kuncup (aBud), dicampur di shader sehingga bunga benar-benar membuka.
 */
type Vec3 = [number, number, number]
type Place = (p: Vec3) => Vec3
type Petal = {
  len: number; width: number; pitch: number; curl: number; cup: number; yaw: number; base: string; tip: string
  r0?: number; y0?: number; point?: number; twist?: number; ruffle?: number; tint?: boolean
}
export type Detail = 0 | 1 | 2

class Builder {
  pos: number[] = []
  bud: number[] = []
  col: number[] = []
  flag: number[] = []
  uv: number[] = []
  idx: number[] = []
  detail: Detail
  constructor(detail: Detail) { this.detail = detail }

  vert(p: Vec3, b: Vec3, c: Color, flag: number, u = 0, v = 0) {
    this.pos.push(...p); this.bud.push(...b); this.col.push(c.r, c.g, c.b); this.flag.push(flag); this.uv.push(u, v)
  }

  petal(o: Petal, place: Place) {
    const start = this.pos.length / 3
    const NU = [3, 5, 8][this.detail]
    const NV = [2, 2, 4][this.detail]
    const shape = (pitch: number, curl: number, k: number) => {
      const out: Vec3[] = []
      let r = o.r0 ?? 0.012
      let y = o.y0 ?? 0
      for (let i = 0; i <= NU; i++) {
        const u = i / NU
        if (i) {
          const um = u - 0.5 / NU
          const a = pitch + curl * um * um * 1.5
          r += (Math.cos(a) * o.len) / NU
          y += (Math.sin(a) * o.len) / NU
        }
        const w = k * o.width * (0.14 + 0.86 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(u, 0.85) * (o.point ?? 0.82))), 0.8))
        for (let j = 0; j <= NV; j++) {
          const v = (j / NV) * 2 - 1
          const lx = v * w
          const wave = (o.ruffle ?? 0) * u * Math.sin(v * 5 + o.yaw * 7) * w
          const ly = y + (o.cup * v * v + (o.twist ?? 0) * v) * w + wave
          const rr = r - (i === NU ? v * v * o.len * 0.13 : 0)
          out.push([Math.cos(o.yaw) * rr - Math.sin(o.yaw) * lx, ly, Math.sin(o.yaw) * rr + Math.cos(o.yaw) * lx])
        }
      }
      return out
    }
    const open = shape(o.pitch, o.curl, 1)
    const closed = shape(1.5, 0.1, 0.45)
    const [cA, cB, c] = [new Color(o.base), new Color(o.tip), new Color()]
    open.forEach((p, k) => {
      const u = Math.floor(k / (NV + 1)) / NU
      const v = ((k % (NV + 1)) / NV) * 2 - 1
      c.lerpColors(cA, cB, Math.min(1, u * 1.35))
      this.vert(place(p), place(closed[k]), c, o.tint === false ? 0 : Math.min(1, u * 2.4), u, v)
    })
    for (let i = 0; i < NU; i++)
      for (let j = 0; j < NV; j++) {
        const a = start + i * (NV + 1) + j
        this.idx.push(a, a + NV + 1, a + 1, a + 1, a + NV + 1, a + NV + 2)
      }
  }

  stem(h: number, bend: number, r = 0.011) {
    const s = this.pos.length / 3
    const [lo, hi, c] = [new Color('#2c4a22'), new Color('#5d7f36'), new Color()]
    const N = this.detail ? 5 : 3
    for (let i = 0; i <= N; i++) {
      const u = i / N
      c.lerpColors(lo, hi, u)
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2
        const p: Vec3 = [Math.cos(a) * r, u * h, Math.sin(a) * r + bend * u * u]
        this.vert(p, p, c, 0)
      }
      if (i < N) for (let k = 0; k < 4; k++) {
        const a = s + i * 4 + k
        const b = s + i * 4 + ((k + 1) % 4)
        this.idx.push(a, a + 4, b, b, a + 4, b + 4)
      }
    }
  }

  build() {
    const g = new BufferGeometry()
    const add = (n: string, a: number[], s: number) => g.setAttribute(n, new BufferAttribute(new Float32Array(a), s))
    add('position', this.pos, 3); add('aBud', this.bud, 3); add('color', this.col, 3); add('aPetal', this.flag, 1); add('aUv', this.uv, 2)
    g.setIndex(this.idx)
    g.computeVertexNormals()
    return g
  }
}

export type Species = 'mawar' | 'kamboja' | 'melati' | 'lavender'
export const speciesList: Species[] = ['mawar', 'kamboja', 'melati', 'lavender']
export const tints: Record<Species, string[]> = {
  mawar: ['#e8386f', '#f5a3b5', '#f8d9d2', '#c21f4c', '#f7b79b', '#fbeee6'],
  kamboja: ['#fffaf0', '#ffe3e6', '#f58ba6', '#ffd9b0'],
  melati: ['#ffffff'],
  lavender: ['#8f7fd6', '#a58be0', '#7d8ad8'],
}

function head(b: Builder, kind: Species, place: Place) {
  if (kind === 'mawar') {
    // Kelopak tersusun spiral sudut emas, makin luar makin rebah dan tepinya melengkung
    const n = [9, 16, 27][b.detail]
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1)
      b.petal({
        yaw: i * 2.39996, len: 0.1 + t * 0.12, width: 0.05 + t * 0.075, pitch: 1.5 - Math.pow(t, 1.25) * 1.2, curl: 0.7 - t * 1.7,
        cup: 0.75 - t * 0.35, r0: 0.004 + t * 0.022, y0: 0.05 - t * 0.055, ruffle: 0.05 + t * 0.08, point: 0.74,
        base: t < 0.4 ? '#b98a86' : '#dcb9b0', tip: t < 0.4 ? '#e2c4c0' : '#ffffff',
      }, place)
    }
    for (let i = 0; i < (b.detail ? 5 : 3); i++)
      b.petal({ yaw: i * 1.257, len: 0.12, width: 0.02, pitch: -0.1, curl: -0.6, cup: 0.3, point: 0.97, y0: -0.03, base: '#44652c', tip: '#64873c', tint: false }, place)
  } else if (kind === 'kamboja') {
    for (let i = 0; i < 5; i++)
      b.petal({ yaw: (i / 5) * Math.PI * 2, len: 0.2, width: 0.088, pitch: 0.62, curl: -0.8, cup: 0.15, twist: 0.34, base: '#f2a413', tip: '#ffffff', point: 0.8 }, place)
  } else if (kind === 'melati') {
    const spots: Vec3[] = [[0, 0, 0], [0.09, -0.03, 0.03], [-0.07, -0.04, 0.07], [0.02, -0.06, -0.08]]
    spots.slice(0, b.detail + 2).forEach((s, k) => {
      for (let i = 0; i < 7; i++)
        b.petal({ yaw: ((i + k * 0.3) / 7) * Math.PI * 2, len: 0.07, width: 0.022, pitch: 0.3, curl: -0.5, cup: 0.15, point: 0.9, base: '#dfe6b4', tip: '#ffffff' },
          (p) => place([p[0] + s[0], p[1] + s[1], p[2] + s[2]]))
    })
  } else {
    const rows = [5, 8, 11][b.detail]
    for (let t = 0; t < rows; t++)
      for (let i = 0; i < 5; i++)
        b.petal({ yaw: (i / 5) * Math.PI * 2 + t * 0.6, len: 0.034, width: 0.013, pitch: 0.75, curl: -0.4, cup: 0.4, y0: (t / rows) * 0.24 - 0.12, r0: 0.006, base: '#a79ac4', tip: '#ffffff' }, place)
  }
}

const heights: Record<Species, number> = { kamboja: 0.5, mawar: 0.62, melati: 0.36, lavender: 0.55 }

export function plantGeometry(kind: Species, detail: Detail) {
  const b = new Builder(detail)
  const h = heights[kind]
  // Beberapa tangkai per rumpun supaya tampak tumbuh alami, bukan ditancap satu-satu
  const stems = kind === 'lavender' ? 5 : 3
  for (let s = 0; s < stems; s++) {
    const a = s * 2.4 + 0.6
    const out = s ? 0.1 + s * 0.035 : 0
    const hh = h * (1 - s * 0.13)
    const [ox, oz] = [Math.cos(a) * out, Math.sin(a) * out]
    const bend = 0.05 + s * 0.03
    const move: Place = (p) => [p[0] + ox * (0.35 + (p[1] / h) * 0.9), p[1], p[2] + oz * (0.35 + (p[1] / h) * 0.9)]
    const mark = b.pos.length
    b.stem(hh, bend, kind === 'lavender' ? 0.006 : 0.01)
    for (let i = mark; i < b.pos.length; i += 3) {
      const q = move([b.pos[i], b.pos[i + 1], b.pos[i + 2]])
      for (let k = 0; k < 3; k++) b.pos[i + k] = b.bud[i + k] = q[k]
    }
    const leaves = [2, 4, 6][detail]
    for (let i = 0; i < leaves; i++) {
      const y = hh * (0.12 + (i / leaves) * 0.62)
      b.petal({ yaw: i * 2.1 + s, len: 0.2 - i * 0.014, width: kind === 'lavender' ? 0.012 : 0.045, pitch: 0.75, curl: -1.1, cup: 0.35, point: 0.95, base: '#36572a', tip: '#6a8d3e', tint: false },
        (p) => move([p[0], p[1] + y, p[2] + bend * (y / hh) ** 2]))
    }
    const tilt = kind === 'lavender' ? 0.1 : 0.55 + s * 0.12
    const [cs, sn] = [Math.cos(tilt), Math.sin(tilt)]
    head(b, kind, ([x, y, z]) => move([x, hh + y * cs - z * sn, bend + y * sn + z * cs]))
  }
  return b.build()
}

/** Kepala bunga saja, menghadap +y. Untuk gapura, vas, dan meja. */
export function headGeometry(kind: Species, detail: Detail) {
  const b = new Builder(detail)
  head(b, kind, (p) => p)
  return b.build()
}

/** Teratai di atas air. */
export function lotusGeometry(detail: Detail) {
  const b = new Builder(detail)
  for (const [n, len, pitch, y] of [[9, 0.34, 0.35, 0], [8, 0.3, 0.8, 0.02], [6, 0.24, 1.15, 0.04]])
    for (let i = 0; i < n; i++)
      b.petal({ yaw: ((i + pitch) / n) * Math.PI * 2, len, width: 0.075, pitch, curl: 0.25, cup: 0.7, point: 0.95, y0: y, base: '#f6e3c8', tip: '#ffffff' }, (p) => p)
  for (let i = 0; i < 12; i++)
    b.petal({ yaw: i * 0.52, len: 0.09, width: 0.008, pitch: 1, curl: 0, cup: 0, y0: 0.03, base: '#e09a1c', tip: '#ffd052', tint: false }, (p) => p)
  return b.build()
}
