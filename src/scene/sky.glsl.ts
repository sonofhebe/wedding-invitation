import { Color, Vector3 } from 'three'

/** Dipakai bersama oleh langit, pantulan air, dan peta lingkungan. */
export const skyUniforms = {
  uTop: { value: new Color() }, uHorizon: { value: new Color() }, uSun: { value: new Color() }, uCloud: { value: new Color() },
  uNight: { value: 0 }, uTime: { value: 0 }, uSunDir: { value: new Vector3(0, 1, 0) },
}

export const skyGlsl = /* glsl */ `
uniform vec3 uTop, uHorizon, uSun, uCloud, uSunDir; uniform float uNight, uTime;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return s; }
float ridge(float az, float f, float seed){ return noise(vec2(az * f, seed)) * 0.6 + noise(vec2(az * f * 2.7, seed + 4.0)) * 0.27 + noise(vec2(az * f * 9.0, seed + 9.0)) * 0.1; }

vec3 skyColor(vec3 d, float detail){
  float y = max(d.y, 0.0);
  float s = max(dot(d, uSunDir), 0.0);
  vec3 col = mix(uHorizon, uTop, 1.0 - exp(-y * 3.6));
  float glow = 1.0 - uNight * 0.75;
  col += uSun * (pow(s, 6.0) * 0.16 + pow(s, 40.0) * 0.3 + pow(s, 350.0) * 0.8) * glow;
  // awan tipis yang diterangi matahari dari belakang
  vec2 q = d.xz / (d.y + 0.16) * 0.9 + vec2(uTime * 0.004, 0.0);
  float n = fbm(q * vec2(1.0, 1.7));
  float n2 = fbm(q * 2.3 + 7.0);
  float cl = smoothstep(0.46, 0.78, n * 0.75 + n2 * 0.3) * smoothstep(0.03, 0.22, d.y);
  vec3 lit = uCloud * (0.82 + 0.3 * n2) + uSun * pow(s, 8.0) * 0.45 * glow;
  col = mix(col, lit, cl * (0.78 - uNight * 0.35));
  // matahari atau bulan
  float disc = mix(0.99935, 0.99945, uNight);
  float body = smoothstep(disc, disc + 0.00012, s) * step(0.0, d.y);
  vec3 moon = vec3(1.0, 0.96, 0.86) * (0.8 + 0.35 * noise(d.xy * 90.0));
  col = mix(col, mix(uSun * 6.0 + 2.0, moon * 1.7, uNight), body * (1.0 - cl * 0.5));
  if (detail > 0.5 && uNight > 0.02) {
    vec2 g = vec2(atan(d.x, -d.z), asin(clamp(d.y, -1.0, 1.0))) * 70.0;
    vec2 id = floor(g);
    float h = hash(id);
    vec2 c = fract(g) - 0.5 - (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * 0.7;
    float mag = pow(hash(id + 11.0), 6.0);
    col += step(0.8, h) * smoothstep(0.05 + mag * 0.07, 0.0, length(c)) * (0.35 + mag * 2.2) * (0.75 + 0.25 * sin(uTime * 2.0 + h * 90.0))
      * uNight * smoothstep(0.06, 0.35, d.y) * (1.0 - cl);
  }
  // gunung dan bukit, makin jauh makin menyatu dengan udara
  float az = atan(d.x, -d.z);
  vec3 shade = mix(uTop * 0.55, vec3(0.05, 0.1, 0.09), 0.35) * (1.0 - uNight * 0.55);
  float cone = 0.205 - abs(az + 0.3) * 0.36 - 0.035 * exp(-pow((az + 0.3) * 22.0, 2.0));
  float m0 = max(cone, 0.15 - abs(az - 0.42) * 0.3) + (ridge(az, 14.0, 1.0) - 0.45) * 0.03;
  float m1 = 0.02 + ridge(az, 3.4, 2.0) * 0.095;
  float m2 = -0.012 + ridge(az, 5.0, 8.0) * 0.07 + noise(vec2(az * 90.0, 3.0)) * 0.006;
  float haze = pow(s, 5.0) * 0.35 * glow;
  col = mix(col, mix(mix(uHorizon, shade, 0.34), uSun, haze), smoothstep(m0 + 0.0015, m0 - 0.0015, d.y));
  col = mix(col, mix(mix(uHorizon, shade, 0.5), uSun, haze * 0.8), smoothstep(m1 + 0.0015, m1 - 0.0015, d.y));
  col = mix(col, mix(mix(uHorizon, shade * vec3(0.8, 1.1, 0.8), 0.68), uSun, haze * 0.6), smoothstep(m2 + 0.0015, m2 - 0.0015, d.y));
  return mix(col, uHorizon, smoothstep(0.02, -0.03, d.y));
}`
