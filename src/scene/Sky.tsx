import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import {
  BackSide, type DirectionalLight, Fog, Mesh, PMREMGenerator, type PointLight, Scene as ThreeScene, ShaderMaterial, SphereGeometry, type WebGLRenderTarget,
} from 'three'
import { journey, light, pathX, timeAt, updateLight } from './journey.ts'
import { skyGlsl, skyUniforms } from './sky.glsl.ts'
import { foliageUniforms } from './foliage.ts'

const vertex = 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'
const skyMaterial = (detail: number) =>
  new ShaderMaterial({
    side: BackSide, depthWrite: false, uniforms: skyUniforms, vertexShader: vertex,
    fragmentShader: `${skyGlsl} varying vec3 vDir; void main(){ gl_FragColor = vec4(skyColor(normalize(vDir), ${detail.toFixed(1)}), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  })

export function Sky({ shadow }: { shadow: number }) {
  const { gl, scene } = useThree()
  const sky = useRef<Mesh>(null)
  const sun = useRef<DirectionalLight>(null)
  const lamp = useRef<PointLight>(null)
  const fog = useMemo(() => new Fog('#fff', 12, 62), [])
  const res = useMemo(() => {
    const mat = skyMaterial(1)
    const envMat = skyMaterial(0)
    const geo = new SphereGeometry(90, 48, 32)
    const envScene = new ThreeScene()
    envScene.add(new Mesh(geo, envMat))
    return { mat, envMat, geo, envScene, pmrem: new PMREMGenerator(gl) }
  }, [gl])
  const env = useRef<{ t: number; rt: WebGLRenderTarget | null }>({ t: -9, rt: null })
  useEffect(() => () => {
    res.mat.dispose(); res.envMat.dispose(); res.geo.dispose(); res.pmrem.dispose()
    env.current.rt?.dispose()
    env.current = { t: -9, rt: null }
    scene.environment = null
  }, [res, scene])

  const frame = useRef(0)
  useFrame(({ camera, clock, size }) => {
    updateLight(timeAt(journey.p))
    const u = skyUniforms
    u.uTop.value.copy(light.top)
    u.uHorizon.value.copy(light.horizon)
    u.uSun.value.copy(light.sun)
    u.uCloud.value.copy(light.cloud)
    u.uNight.value = light.night
    u.uTime.value = clock.elapsedTime
    // Bulan menjauh dari tulisan; di layar tegak matahari digeser ke tengah
    const moon = light.t > 2.34
    u.uSunDir.value.set(moon ? 0.62 : size.width < size.height ? 0.2 : 0.4, light.sunY, -1).normalize()
    fog.color.copy(light.horizon)
    sky.current!.position.copy(camera.position)

    // Cahaya datang dari matahari yang terlihat, jadi kelopak menyala dari belakang
    const s = sun.current!
    s.color.copy(light.sun)
    s.intensity = light.sunI * (light.sunY < 0.05 ? Math.max(0, light.sunY + 0.12) * 5.5 : 1)
    const cx = pathX(camera.position.z - 8)
    const cz = Math.round((camera.position.z - 8) * 4) / 4
    s.target.position.set(cx, 0, cz)
    s.position.set(cx + u.uSunDir.value.x * 26, Math.max(0.42, u.uSunDir.value.y) * 26, cz + u.uSunDir.value.z * 22)
    s.target.updateMatrixWorld()
    // Bayangan cukup diperbarui berselang supaya ringan
    if (shadow) { s.shadow.autoUpdate = false; if (frame.current++ % (shadow > 1024 ? 2 : 4) === 0) s.shadow.needsUpdate = true }

    foliageUniforms.uEye.value.copy(camera.position)
    foliageUniforms.uSunV.value.copy(u.uSunDir.value).transformDirection(camera.matrixWorldInverse)
    foliageUniforms.uSunC.value.copy(light.sun).multiplyScalar(s.intensity * 0.36)

    const l = lamp.current!
    const lz = camera.position.z - 5.5
    l.position.set(pathX(lz), 1.5, lz)
    l.intensity = light.night * 11

    if (Math.abs(light.t - env.current.t) > 0.09) {
      const old = env.current.rt
      env.current = { t: light.t, rt: res.pmrem.fromScene(res.envScene, 0, 0.1, 200) }
      scene.environment = env.current.rt!.texture
      old?.dispose()
    }
    scene.environmentIntensity = light.env
  }, -1)

  return (
    <>
      <primitive object={fog} attach="fog" />
      <mesh ref={sky} geometry={res.geo} material={res.mat} frustumCulled={false} renderOrder={-10} />
      <directionalLight ref={sun} castShadow={shadow > 0} shadow-mapSize={[shadow || 1, shadow || 1]} shadow-normalBias={0.05} shadow-bias={-0.0006} shadow-radius={3}>
        <orthographicCamera attach="shadow-camera" args={[-12, 12, 12, -10, 1, 60]} />
      </directionalLight>
      <pointLight ref={lamp} color="#ffb066" distance={13} decay={1.6} />
    </>
  )
}
