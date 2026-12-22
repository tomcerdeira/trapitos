import { BETA_M, BETA_O, BETA_R, MIE_EXT } from './sun'

const v3 = (v: readonly number[]) => `vec3(${v.map((n) => n.toExponential(5)).join(',')})`

/** Mismo modelo que sun.ts. Distancias en km. */
export const ATMOSPHERE = /* glsl */ `
#define PI 3.14159265
const float RE = 6360.0;
const vec3 BR = ${v3(BETA_R)};
const vec3 BO = ${v3(BETA_O)};
const float BM = ${BETA_M.toExponential(5)};
float chapman(float x, float h, float c) {
  float k = sqrt(x + h);
  if (c >= 0.0) return k / (k * c + 1.0) * exp(-h);
  float x0 = sqrt(max(1.0 - c * c, 0.0)) * (x + h);
  return 2.0 * sqrt(x0) * exp(min(60.0, x - x0)) - k / (1.0 - k * c) * exp(-h);
}
vec3 transmittance(float h, float c, float turb) {
  float r = 8.0 * max(0.0, chapman(RE / 8.0, h / 8.0, c));
  float m = 1.2 * max(0.0, chapman(RE / 1.2, h / 1.2, c)) * BM * ${MIE_EXT} * turb;
  float q = (RE + h) / (RE + 25.0);
  float o = 15.0 / max(0.09, sqrt(max(0.0, 1.0 - q * q * (1.0 - c * c))));
  return exp(-(BR * min(r, 1e5) + min(m, 80.0) + BO * o));
}
vec3 skyRadiance(vec3 dir, vec3 sun, float turb) {
  float c = dot(dir, sun);
  float pr = 3.0 / (16.0 * PI) * (1.0 + c * c);
  float g = 0.78;
  float pm = (1.0 - g * g) / (4.0 * PI * pow(1.0 + g * g - 2.0 * g * c, 1.5));
  float y = max(dir.y, 0.01);
  float len = -RE * y + sqrt(RE * RE * y * y + 2.0 * RE * 90.0 + 8100.0);
  vec3 sum = vec3(0.0), depth = vec3(0.0);
  float last = 0.0;
  for (int i = 0; i < 24; i++) {
    float k = float(i + 1) / 24.0;
    float t1 = len * k * k, t = (last + t1) * 0.5, dt = t1 - last;
    last = t1;
    float h = (t * t + 2.0 * RE * t * y) / (sqrt(RE * RE + t * t + 2.0 * RE * t * y) + RE);
    float mu = (sun.y * (RE + t * y) + t * (c - sun.y * y)) / (RE + h);
    vec3 sr = BR * exp(-h / 8.0);
    float sm = BM * turb * exp(-h / 1.2);
    depth += (sr + sm * ${MIE_EXT} + BO * max(0.0, 1.0 - abs(h - 25.0) / 15.0)) * dt;
    vec3 lit = transmittance(h, mu, turb) * (sr * pr + sm * pm) + transmittance(h, min(1.0, mu * 0.8 + 0.12), turb) * (sr + sm) * 0.045;
    sum += exp(-depth) * lit * dt;
  }
  return sum;
}`

/** Mapas del cielo: u = azimut, v = raíz de la elevación. */
export const SKY_MAP = /* glsl */ `
vec2 skyUv(vec3 d) { return vec2(atan(d.z, d.x) / 6.2831853 + 0.5, sqrt(clamp(asin(clamp(d.y, 0.0, 1.0)) / 1.5707963, 0.0, 1.0))); }
vec3 skyDir(vec2 uv) { float a = (uv.x - 0.5) * 6.2831853, e = uv.y * uv.y * 1.5707963; return vec3(cos(a) * cos(e), sin(e), sin(a) * cos(e)); }`
