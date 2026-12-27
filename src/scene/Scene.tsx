import { type ReactNode, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ACESFilmicToneMapping, DefaultLoadingManager, type Mesh, Texture, MathUtils, type Object3D, type PerspectiveCamera, Vector3 } from 'three'
import { type Quality, journey, pathX, pickQuality, type StopKind, stops, stopZ, storySide } from './journey.ts'
import { foliageUniforms } from './foliage.ts'
import { Arch, Garden } from './Garden.tsx'
import { Trees } from './Trees.tsx'
import { Ponds } from './Water.tsx'
import { Props } from './Props.tsx'
import { Birds, Butterflies, Fireflies, Fireworks, Glows } from './Life.tsx'
import { Sky } from './Sky.tsx'
import { FallingPetals, Lanterns, Rings, StoryFrames } from './Details.tsx'
import { Envelope } from './Envelope.tsx'
import type { Species } from './flowers.ts'
import { preloadAssets, useAllAssets } from './assets.ts'
import { storyPhoto, wedding } from '../wedding.ts'

const photos = wedding.story.map((_, i) => storyPhoto(i))
preloadAssets(photos)

// half: setengah lebar objek yang harus muat di layar, look: tinggi titik pandang
const views: Record<StopKind, { half: number; y: number; look: number; lookPortrait: number; dist: number }> = {
  hero: { half: 2, y: 1.5, look: 2.5, lookPortrait: 2.7, dist: 7 },
  couple: { half: 2, y: 1.7, look: 2.2, lookPortrait: 2.1, dist: 7.5 },
  story: { half: 1.55, y: 1.75, look: 1.9, lookPortrait: 0.95, dist: 6 },
  event: { half: 2.5, y: 1.9, look: 2.3, lookPortrait: 0.5, dist: 7.2 },
  wishes: { half: 2, y: 1.6, look: 2.9, lookPortrait: 2.9, dist: 7 },
  gifts: { half: 2, y: 1.6, look: 2.9, lookPortrait: 2.9, dist: 7 },
  closing: { half: 1.5, y: 1.7, look: 3.3, lookPortrait: 3.3, dist: 7 },
}

/** Halus, dengan batas kecepatan supaya loncatan jauh tidak membuat pusing. */
const glide = (p: number, to: number, dt: number) => p + MathUtils.clamp(MathUtils.damp(p, to, 4.5, dt) - p, -2.4 * dt, 2.4 * dt)

function CameraRig({ still }: { still: boolean }) {
  const { camera, size } = useThree()
  const aspect = size.width / size.height
  const portrait = aspect < 1
  const look = useRef(new Vector3())
  const cruise = useRef({ mix: 0, width: 0, pos: new Vector3(), look: new Vector3() })

  const shots = useMemo(() => {
    const fov = portrait ? 58 : 46
    const tan = Math.tan((fov * Math.PI) / 360)
    // HP tegak memakai lookPortrait, tablet berada di antaranya
    const lookY = (k: StopKind) => !portrait ? views[k].look : MathUtils.lerp(views[k].lookPortrait, views[k].look, MathUtils.clamp((aspect - 0.5) / 0.32, 0, k === 'story' ? 0 : 1))
    return {
      fov,
      list: stops.map((k, i) => {
        const v = views[k]
        const z = stopZ(i)
        // Foto cerita berada di tepi jalan; di layar tegak kamera menghadap ke sana
        const side = k === 'story' && portrait ? storySide(i - stops.indexOf('story')) : 0
        const d = Math.max(v.dist, v.half / (tan * aspect))
        return { pos: new Vector3(pathX(z + d) * 0.5 + pathX(z) * 0.5 + side * 0.95, v.y, z + d), look: new Vector3(pathX(z) + side * 1.95, lookY(k), z) }
      }),
    }
  }, [aspect, portrait])

  useEffect(() => {
    const cam = camera as PerspectiveCamera
    cam.fov = shots.fov
    cam.updateProjectionMatrix()
  }, [camera, shots])

  useFrame(({ clock, pointer }, dt) => {
    // Dengan "kurangi gerakan", kamera berpindah langsung antarperhentian
    const go = journey.travel
    journey.p = still ? Math.round(journey.target) : go ? journey.target : glide(journey.p, journey.target, Math.min(dt, 0.1))
    foliageUniforms.uWind.value = still ? 0 : clock.elapsedTime
    const i = Math.min(Math.floor(journey.p), stops.length - 2)
    const f = MathUtils.smootherstep(journey.p - i, 0, 1)
    const [a, b] = [shots.list[i], shots.list[i + 1]]
    camera.position.lerpVectors(a.pos, b.pos, f)
    look.current.lerpVectors(a.look, b.look, f)
    // Perjalanan otomatis: lintasan dirata-rata dengan titik di depan dan belakang, jadi melaju mulus
    const c = cruise.current
    if (go) {
      const [d0, d1] = [Math.abs(journey.p - go.from), Math.abs(go.to - journey.p)]
      c.width = Math.min(0.75, d0, d1)
      c.mix = Math.max(c.mix, Math.min(1, d0 / 0.35))
    } else c.mix = c.mix < 0.002 ? 0 : MathUtils.damp(c.mix, 0, 5, dt)
    if (c.mix > 0) {
      c.pos.set(0, 0, 0)
      c.look.set(0, 0, 0)
      for (let k = -3; k <= 3; k++) {
        const q = MathUtils.clamp(journey.p + (k / 3) * c.width, 0, stops.length - 1)
        const n = Math.min(Math.floor(q), stops.length - 2)
        const [s0, s1] = [shots.list[n], shots.list[n + 1]]
        const w = (q - n) / 7
        c.pos.addScaledVector(s0.pos, 1 / 7 - w).addScaledVector(s1.pos, w)
        c.look.addScaledVector(s0.look, 1 / 7 - w).addScaledVector(s1.look, w)
      }
      camera.position.lerp(c.pos, c.mix)
      look.current.lerp(c.look, c.mix)
    }
    camera.position.z += (1 - journey.enter) * 6
    if (!still && !portrait) {
      camera.position.x += pointer.x * 0.22
      camera.position.y += pointer.y * 0.1
    }
    camera.lookAt(look.current)
  }, -2)
  return null
}

/** Turunkan resolusi bila perangkat tidak kuat, tanpa mengubah isi taman. */
function AdaptiveResolution({ max }: { max: number }) {
  const setDpr = useThree((s) => s.setDpr)
  const top = Math.min(max, window.devicePixelRatio)
  const s = useRef({ t: 0, n: 0, dpr: top, good: 0, raises: 3 })
  useFrame((_, dt) => {
    const c = s.current
    if (dt > 0.25) return // tab baru kembali aktif
    c.t += dt
    c.n++
    if (c.t < 2) return
    const fps = c.n / c.t
    c.t = c.n = 0
    if (fps < 38) {
      c.good = 0
      if (c.dpr > 0.8) setDpr((c.dpr = Math.max(0.8, c.dpr * 0.82)))
    } else if (fps > 55 && c.dpr < top && c.raises > 0 && ++c.good >= 3) {
      // Tadi hanya tersendat sesaat, kembalikan ketajamannya
      c.good = 0
      c.raises--
      setDpr((c.dpr = Math.min(top, c.dpr / 0.82)))
    }
  })
  return null
}

const gateKinds: Species[] = ['mawar', 'kamboja', 'mawar', 'melati']

function WhenLoaded({ children }: { children: ReactNode }) {
  useAllAssets(photos)
  return children
}

/** Selama terpasang, animasi berjalan tapi layar tidak digambar: menggambar sebelum shader siap membekukan peramban. */
function HoldRender() {
  useFrame(() => {}, 1)
  return null
}

type Load = { onReady: () => void; onProgress: (v: number) => void }

function World({ guest, quality, still, onReady, onProgress }: { guest: string; quality: Quality; still: boolean } & Load) {
  const portrait = useThree((s) => s.size.width < s.size.height)
  const { gl, scene, camera } = useThree()
  const ze = stopZ(stops.indexOf('event'))

  // Siapkan semua shader dan tekstur di balik pemuat, supaya animasi buka tidak tersendat
  const [hold, setHold] = useState(true)
  useEffect(() => {
    let live = true
    const frame = () => new Promise((r) => requestAnimationFrame(r))
    void (async () => {
      // Beberapa frame dulu, karena cahaya langit ikut menentukan bentuk shader
      await frame()
      await frame()
      if (!live) return
      const hidden: Object3D[] = []
      scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true } })
      const compiled = gl.compileAsync(scene, camera).catch(() => {})
      hidden.forEach((o) => (o.visible = false))
      onProgress(0.88)
      const textures = new Set<Texture>()
      scene.traverse((o) => {
        for (const m of [(o as Mesh).material ?? []].flat()) for (const v of Object.values(m)) if (v instanceof Texture && v.image) textures.add(v)
      })
      let n = 0
      for (const tx of textures) {
        if (!live) return
        gl.initTexture(tx)
        if (++n % 6 === 0) {
          onProgress(0.88 + (0.1 * n) / textures.size)
          await new Promise((r) => setTimeout(r))
        }
      }
      await compiled
      if (!live) return
      // Gambar semuanya sekali di balik pemuat, supaya bagian yang jauh tidak tersendat saat pertama terlihat
      const restore: [Object3D, boolean, boolean][] = []
      scene.traverse((o) => { restore.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false })
      gl.render(scene, camera)
      restore.forEach(([o, visible, culled]) => { o.visible = visible; o.frustumCulled = culled })
      setHold(false)
      await frame()
      await frame()
      if (live) onReady()
    })()
    return () => { live = false }
  }, [gl, scene, camera, onReady, onProgress])

  return (
    <>
      {hold && <HoldRender />}
      <Garden quality={quality} />
      <Trees quality={quality} />
      <Ponds quality={quality} />
      <Props quality={quality} portrait={portrait} />
      <Arch position={[pathX(ze), 0, ze]} half={2.15} height={4.5} count={[150, 240, 360][quality.detail]} seed={77} kinds={gateKinds} quality={quality} />
      <StoryFrames quality={quality} />
      <Lanterns count={quality.lanterns} still={still} portrait={portrait} />
      <Glows />
      <Rings />
      {!still && (
        <>
          <FallingPetals count={quality.petals} />
          <Butterflies count={[8, 14, 22][quality.detail]} />
          <Birds />
          <Fireflies count={[40, 80, 140][quality.detail]} />
          <Fireworks quality={quality} />
        </>
      )}
      <Envelope guest={guest} />
    </>
  )
}

export default function Scene({ guest, still, onReady, onProgress }: { guest: string; still: boolean } & Load) {
  useEffect(() => {
    onProgress(0.15)
    // Jumlah berkas baru diketahui bertahap, jadi hitung terhadap perkiraan minimal
    DefaultLoadingManager.onProgress = (_, loaded, total) => onProgress(0.15 + (0.7 * loaded) / Math.max(total, 12))
    return () => { DefaultLoadingManager.onProgress = () => {} }
  }, [onProgress])
  const quality = useMemo(pickQuality, [])
  return (
    <Canvas
      shadows={quality.shadow ? 'percentage' : false}
      dpr={Math.min(quality.dpr, window.devicePixelRatio)}
      gl={{ antialias: quality.antialias, powerPreference: 'high-performance', toneMapping: ACESFilmicToneMapping, toneMappingExposure: 0.92 }}
      camera={{ fov: 50, near: 0.12, far: 140, position: [0, 1.5, 13] }}
      eventSource={document.documentElement}
      eventPrefix="client"
    >
      <CameraRig still={still} />
      <Sky shadow={quality.shadow} />
      <Suspense fallback={null}>
        <WhenLoaded><World guest={guest} quality={quality} still={still} onReady={onReady} onProgress={onProgress} /></WhenLoaded>
      </Suspense>
      <AdaptiveResolution max={quality.dpr} />
    </Canvas>
  )
}
