import type * as THREE from 'three'
import { texture } from '../../assets'
import { groundMaterial } from './groundShader'
import { PLAZA_GLSL } from './plaza'

const VERTEX_PARS = 'attribute vec4 aSuelo, aBal; varying vec4 vSuelo, vBal; varying float vAlto; varying vec3 vNorte; flat varying vec3 vEje;'
const VERTEX = 'vSuelo = aSuelo; vBal = aBal; vAlto = position.y; vNorte = normal; float giro = fract(aBal.w) * 6.4; vEje = vec3(cos(giro), sin(giro), floor(aBal.w));'

const PARS = /* glsl */ `
varying vec4 vSuelo, vBal; varying float vAlto; varying vec3 vNorte; flat varying vec3 vEje;
uniform sampler2D tConD, tConN, tPasD, tPasN;
${PLAZA_GLSL}

/** Relief of a 20 cm tile. q in meters. tipo: 0 vainilla, 1 nine-square, 2 loseta 40, 3 cement, 4 small squares. */
float relieve(vec2 q, float tipo) {
  if (tipo > 2.5 && tipo < 3.5) { vec2 g = abs(fract(q / 1.2) - 0.5) * 1.2; return smoothstep(0.6, 0.588, max(g.x, g.y)); }
  float lado = tipo > 1.5 && tipo < 2.5 ? 0.4 : 0.2;
  vec2 g = abs(fract(q / lado) - 0.5) * lado;
  float junta = smoothstep(lado * 0.5, lado * 0.5 - 0.006, max(g.x, g.y));
  if (tipo < 0.5) { float o = abs(fract(q.x / 0.04) - 0.5); return junta * (0.35 + 0.65 * smoothstep(0.46, 0.3, o)); }
  if (tipo > 1.5 && tipo < 2.5) return junta;
  float n = tipo > 3.5 ? 0.05 : 0.0667;
  vec2 p = abs(fract(q / n) - 0.5) * n;
  return junta * (0.3 + 0.7 * smoothstep(n * 0.5 - 0.004, n * 0.5 - 0.013, max(p.x, p.y)));
}
vec3 tono(float h) {
  if (h < 0.34) return vec3(0.33, 0.325, 0.31);
  if (h < 0.56) return vec3(0.4, 0.365, 0.28);
  if (h < 0.64) return vec3(0.3, 0.2, 0.165);
  if (h < 0.86) return vec3(0.26, 0.26, 0.26);
  return vec3(0.42, 0.4, 0.36);
}

void vereda(out vec3 c) {
  float s = vSuelo.x, d = vSuelo.y, k = vSuelo.z;
  float frente = floor(s / 8.66);
  vec4 lote = azar(vec2(frente, vEje.z));
  float tipo = floor(lote.x * 5.0);
  vec2 q = vBal.xy;
  if (lote.w > 0.5) q = q.yx;
  float lado = tipo > 1.5 && tipo < 2.5 ? 0.4 : (tipo > 2.5 && tipo < 3.5 ? 1.2 : 0.2);
  vec2 id = floor(q / lado);
  vec4 b = azar(id);
  vec4 r8 = texture2D(tRuido, vP / 8.0), r2 = texture2D(tRuido, vP / 2.0), r64 = texture2D(tRuido, vP / 64.0);
  float px = length(fwidth(q));
  float fino = 1.0 - smoothstep(0.012, 0.045, px);
  float medio = 1.0 - smoothstep(0.05, 0.16, px);
  float e = 0.004;
  float h = relieve(q, tipo);
  vec2 g = vec2(relieve(q + vec2(e, 0.0), tipo) - h, relieve(q + vec2(0.0, e), tipo) - h) * 0.55 * fino;
  if (lote.w > 0.5) g = g.yx;
  c = tono(lote.y) * (0.8 + 0.3 * lote.z);
  c *= 1.0 + (b.x - 0.5) * 0.24 * medio;
  c *= mix(0.86, 0.5 + 0.5 * h, fino);
  vec3 grano = texture2D(tConD, vP / 1.0).rgb;
  c *= 0.62 + 0.55 * grano.r;
  float suelta = step(b.y, 0.016) * step(0.52, r8.r) * step(lado, 0.5);
  c = mix(c, vec3(0.13, 0.112, 0.09) * (0.6 + r2.b), suelta * medio * 0.8);
  c = mix(c, c * 0.68, step(0.975, b.z) * medio * 0.7);
  vec2 en = fract(q / lado) - 0.5; float ang = b.y * 40.0;
  float raja = franja(dot(en, vec2(cos(ang), sin(ang))) + (r2.b - 0.5) * 0.25 + (b.x - 0.5) * 0.4, 0.012) * step(0.9, b.w) * step(lado, 0.5) * medio;
  c *= 1.0 - 0.6 * raja;
  vec2 cel = floor(vP / 0.55); vec4 ch = azar(cel + 19.0);
  float chicle = relleno(length(vP - (cel + 0.2 + ch.yz * 0.6) * 0.55) - 0.012 - ch.w * 0.014) * step(ch.x, 0.3);
  c *= 1.0 - 0.5 * chicle * medio;
  float mugre = smoothstep(0.35, 0.8, r8.g * 0.55 + r2.g * 0.2 + r64.r * 0.35);
  c *= 1.0 - 0.36 * mugre;
  c *= 1.0 - 0.45 * smoothstep(0.35, 0.0, d) - 0.18 * smoothstep(0.5, 0.0, k);
  float borde = franja(mod(s, 8.66), 0.012); c *= 1.0 - 0.6 * borde * medio;
  gRough = 0.86 - 0.12 * h * fino + 0.08 * mugre;
  vec3 nc = texture2D(tConN, vP / 1.0).xyz * 2.0 - 1.0;
  vec2 tuerce = (b.zw - 0.5) * 0.035 * medio;
  if(suelta>.5 && uTime-uFootstep.z<.4){
    float kick=(1.-smoothstep(.08,.30,length(footDelta(uFootstep))))*exp(-9.*(uTime-uFootstep.z));
    tuerce.x+=.32*kick;
    c+=vec3(.32,.35,.37)*kick*uWet;
  }
  vec2 eje = vEje.xy;
  vec2 pend = -(g / e * 0.004) - tuerce;
  vec2 mundo = pend.x * eje + pend.y * vec2(-eje.y, eje.x);
  gN = normalize(vec3(mundo.x + nc.x * 0.25, 1.0, mundo.y + nc.y * 0.25));
  if (vAlto < 0.147) {
    vec2 p = fract(vBal.xy / 0.06) - 0.5;
    float boton = smoothstep(0.34, 0.24, length(p)) * fino;
    c = mix(vec3(0.24, 0.235, 0.22), vec3(0.5, 0.33, 0.05), 0.8) * (0.6 + 0.35 * boton + 0.3 * grano.r) * (1.0 - 0.45 * mugre);
  }
}

void cordon(out vec3 c) {
  vec4 r = texture2D(tRuido, vP / 4.0 + vAlto);
  float pieza = floor(vSuelo.x / 1.1);
  vec4 b = azar(vec2(pieza, vEje.z + 40.0));
  c = vec3(0.3, 0.3, 0.295) * (0.78 + 0.35 * b.x) * (0.62 + 0.7 * texture2D(tRuido, (vP + vAlto * 3.0) / 1.0).b);
  c *= 1.0 - 0.6 * franja(mod(vSuelo.x, 1.1), 0.008);
  float punta = min(vSuelo.x, vBal.z - vSuelo.x);
  float amarillo = step(punta, 11.0) * step(12.0, vBal.z) * smoothstep(0.3, 0.52, r.g + 0.12);
  c = mix(c, vec3(0.58, 0.35, 0.04) * (0.75 + 0.4 * r.b), amarillo * 0.86);
  c *= mix(0.42, 1.0, smoothstep(-0.01, 0.1, vAlto)) * (1.0 - 0.3 * r.r);
  gRough = 0.72; gN = normalize(vNorte + vec3(r.b - 0.5, 0.0, r.g - 0.5) * 0.12);
}

void pasto(out vec3 c, float raleo) {
  vec4 r = texture2D(tRuido, vP / 32.0), m = texture2D(tRuido, vP / 4.0), f = texture2D(tRuido, vP / 1.0);
  vec3 t = mix(texture2D(tPasD, vP / 2.56).rgb, texture2D(tPasD, vP.yx / 3.2 + 0.4).rgb, smoothstep(0.4, 0.6, m.r));
  float l = dot(t, vec3(0.4, 0.5, 0.1));
  vec3 verde = mix(vec3(0.05, 0.1, 0.018), vec3(0.16, 0.21, 0.05), clamp(l * 3.2 + (f.b - 0.5) * 0.7, 0.0, 1.0));
  verde = mix(verde, vec3(0.22, 0.2, 0.09), smoothstep(0.55, 0.8, r.g) * 0.55) * (0.72 + 0.6 * m.g);
  vec3 tierra = vec3(0.17, 0.125, 0.083) * (0.55 + 0.8 * f.b);
  c = mix(verde, tierra, smoothstep(0.62, 0.78, r.r * 0.4 + m.g * 0.4 + raleo));
  gRough = 0.95;
  vec3 n = texture2D(tPasN, vP / 2.56).xyz * 2.0 - 1.0;
  gN = normalize(vec3(n.x + (f.b - 0.5) * 0.7, 1.0, n.y + (f.g - 0.5) * 0.7));
}

void plaza(out vec3 c) {
  float d = senderoDist(vBal.xy, vBal.zw) + (texture2D(tRuido, vP / 4.0).g - 0.5) * 0.035;
  pasto(c, 0.26 * smoothstep(0.9, 0.0, d));
  vec4 f = texture2D(tRuido, vP / 1.0), m = texture2D(tRuido, vP / 16.0);
  vec3 polvo = vec3(0.36, 0.215, 0.145) * (0.62 + 0.42 * f.b + 0.25 * m.g);
  float en = relleno(d);
  c = mix(c, polvo, en); gRough = mix(gRough, 0.92, en);
  gN = normalize(mix(gN, vec3((f.g - 0.5) * 0.3, 1.0, (f.r - 0.5) * 0.3), en));
  float borde = franja(d - 0.07, 0.07);
  c = mix(c, vec3(0.34, 0.33, 0.31) * (0.6 + 0.6 * f.b), borde);
}
void fondo(out vec3 c) {
  vec4 r = texture2D(tRuido, vP / 16.0);
  c = vec3(0.24, 0.235, 0.22) * texture2D(tConD, vP / 2.0).r * (0.65 + 0.5 * r.g);
  gRough = 0.92; gN = vec3(0.0, 1.0, 0.0);
}`

const COLOR = /* glsl */ `
{
  vec3 c; gMetal = 0.0;
  float capa = vSuelo.w, borde = 9.0, hueco = 0.0;
  if (capa < 1.5) { vereda(c); borde = vSuelo.z + 0.5; }
  else if (capa < 2.5) cordon(c);
  else if (capa < 3.5) fondo(c);
  else if (capa < 4.5) { plaza(c); hueco = -0.6; }
  else { pasto(c, 0.1); hueco = -0.8; }
  if (vNorte.y > 0.9) mojar(c, gRough, gN, borde, hueco);
  else { gAgua = 0.0; gHumedo = uWet; c *= 1.0 - 0.45 * uWet; gRough = mix(gRough, 0.35, uWet); }
  diffuseColor.rgb = c;
}`

export function walkMaterial(params: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  return groundMaterial({
    key: 'vereda', vertexPars: VERTEX_PARS, vertex: VERTEX, pars: PARS, color: COLOR,
    textures: { tConD: texture('concrete_d'), tConN: texture('concrete_n'), tPasD: texture('grass_d'), tPasN: texture('grass_n') },
  }, params)
}
