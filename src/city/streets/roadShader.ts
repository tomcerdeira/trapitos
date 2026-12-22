import type * as THREE from 'three'
import { texture } from '../../assets'
import { groundMaterial } from './groundShader'
import { paintTexture } from './paint'

const VERTEX_PARS = /* glsl */ `
attribute vec4 aCalle, aTramo, aFin; attribute vec2 aDir;
varying vec4 vCalle; flat varying vec4 vTramo, vFin; flat varying vec2 vDir;`
const VERTEX = 'vCalle = aCalle; vTramo = aTramo; vFin = aFin; vDir = aDir;'

const PARS = /* glsl */ `
varying vec4 vCalle; flat varying vec4 vTramo, vFin; flat varying vec2 vDir;
uniform sampler2D tAsfD, tAsfN, tAsfR, tAdoD, tAdoN, tPint;
bool bandera(float f) { return mod(floor(vFin.x / f), 2.0) > 0.5; }

void asfalto(out vec3 c, out float rough, out vec3 n) {
  vec4 lejos = texture2D(tRuido, vP / 128.0);
  vec4 cerca = texture2D(tRuido, vP / 16.0);
  vec2 ua = vP / 3.2; vec2 ub = vP.yx / 4.0 + 0.37;
  float k = smoothstep(0.42, 0.58, cerca.r * 0.7 + lejos.g * 0.3);
  c = mix(texture2D(tAsfD, ua).rgb, texture2D(tAsfD, ub).rgb, k);
  float grieta = smoothstep(0.62, 0.76, lejos.g * 0.6 + cerca.g * 0.4);
  float l = dot(c, vec3(0.333));
  c = mix(max(c, vec3(0.074, 0.073, 0.071)), c, grieta);
  c = mix(c, vec3(l), 0.35) * vec3(1.3, 1.3, 1.29);
  c *= 0.74 + 0.5 * lejos.r + 0.22 * (cerca.g - 0.5);
  rough = mix(texture2D(tAsfR, ua).g, texture2D(tAsfR, ub).g, k) * 0.35 + 0.62;
  vec3 na = texture2D(tAsfN, ua).xyz * 2.0 - 1.0; vec3 nb = texture2D(tAsfN, ub).xyz * 2.0 - 1.0;
  n = mix(vec3(na.x, na.z, na.y), vec3(nb.y, nb.z, nb.x), k);
  n = normalize(vec3(n.x, n.y + 0.9 * (1.0 - grieta), n.z));
}

float gJunta;
void adoquin(vec2 q, out vec3 c, out float rough, out vec3 n) {
  vec4 lejos = texture2D(tRuido, vP / 64.0);
  vec2 u1 = q / 2.3; vec2 u2 = q / 2.3 + vec2(0.37, 0.61);
  float k = step(0.5, texture2D(tRuido, floor(q / vec2(2.3, 0.2)) / 41.0).r);
  c = mix(texture2D(tAdoD, u1).rgb, texture2D(tAdoD, u2).rgb, k);
  float l = dot(c, vec3(0.3, 0.5, 0.2));
  gJunta = 1.0 - smoothstep(0.05, 0.16, l);
  c = mix(vec3(l), c, 0.38) * vec3(0.62, 0.63, 0.66);
  c = mix(c, vec3(0.055, 0.05, 0.043), gJunta * 0.75) * (0.7 + 0.55 * lejos.r);
  rough = 0.52 + 0.4 * gJunta + 0.12 * lejos.g;
  vec3 t = mix(texture2D(tAdoN, u1).xyz, texture2D(tAdoN, u2).xyz, k) * 2.0 - 1.0;
  vec2 h = t.x * vec2(-vDir.y, vDir.x) + t.y * vDir;
  n = normalize(vec3(h.x * 1.25, t.z, h.y * 1.25));
}

/** Patches, covers and trenches of the segment. */
void remiendos(float x, float t, inout vec3 c, inout float rough, inout float metal, inout vec3 n) {
  float s = vTramo.w; float ancho = vCalle.z + vCalle.w;
  vec2 der = vec2(-vDir.y, vDir.x);
  vec2 celda = vec2(floor(t / 11.0), floor((x + 40.0) / 3.4));
  vec4 a = azar(celda + s);
  if (a.x < 0.3) {
    vec2 q = vec2(mod(x + 40.0, 3.4) - 1.7, mod(t, 11.0) - 5.5) - (a.yz - 0.5) * vec2(0.9, 5.0);
    q.x += (texture2D(tRuido, vP / 4.0).b - 0.5) * 0.08;
    float d = caja(q, vec2(0.45 + a.w * 0.75, 0.6 + a.y * 2.2));
    c = mix(c, c * mix(0.56, 0.82, a.z) , relleno(d));
    float brea = franja(d, 0.035) * step(0.35, a.w);
    c = mix(c, vec3(0.012), brea * 0.85); rough = mix(rough, 0.38, brea);
  }
  vec4 z = azar(vec2(floor(t / 37.0), 7.0) + s);
  if (z.x < 0.55) {
    float d = abs(mod(t, 37.0) - 10.0 - z.y * 17.0 + (texture2D(tRuido, vP / 16.0).g - 0.5) * 0.3) - 0.28 - z.z * 0.3;
    vec3 cem = z.w < 0.4 ? vec3(0.21, 0.2, 0.185) * (0.7 + 0.5 * texture2D(tRuido, vP / 4.0).b) : c * 0.6;
    c = mix(c, cem, relleno(d) * 0.9);
    float brea = franja(d, 0.022); c = mix(c, vec3(0.015), brea * 0.8); rough = mix(rough, 0.45, brea);
  }
  vec4 m = azar(vec2(floor(t / 29.0), 3.0) + s);
  if (m.x < 0.8) {
    vec2 q = vec2(x - (m.y - 0.5) * vTramo.z * 1.1, mod(t, 29.0) - 5.0 - m.z * 19.0);
    float r = length(q);
    float aro = relleno(r - 0.46), tapa = relleno(r - 0.31);
    c = mix(c, vec3(0.17, 0.165, 0.155) * (0.7 + 0.6 * texture2D(tRuido, vP / 2.0).b), aro * 0.85);
    vec2 g = abs(fract(q / 0.062) - 0.5);
    float lomo = smoothstep(0.36, 0.28, max(g.x, g.y)) * step(r, 0.25) + franja(r - 0.285, 0.014);
    c = mix(c, vec3(0.085, 0.078, 0.07) * (0.55 + 0.75 * lomo), tapa); metal = mix(metal, 0.55, tapa); rough = mix(rough, 0.55 - 0.2 * lomo, tapa);
    c *= 1.0 - 0.75 * franja(r - 0.315, 0.013);
  }
  for (float e = 0.0; e < 2.0; e++) {
    float tb = e < 0.5 ? vTramo.x + 6.6 : vTramo.y - 6.6;
    float dk = min(vCalle.z, vCalle.w);
    float d = caja(vec2(dk - 0.24, t - tb), vec2(0.22, 0.48));
    float reja = relleno(d);
    float barra = smoothstep(0.2, 0.3, abs(fract((t - tb) / 0.09) - 0.5));
    c = mix(c, mix(vec3(0.004), vec3(0.075, 0.07, 0.065), barra), reja); metal = mix(metal, 0.5 * barra, reja); rough = mix(rough, 0.5, reja);
    c = mix(c, vec3(0.2, 0.19, 0.18), franja(d - 0.06, 0.06) * 0.7);
  }
}

/** How much white and yellow paint there is at this point, before wear. */
vec2 pintura(float x, float t) {
  float blanca = 0.0, amarilla = 0.0;
  float paso = (vFin.w - vFin.z) / vFin.y;
  bool avenida = bandera(64.0);
  for (float e = 0.0; e < 2.0; e++) {
    bool hay = e < 0.5 ? bandera(8.0) : bandera(16.0);
    if (!hay) continue;
    float d = e < 0.5 ? t - vTramo.x : vTramo.y - t;
    if (d > 26.0) continue;
    float borde = min(vCalle.z, vCalle.w);
    float cebra = relleno(abs(d - 2.1) - 1.45) * relleno(abs(fract(x / 1.0) - 0.5) - 0.25) * step(0.15, borde);
    blanca = max(blanca, cebra);
    float llega = e < 0.5 ? (bandera(4.0) ? step(x, 0.0) : 0.0) : (bandera(4.0) ? step(0.0, x) : 1.0);
    blanca = max(blanca, llega * franja(d - 4.75, 0.2) * step(vFin.z - 2.2, x) * step(x, vFin.w + 2.2));
    if (avenida && llega > 0.5 && x > vFin.z && x < vFin.w) {
      float carril = floor((x - vFin.z) / paso);
      vec2 q = vec2((fract((x - vFin.z) / paso) - 0.5) * paso, d - 13.0);
      if (e < 0.5) q.x = -q.x;
      float cual = carril < 0.5 ? 1.0 : (carril > vFin.y - 1.5 ? 2.0 : 0.0);
      if (abs(q.x) < 0.75 && abs(q.y) < 2.2) blanca = max(blanca, texture2D(tPint, vec2((q.x / 1.5 + 0.5 + cual) / 4.0, 0.5 - q.y / 4.4)).r);
    }
  }
  float desde = bandera(8.0) ? vTramo.x + 5.0 : vTramo.x, hasta = bandera(16.0) ? vTramo.y - 5.0 : vTramo.y;
  float dentro = step(desde, t) * step(t, hasta);
  if (vFin.y > 2.5 && x > vFin.z + 0.5 && x < vFin.w - 0.5) {
    float r = (x - vFin.z) / paso;
    float cerca = abs(fract(r + 0.5) - 0.5) * paso;
    float punteada = max(relleno(abs(mod(t, 8.0) - 2.0) - 1.6), step(hasta - 16.0, t));
    bool medio = bandera(4.0) && abs(floor(r + 0.5) - floor(vFin.y * 0.5 + 0.5)) < 0.5;
    if (medio) amarilla = max(amarilla, franja(cerca - 0.13, 0.06) * dentro);
    else blanca = max(blanca, franja(cerca, 0.065) * punteada * dentro);
  }
  return vec2(blanca, amarilla);
}

void uso(float x, float t, bool piedra, inout vec3 c, inout float rough) {
  float paso = (vFin.w - vFin.z) / vFin.y;
  float en = smoothstep(vFin.z - 0.4, vFin.z + 0.4, x) * smoothstep(vFin.w + 0.4, vFin.w - 0.4, x);
  float q = (fract((x - vFin.z) / paso) - 0.5) * paso;
  float serp = texture2D(tRuido, vec2(vTramo.w * 0.1, t / 128.0)).g - 0.5;
  float huella = exp(-pow((abs(q + serp * 0.5) - 0.78) / 0.27, 2.0)) * en;
  float eje = exp(-pow((q + serp * 0.5) / 0.33, 2.0)) * en;
  float larga = texture2D(tRuido, vec2(x / 12.0, t / 64.0)).g;
  float mancha = texture2D(tRuido, vP / 6.4).g;
  c *= 1.0 + huella * (piedra ? 0.1 : 0.14);
  rough -= huella * (piedra ? 0.2 : 0.13);
  float aceite = eje * smoothstep(0.35, 0.8, larga * 0.6 + mancha * 0.4);
  float parado = (1.0 - en) * smoothstep(0.62, 0.78, mancha) * smoothstep(2.6, 1.2, min(vCalle.z, vCalle.w));
  c *= 1.0 - 0.52 * aceite - 0.5 * parado;
  rough -= 0.16 * (aceite + parado);
  float cordon = min(vCalle.z, vCalle.w);
  float mugre = smoothstep(0.75, 0.0, cordon) * (0.45 + 0.55 * mancha);
  c = mix(c, vec3(0.05, 0.043, 0.034), mugre * 0.72);
  rough = mix(rough, 0.95, mugre * 0.6);
}`

const COLOR = /* glsl */ `
{
  float x = vCalle.x, t = vCalle.y;
  bool piedra = bandera(2.0), calle = bandera(1.0);
  vec3 c; gMetal = 0.0; gJunta = 0.0;
  if (piedra) adoquin(vCalle.xy, c, gRough, gN); else asfalto(c, gRough, gN);
  float cordon = min(vCalle.z, vCalle.w);
  if (calle) {
    if (!piedra) remiendos(x, t, c, gRough, gMetal, gN);
    uso(x, t, piedra, c, gRough);
    vec2 p = pintura(x, t);
    float gasto = texture2D(tRuido, vP / 1.0).b * 0.4 + texture2D(tRuido, vP / 8.0).g * 0.6;
    float queda = smoothstep(0.24, 0.5, gasto + 0.06) * (piedra ? 0.62 * (1.0 - gJunta) : 0.9);
    c = mix(c, vec3(0.62, 0.61, 0.57), p.x * queda);
    c = mix(c, vec3(0.62, 0.36, 0.035), p.y * queda);
    gRough = mix(gRough, 0.62, max(p.x, p.y) * queda);
    if (bandera(32.0)) {
      float riel = abs(abs(x - 0.4) - 0.72);
      float acero = relleno(riel - 0.032), surco = relleno(riel - 0.075);
      c = mix(c, vec3(0.03), surco * 0.8);
      c = mix(c, vec3(0.42, 0.4, 0.38), acero); gMetal = acero * 0.9; gRough = mix(gRough, 0.3, acero);
      gN = mix(gN, vec3(0.0, 1.0, 0.0), surco);
    }
  }
  mojar(c, gRough, gN, cordon, gJunta);
  gMetal *= 1.0 - gAgua;
  diffuseColor.rgb = c;
}`

export function roadMaterial(params: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  return groundMaterial({
    key: 'calzada', vertexPars: VERTEX_PARS, vertex: VERTEX, pars: PARS, color: COLOR,
    textures: { tAsfD: texture('asphalt_d'), tAsfN: texture('asphalt_n'), tAsfR: texture('asphalt_r'), tAdoD: texture('cobble_d'), tAdoN: texture('cobble_n'), tPint: paintTexture() },
  }, params)
}
