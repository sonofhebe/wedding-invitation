import { Color, DoubleSide, type Material, MeshDepthMaterial, MeshStandardMaterial, type MeshStandardMaterialParameters, RGBADepthPacking, type Texture, Vector3 } from 'three'

export const foliageUniforms = {
  uWind: { value: 0 }, uBloom: { value: 0 }, uEye: { value: new Vector3() },
  uSunV: { value: new Vector3(0, 0, -1) }, uSunC: { value: new Color() },
}

export type FoliageOptions = {
  sway: number // seberapa lentur
  height: number // tinggi (satuan lokal) tempat bayangan pangkal berakhir
  petals?: boolean // geometri punya aBud/aPetal/aUv dan bisa mekar
  shrink?: [number, number] // mengecil bila terlalu dekat kamera
  glow?: number // daun tipis yang ditembus cahaya
}

const vertexHead = (o: FoliageOptions) => `#include <common>
  attribute vec3 iTint; attribute float iSeed;
  ${o.petals ? 'attribute vec3 aBud; attribute float aPetal; attribute vec2 aUv; varying vec2 vPetalUv; varying float vPetal;' : ''}
  varying vec3 vTint; varying float vAo;
  uniform float uWind, uBloom; uniform vec3 uEye;`

const vertexBody = (o: FoliageOptions) => `
  vec3 iPos = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float away = distance(iPos.xz, uEye.xz);
  ${o.petals ? `
  float open = smoothstep(26.0 + iSeed * 8.0, 10.0 + iSeed * 6.0, away) * smoothstep(iSeed * 0.55, iSeed * 0.55 + 0.45, uBloom);
  vec3 transformed = mix(aBud, position, open); vPetalUv = aUv; vPetal = aPetal;` : 'vec3 transformed = position;'}
  vAo = smoothstep(-0.02, ${o.height.toFixed(3)}, transformed.y);
  ${o.shrink ? `transformed *= smoothstep(${o.shrink[0].toFixed(2)}, ${o.shrink[1].toFixed(2)}, away);` : ''}
  float bend = transformed.y / ${Math.max(o.height, 0.05).toFixed(3)};
  float gust = sin(uWind * 0.9 + iPos.x * 0.35 + iPos.z * 0.25) * 0.6 + sin(uWind * 2.3 + iPos.x * 1.3 + iSeed * 6.0) * 0.4;
  transformed.x += gust * bend * bend * ${o.sway.toFixed(4)};
  transformed.z += gust * bend * bend * ${(o.sway * 0.4).toFixed(4)};
  vTint = iTint;`

/** Menambahkan angin, mekar, warna per tanaman, dan cahaya tembus ke material bawaan three. */
export function patchFoliage<T extends Material>(m: T, o: FoliageOptions, depth = false): T {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, foliageUniforms)
    s.vertexShader = s.vertexShader.replace('#include <common>', vertexHead(o)).replace('#include <begin_vertex>', vertexBody(o))
    if (depth) return
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vTint; varying float vAo; uniform vec3 uSunV, uSunC;
        ${o.petals ? 'varying vec2 vPetalUv; varying float vPetal;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${o.petals ? `
        // urat halus dan tepi kelopak yang sedikit lebih gelap
        float vein = sin(vPetalUv.y * 26.0 + sin(vPetalUv.x * 9.0) * 1.2) * 0.5 + 0.5;
        diffuseColor.rgb *= mix(vec3(1.0), vTint * (0.9 + 0.1 * vein) * (1.0 - 0.14 * smoothstep(0.6, 1.0, abs(vPetalUv.y))), vPetal);` : 'diffuseColor.rgb *= vTint;'}
        diffuseColor.rgb *= mix(0.32, 1.0, vAo);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float back = max(0.0, -dot(normal, uSunV)) * 0.62 + pow(max(0.0, dot(-normalize(vViewPosition), uSunV)), 5.0) * 0.35;
        totalEmissiveRadiance += diffuseColor.rgb * uSunC * back * ${(o.glow ?? 1).toFixed(2)} * mix(0.25, 1.0, vAo);`)
  }
  m.customProgramCacheKey = () => JSON.stringify([o, depth])
  return m
}

export function foliageMaterial(o: FoliageOptions, p: MeshStandardMaterialParameters, msaa: boolean) {
  const cut = p.map ? { alphaTest: msaa ? 0.3 : 0.45, alphaToCoverage: msaa } : {}
  return patchFoliage(new MeshStandardMaterial({ side: DoubleSide, roughness: 0.62, metalness: 0, ...cut, ...p }), o)
}

/** Material bayangan yang ikut bergoyang dan mekar. */
export function foliageDepth(o: FoliageOptions, map?: Texture | null) {
  return patchFoliage(new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide, map: map ?? null, alphaTest: map ? 0.4 : 0 }), o, true)
}
