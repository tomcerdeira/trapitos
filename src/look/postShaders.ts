export const DEPTH = /* glsl */ `
varying vec2 vUv; uniform sampler2D uDepth; uniform vec2 uRange;
void main() { float d = textureLod(uDepth, vUv, 0.0).r; gl_FragColor = vec4(uRange.x * uRange.y / (uRange.y - (uRange.y - uRange.x) * d), 0.0, 0.0, 1.0); }`

export const AO = /* glsl */ `
varying vec2 vUv; uniform sampler2D uDepth; uniform vec2 uPx, uProj; uniform float uSlices;
#define PI 3.14159265
vec3 at(vec2 uv) { float d = textureLod(uDepth, uv, 0.0).r; return vec3((uv * 2.0 - 1.0) * uProj * d, -d); }
vec3 slope(vec3 a, vec3 b, vec3 c) { vec3 l = b - a, r = c - b; return abs(l.z) < abs(r.z) ? l : r; }
void main() {
  vec3 p = at(vUv);
  if (-p.z > 9000.0) { gl_FragColor = vec4(1.0); return; }
  vec3 dx = slope(at(vUv - vec2(uPx.x, 0.0)), p, at(vUv + vec2(uPx.x, 0.0))), dy = slope(at(vUv - vec2(0.0, uPx.y)), p, at(vUv + vec2(0.0, uPx.y)));
  vec3 n = normalize(cross(dx, dy)), v = normalize(-p);
  p += n * -p.z * 0.0012;
  float reach = max(1.5, -p.z * 0.035);
  float px = min(reach / (-p.z * uProj.y * 2.0), 0.16);
  float noise = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
  float noise2 = fract(dot(floor(gl_FragCoord.xy), vec2(0.754877, 0.569840)));
  float vis = 0.0;
  for (float s = 0.0; s < uSlices; s++) {
    float a = (s + noise) * PI / uSlices; vec2 dir = vec2(cos(a), sin(a));
    vec3 d3 = vec3(dir, 0.0), o = d3 - dot(d3, v) * v, axis = normalize(cross(o, v));
    vec3 pn = n - axis * dot(n, axis); float len = length(pn);
    float cn = clamp(dot(pn, v) / max(len, 1e-4), 0.0, 1.0), na = sign(dot(o, pn)) * acos(cn);
    vec2 low = vec2(cos(na + PI * 0.5), cos(na - PI * 0.5)), h = low;
    for (float i = 0.0; i < 5.0; i++) {
      float t = (i + noise2) / 5.0; vec2 off = dir * vec2(uProj.y / uProj.x, 1.0) * px * (t * t + 0.012);
      vec3 a0 = at(vUv + off) - p, a1 = at(vUv - off) - p;
      float l0 = length(a0), l1 = length(a1);
      h.x = max(h.x, mix(low.x, dot(a0 / l0, v), clamp(1.6 - 1.6 * l0 / reach, 0.0, 1.0)));
      h.y = max(h.y, mix(low.y, dot(a1 / l1, v), clamp(1.6 - 1.6 * l1 / reach, 0.0, 1.0)));
    }
    float h0 = -acos(clamp(h.y, -1.0, 1.0)), h1 = acos(clamp(h.x, -1.0, 1.0)), sn = sin(na);
    vis += len * 0.25 * ((cn + 2.0 * h0 * sn - cos(2.0 * h0 - na)) + (cn + 2.0 * h1 * sn - cos(2.0 * h1 - na)));
  }
  gl_FragColor = vec4(clamp(vis / uSlices, 0.0, 1.0));
}`

export const AO_BLUR = /* glsl */ `
varying vec2 vUv; uniform sampler2D uSrc, uDepth; uniform vec2 uPx;
void main() {
  float d = textureLod(uDepth, vUv, 0.0).r, sum = 0.0, w = 0.0;
  for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) {
    vec2 uv = vUv + vec2(x, y) * uPx;
    float k = exp(-abs(textureLod(uDepth, uv, 0.0).r - d) / (0.02 * d + 0.02));
    sum += textureLod(uSrc, uv, 0.0).r * k; w += k;
  }
  gl_FragColor = vec4(sum / max(w, 1e-3));
}`

export const AIR = /* glsl */ `
precision highp sampler2DShadow;
varying vec2 vUv; uniform sampler2D uDepth, uLightMap; uniform sampler2DShadow uShadowB, uShadowC;
uniform mat4 uMatB, uMatC, uCamera; uniform vec2 uProj; uniform vec3 uSunDir, uSunColor; uniform vec4 uLightRect; uniform float uSunAir, uLampAir;
float lit(vec3 p) {
  vec3 b = (uMatB * vec4(p, 1.0)).xyz; vec2 e = abs(b.xy - 0.5);
  if (max(e.x, e.y) < 0.49 && b.z < 1.0) return texture(uShadowB, b);
  vec3 c = (uMatC * vec4(p, 1.0)).xyz; e = abs(c.xy - 0.5);
  return max(e.x, e.y) < 0.49 && c.z < 1.0 ? texture(uShadowC, c) : 1.0;
}
vec3 lamp(vec3 p) {
  vec2 uv = (p.xz - uLightRect.xy) * uLightRect.z;
  if (min(uv.x, uv.y) < 0.01 || max(uv.x, uv.y) > 0.99) return vec3(0.0);
  return textureLod(uLightMap, uv, 0.0).rgb * uLightRect.w * smoothstep(8.5, 1.0, p.y);
}
void main() {
  vec3 ray = vec3((vUv * 2.0 - 1.0) * uProj, -1.0);
  float len = length(ray), far = min(textureLod(uDepth, vUv, 0.0).r * len, 170.0);
  vec3 d = (uCamera * vec4(ray / len, 0.0)).xyz, eye = uCamera[3].xyz;
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float sun = 0.0, last = 0.0; vec3 lamps = vec3(0.0);
  for (float i = 0.0; i < 16.0; i++) {
    float k = (i + 1.0) / 16.0, t1 = far * k * k, t = mix(last, t1, j), dt = t1 - last; last = t1;
    vec3 p = eye + d * t;
    float soft = exp(-t * 0.008) * dt;
    if (uSunAir > 0.0) sun += lit(p) * soft * exp(-max(p.y, 0.0) * 0.012);
    if (uLampAir > 0.0) lamps += lamp(p) * soft * smoothstep(2.0, 14.0, t);
  }
  float c = dot(d, uSunDir), ph = 0.058 / pow(1.3969 - 1.26 * c, 1.5) + 0.02;
  gl_FragColor = vec4(uSunColor * sun * ph * uSunAir + lamps * uLampAir, 1.0);
}`

export const AIR_BLUR = /* glsl */ `
varying vec2 vUv; uniform sampler2D uSrc; uniform vec2 uPx;
void main() { vec3 s = vec3(0.0); for (int x = -2; x < 2; x++) for (int y = -2; y < 2; y++) s += textureLod(uSrc, vUv + (vec2(x, y) + 0.5) * uPx, 0.0).rgb; gl_FragColor = vec4(s / 16.0, 1.0); }`

export const DOWN = /* glsl */ `
varying vec2 vUv; uniform sampler2D uSrc, uExposure; uniform vec2 uPx; uniform float uCut;
vec3 s(float x, float y) { vec3 c = textureLod(uSrc, vUv + vec2(x, y) * uPx, 0.0).rgb; return any(isnan(c)) ? vec3(0.0) : clamp(c, 0.0, 120.0); }
void main() {
  vec3 c = s(0., 0.) * 0.125 + (s(-2., 2.) + s(2., 2.) + s(-2., -2.) + s(2., -2.)) * 0.03125 + (s(0., 2.) + s(-2., 0.) + s(2., 0.) + s(0., -2.)) * 0.0625 + (s(-1., 1.) + s(1., 1.) + s(-1., -1.) + s(1., -1.)) * 0.125;
  if (uCut > 0.0) {
    c *= textureLod(uExposure, vec2(0.5), 0.0).r;
    float l = max(c.r, max(c.g, c.b)), k = max(l - uCut, 0.0);
    c *= k / (l + 1e-3) / (1.0 + l * 0.03);
  }
  gl_FragColor = vec4(c, 1.0);
}`
export const UP = /* glsl */ `
varying vec2 vUv; uniform sampler2D uSrc; uniform vec2 uPx; uniform float uGain;
vec3 s(float x, float y) { return textureLod(uSrc, vUv + vec2(x, y) * uPx, 0.0).rgb; }
void main() { gl_FragColor = vec4((s(0., 0.) * 4.0 + (s(-1., 0.) + s(1., 0.) + s(0., 1.) + s(0., -1.)) * 2.0 + s(-1., 1.) + s(1., 1.) + s(-1., -1.) + s(1., -1.)) / 16.0 * uGain, 1.0); }`

export const METER = /* glsl */ `
varying vec2 vUv; uniform sampler2D uSrc;
void main() { vec3 c = textureLod(uSrc, vUv, 0.0).rgb; float l = clamp(dot(c, vec3(0.2126, 0.7152, 0.0722)), 0.003, 3.0); vec2 q = vUv - vec2(0.5, 0.42); float w = exp(-dot(q, q) * 3.5) + 0.12; gl_FragColor = vec4(log2(l) * w, w, 0.0, 1.0); }`
export const ADAPT = /* glsl */ `
uniform sampler2D uMeter, uPrev; uniform float uRate, uKey, uMin, uMax;
void main() { vec2 m = textureLod(uMeter, vec2(0.5), 9.0).rg; float e = clamp(uKey / exp2(m.x / m.y), uMin, uMax); float p = textureLod(uPrev, vec2(0.5), 0.0).r; gl_FragColor = vec4(uRate >= 1.0 ? e : exp2(mix(log2(max(p, 1e-3)), log2(e), uRate)), 0.0, 0.0, 1.0); }`

export const FOCUS = /* glsl */ `
varying vec2 vUv; uniform sampler2D uSrc, uDepth; uniform vec2 uRange; uniform float uFocus, uAspect, uSamples;
float dist(vec2 uv) { float d = textureLod(uDepth, uv, 0.0).r; return uRange.x * uRange.y / (uRange.y - (uRange.y - uRange.x) * d); }
float coc(float d) { return clamp(max(0.0, abs(d - uFocus) - 0.55) / d * 0.009 - 0.0006, 0.0, 0.006); }
void main() {
  float here = dist(vUv), r = coc(here); vec3 sum = textureLod(uSrc, vUv, 0.0).rgb; float w = 1.0;
  if (r < 0.0005) { gl_FragColor = vec4(sum, 1.0); return; }
  float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832;
  for (float i = 0.0; i < uSamples; i++) {
    float k = sqrt((i + 0.5) / uSamples) * r, a = i * 2.399963 + turn; vec2 uv = vUv + vec2(cos(a) / uAspect, sin(a)) * k;
    float d = dist(uv), c = coc(d); if (c < 0.0005) continue;
    float m = smoothstep(k - 0.0015, k + 0.0005, c); vec3 q = min(textureLod(uSrc, uv, 0.0).rgb, vec3(30.0)); m *= 1.0 + min(max(q.r, max(q.g, q.b)), 8.0) * 0.35;
    sum += q * m; w += m;
  }
  gl_FragColor = vec4(sum / w, 1.0);
}`

export const FINAL = /* glsl */ `
varying vec2 vUv; uniform sampler2D uSrc, uDepth, uAo, uAir, uBloom, uExposure; uniform vec2 uPx, uRange;
uniform float uAirOn, uBloomGain, uTime, uSharp, uHazeDensity;
uniform vec3 uSlope, uShadowTint, uLightTint; uniform float uPower2, uSat; uniform vec2 uMareo;
const mat3 TO2020 = mat3(vec3(0.6274, 0.0691, 0.0164), vec3(0.3293, 0.9195, 0.0880), vec3(0.0433, 0.0113, 0.8956));
const mat3 FROM2020 = mat3(vec3(1.6605, -0.1246, -0.0182), vec3(-0.5876, 1.1329, -0.1006), vec3(-0.0728, -0.0083, 1.1187));
const mat3 INSET = mat3(vec3(0.856627153, 0.137318973, 0.111898213), vec3(0.0951212405, 0.761241991, 0.0767994186), vec3(0.0482516061, 0.101439036, 0.811302368));
const mat3 OUTSET = mat3(vec3(1.12710058, -0.141329763, -0.141329763), vec3(-0.110606643, 1.1578237, -0.110606643), vec3(-0.0164939387, -0.0164939387, 1.25193641));
vec3 curve(vec3 x) { vec3 x2 = x * x, x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232; }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 film(vec3 c) {
  c = INSET * (TO2020 * max(c, 0.0));
  c = curve(clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0.0, 1.0));
  c = pow(max(c * uSlope, 0.0), vec3(uPower2));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = l + (c - l) * uSat;
  c *= mix(uShadowTint, uLightTint, smoothstep(0.08, 0.72, l));
  c = pow(max(OUTSET * c, 0.0), vec3(2.2));
  return clamp(FROM2020 * c, 0.0, 1.0);
}
// A head-on headlight can give infinity or negative in a pixel: without a cap a black dot remains at the center of the light.
vec3 src(vec2 uv) { vec3 c = textureLod(uSrc, uv, 0.0).rgb; return any(isnan(c)) ? vec3(60.0) : clamp(c, 0.0, 60.0); }
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 trip(vec3 c, vec2 uv) {
  float a = uMareo.x * (0.75 * sin(uTime * 0.5 + uv.x * 2.5) + 0.35), s = sin(a), k = cos(a);
  vec3 g = vec3(0.57735), t = c * k + cross(g, c) * s + g * dot(g, c) * (1.0 - k);
  float l = dot(t, vec3(0.2126, 0.7152, 0.0722));
  return clamp(l + (t - l) * (1.0 + 0.55 * uMareo.x), 0.0, 1.0);
}
void main() {
  vec2 q = vUv - 0.5; float edge = dot(q, q);
  vec2 uv = vUv;
  if (uMareo.y > 0.0) uv += uMareo.y * (0.011 * vec2(sin(uTime * 1.1 + vUv.y * 9.0), cos(uTime * 0.9 + vUv.x * 7.0)) - q * 0.03);
  vec2 ca = q * (edge * 0.0022 + uMareo.x * 0.012);
  vec3 c = vec3(src(uv - ca).r, src(uv).g, src(uv + ca).b);
  float e = textureLod(uExposure, vec2(0.5), 0.0).r;
  if (uSharp > 0.0) {
    vec3 a = src(uv + vec2(uPx.x, 0.0)), b = src(uv - vec2(uPx.x, 0.0)), d = src(uv + vec2(0.0, uPx.y)), f = src(uv - vec2(0.0, uPx.y));
    c = clamp(c + (c - (a + b + d + f) * 0.25) * uSharp, min(c, min(min(a, b), min(d, f))), max(c, max(max(a, b), max(d, f))));
  }
  {
    float d = textureLod(uDepth, uv, 0.0).r, z = uRange.x * uRange.y / (uRange.y - (uRange.y - uRange.x) * d);
    float ao = textureLod(uAo, uv, 0.0).r, l = dot(c, vec3(0.2126, 0.7152, 0.0722)) * e;
    ao = mix(ao, 1.0, max(1.0 - exp(-z * uHazeDensity), max(smoothstep(0.9, 3.0, l), smoothstep(1500.0, 5000.0, z))));
    // Alpha below 1 = half-faded edge in front of the player (patch.ts): there depth mixes two objects and occlusion lies.
    vec2 w = uPx * 5.0;
    float whole = min(min(textureLod(uSrc, uv + w, 0.0).a, textureLod(uSrc, uv - w, 0.0).a), min(min(textureLod(uSrc, uv + vec2(w.x, -w.y), 0.0).a, textureLod(uSrc, uv + vec2(-w.x, w.y), 0.0).a), textureLod(uSrc, uv, 0.0).a));
    ao = mix(1.0, ao, smoothstep(0.9, 0.99, whole));
    c *= mix(vec3(1.0), pow(vec3(ao), vec3(1.0, 1.06, 1.12) * 1.25), step(d, 0.999999));
  }
  if (uMareo.x > 0.0) c = mix(c, src(uv + 0.022 * uMareo.y * vec2(sin(uTime * 0.7), 0.5 * cos(uTime * 0.6))), 0.38 * uMareo.x);
  if (uAirOn > 0.5) c += textureLod(uAir, uv, 0.0).rgb;
  c = c * e + textureLod(uBloom, uv, 0.0).rgb * uBloomGain;
  c *= 1.0 - edge * 0.5;
  c = srgb(film(c));
  if (uMareo.x > 0.0) c = trip(c, uv);
  float l = dot(c, vec3(0.3, 0.6, 0.1));
  float n = hash(gl_FragCoord.xy + fract(uTime) * 517.0) + hash(gl_FragCoord.xy * 1.7 + fract(uTime * 1.3) * 311.0) - 1.0;
  c += n * (0.018 * (1.0 - l) + 0.004);
  gl_FragColor = vec4(c, 1.0);
}`
