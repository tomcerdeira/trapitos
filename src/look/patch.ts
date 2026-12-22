import * as THREE from 'three'
import { U } from '../core/uniforms'

// Se importa antes de compilar cualquier material: cambia los trozos de shader que comparten Standard, Physical y Lambert.

/** Valores propios del paquete. Viajan con U, así llegan a todos los materiales. */
export const L = {
  /** Intensidad de lluvia que cae ahora, 0 a 1. */
  uRain: { value: 0 },
  /** Metros en que la bruma baja a 1/e. */
  uHazeHeight: { value: 520 },
  /** Peso del brillo de la bruma del lado del sol. */
  uHazeSun: { value: 0.3 },
  /** Color del cielo en el horizonte: a lo que tiende la bruma lejana. */
  uHorizon: { value: new THREE.Color('#c4ccd0') },
  /** x = penumbra variable, y = intensidad de la sombra, z = suma de cielo por altura. */
  /** Rebote de la cuadra sobre lo que está en sombra: multiplica la luz de ambiente. */
  uFill: { value: new THREE.Color(0, 0, 0) },
  uShade: { value: new THREE.Vector3(1, 1, 0.3) },
}

/** Tamaño de un téxel de cada cascada en coordenadas de textura. */
export const shadowTexel = { value: new THREE.Vector3(1 / 2048, 1 / 2048, 1 / 2048) }

// Los trozos compartidos usan nombres lk*: un material puede declarar su propio uWet o uTime sin chocar con estos.
Object.assign(U, L, {
  lkTime: U.uTime, lkWet: U.uWet, lkNight: U.uNight, lkPower: U.uPower, lkRain: L.uRain, lkLightMap: U.uLightMap, lkLightRect: U.uLightRect, lkShade: L.uShade, lkFill: L.uFill, lkShadowTexel: shadowTexel,
  lkReveal: U.uReveal, lkSunDir: U.uSunDir, lkSunColor: U.uSunColor, lkHaze: U.uHaze, lkHorizon: L.uHorizon, lkHazeDensity: U.uHazeDensity, lkHazeHeight: L.uHazeHeight, lkHazeSun: L.uHazeSun,
})

export const HAZE_GLSL = /* glsl */ `
uniform vec3 lkHaze, lkHorizon; uniform float lkHazeDensity; uniform float lkHazeHeight; uniform float lkHazeSun;
uniform vec3 lkSunDir; uniform vec3 lkSunColor;
vec3 lookHazeColor(vec3 d, float len) {
  float c = dot(d, lkSunDir);
  float wide = 0.051 / pow(1.36 - 1.2 * c, 1.5);
  float tight = 0.0207 / pow(1.7396 - 1.72 * c, 1.5);
  return mix(lkHaze, lkHorizon, 1.0 - exp(-len / 9000.0)) + lkSunColor * lkHazeSun * (wide + tight * 0.5) * smoothstep(-0.12, 0.04, lkSunDir.y);
}
// El azul se dispersa antes que el rojo: lo lejano se enfría. El término cúbico cierra el horizonte visto desde el aire.
vec3 lookHazeAmount(vec3 from, vec3 to) {
  float dy = to.y - from.y;
  float a = exp(-max(from.y, 0.0) / lkHazeHeight);
  float mean = abs(dy) < 0.5 ? a : lkHazeHeight * (a - exp(-max(to.y, 0.0) / lkHazeHeight)) / dy;
  float len = distance(from, to);
  return 1.0 - exp(-lkHazeDensity * len * max(mean, 0.0) * vec3(0.78, 1.0, 1.3) - 2.2 * pow(len / 17000.0, 3.0));
}`

/** Charcos y gotas. La calle usa lookPuddle para saber dónde hay espejo. */
export const WET_GLSL = /* glsl */ `
uniform float lkWet; uniform float lkRain; uniform float lkTime;
float lookHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float lookNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(lookHash(i), lookHash(i + vec2(1, 0)), f.x), mix(lookHash(i + vec2(0, 1)), lookHash(i + vec2(1, 1)), f.x), f.y);
}
float lookPuddle(vec2 p) {
  float n = lookNoise(p * 0.23) * 0.55 + lookNoise(p * 0.71 + 7.3) * 0.3 + lookNoise(p * 2.3 + 1.7) * 0.15;
  return smoothstep(0.72 - 0.3 * lkWet, 0.8 - 0.28 * lkWet, n) * smoothstep(0.15, 0.6, lkWet);
}
vec3 lookDrops(vec2 p) {
  vec3 sum = vec3(0.0);
  for (int k = 0; k < 2; k++) {
    vec2 q = p * (k == 0 ? 3.1 : 5.3) + float(k) * 17.0;
    vec2 cell = floor(q);
    float h = lookHash(cell);
    float beat = lkTime * 1.7 + h * 9.0;
    float age = fract(beat);
    vec2 c = 0.5 + 0.28 * (vec2(lookHash(cell + floor(beat)), lookHash(cell - floor(beat))) * 2.0 - 1.0);
    vec2 d = fract(q) - c;
    float r = length(d);
    float ring = sin((r - age * 0.42) * 55.0) * smoothstep(0.09, 0.0, abs(r - age * 0.42)) * (1.0 - age);
    sum += vec3(d / max(r, 1e-3) * ring, smoothstep(0.05, 0.0, r) * smoothstep(0.16, 0.0, age));
  }
  return sum * lkRain;
}`

const LIT_PARS = /* glsl */ `
#define LOOK_LIT
uniform sampler2D lkLightMap; uniform vec4 lkLightRect; uniform vec3 lkShade, lkFill; uniform float lkNight, lkPower; uniform vec4 lkReveal;
${WET_GLSL}
${HAZE_GLSL}
vec3 lookWorldPos() { return cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz; }
vec3 lookWorldDir(vec3 v) { return normalize((vec4(v, 0.0) * viewMatrix).xyz); }
vec3 lookGlow(vec3 p, vec3 n) {
  if (lkNight < 0.1 || p.y > 40.0) return vec3(0.0);
  vec2 uv = (p.xz + n.xz * 1.3 - lkLightRect.xy) * lkLightRect.z;
  vec2 e = smoothstep(vec2(0.0), vec2(0.08), uv) * smoothstep(vec2(0.0), vec2(0.08), 1.0 - uv);
  // Fuera del mapa, y desde el aire, las calles igual brillan: es la red de luz que se ve de noche desde un avión.
  float inside = e.x * e.y * lkLightRect.w;
  vec3 street = vec3(1.0, 0.58, 0.27) * 1.7 * lkNight * lkPower * (0.45 + 0.9 * lookNoise(p.xz * 0.045)) * (n.y > 0.5 && (p.y > 0.1 || p.y < -0.3) ? 0.15 : 1.0);
  float wrap = 0.3 + 0.7 * smoothstep(-0.9, 0.7, n.y);
  vec3 lamps = vec3(0.0);
  if (inside > 0.0) {
    // La pendiente del mapa dice de qué lado está el farol: da volumen a caras, autos y paredes.
    lamps = textureLod(lkLightMap, uv, 0.0).rgb;
    float here = dot(lamps, vec3(0.3, 0.6, 0.1)), s = 2.0 * lkLightRect.z;
    vec2 g = vec2(dot(textureLod(lkLightMap, uv + vec2(s, 0.0), 0.0).rgb, vec3(0.3, 0.6, 0.1)), dot(textureLod(lkLightMap, uv + vec2(0.0, s), 0.0).rgb, vec3(0.3, 0.6, 0.1))) - here;
    lamps *= inside * max(0.12, 1.0 + 1.5 * dot(n.xz, g) / (length(g) + here * 0.12 + 1e-3));
  }
  // Las copas y los pisos altos reciben lo que devuelve la calle, no el cono del farol.
  return (lamps + street * max(0.0, 1.0 - inside)) * wrap * mix(0.26 * (1.0 - smoothstep(12.0, 40.0, p.y)), 1.0, 1.0 - smoothstep(3.5, 10.5, p.y)) + vec3(0.1, 0.13, 0.21) * lkNight * (0.55 + 0.45 * lkPower);
}
// Cuánto queda de algo que tapa al jugador: un cono blando de la cámara al pecho, más ancho en metros cerca del jugador.
float lookKeep(vec3 p, vec3 n) {
  #ifdef NO_REVEAL
    return 1.0;
  #else
    vec3 axis = lkReveal.xyz - cameraPosition, q = p - cameraPosition;
    // Casi todo está más lejos que el jugador: sale acá sin hacer cuentas.
    if (lkReveal.w < 0.5 || dot(q, q) > dot(axis, axis) * 1.3 + 2.0 || p.y < 0.2 || (p.y < 0.4 && n.y > 0.5)) return 1.0;
    float full = length(axis); axis /= full;
    float t = dot(q, axis), near = smoothstep(0.75, 1.15, length(q));
    vec3 off = q - axis * t; off.y *= 0.82;
    float wide = 1.6 * pow(clamp(t / full, 0.02, 1.0), 0.65);
    float hole = (1.0 - smoothstep(0.72, 1.0, length(off) / wide)) * smoothstep(0.8, 1.3, full - t);
    return near * (1.0 - hole);
  #endif
}
void lookWetness(vec3 p, vec3 n, float metal, inout vec3 albedo, inout float rough, inout vec3 viewNormal, vec3 flatNormal) {
  float up = smoothstep(0.3, 0.85, n.y);
  float w = lkWet * (0.22 + 0.78 * up);
  float pud = p.y < 0.4 ? up * lookPuddle(p.xz) : 0.0;
  albedo *= 1.0 - w * 0.5 * rough * (1.0 - metal);
  rough = mix(rough, max(rough * 0.42, 0.05), w * up);
  rough = mix(rough, 0.05, pud);
  viewNormal = normalize(mix(viewNormal, flatNormal, pud * 0.92));
  if (lkRain > 0.02 && up > 0.5 && dot(vViewPosition, vViewPosition) < 900.0) {
    vec3 d = lookDrops(p.xz) * (1.0 - smoothstep(12.0, 30.0, length(vViewPosition)));
    viewNormal = normalize(viewNormal + (viewMatrix * vec4(d.x, 0.0, d.y, 0.0)).xyz * (0.08 + 0.22 * pud));
    albedo += d.z * 0.35;
  }
}`

const SHADOW_PARS = /* glsl */ `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 3 && defined( SHADOWMAP_TYPE_PCF )
uniform vec3 lkShadowTexel;
float lookPcf(sampler2DShadow map, vec3 c, float radius) {
  float phi = interleavedGradientNoise(gl_FragCoord.xy) * PI2;
  float s = 0.0;
  for (int i = 0; i < 10; i++) s += texture(map, vec3(c.xy + vogelDiskSample(i, 10, phi) * radius, c.z));
  return s * 0.1;
}
float lookPcfSoft(sampler2DShadow map, vec3 c, float texel, float wide, float gap) {
  float phi = interleavedGradientNoise(gl_FragCoord.xy + 17.0) * PI2;
  float far = 0.0;
  for (int i = 0; i < 4; i++) far += 1.0 - texture(map, vec3(c.xy + vogelDiskSample(i, 4, phi) * wide, c.z - gap));
  return lookPcf(map, c, mix(texel * 1.3, wide, far * 0.25));
}
float lookInside(vec3 c) { vec2 e = abs(c.xy - 0.5) * 2.0; return c.z >= 1.0 ? 0.0 : 1.0 - smoothstep(0.86, 0.97, max(e.x, e.y)); }
float lookShadow() {
  vec3 a = vDirectionalShadowCoord[0].xyz, b = vDirectionalShadowCoord[1].xyz, c = vDirectionalShadowCoord[2].xyz;
  a.z += directionalLightShadows[0].shadowBias; b.z += directionalLightShadows[1].shadowBias; c.z += directionalLightShadows[2].shadowBias;
  float ka = lookInside(a), kb = lookInside(b), kc = lookInside(c);
  float s = 1.0;
  if (ka < 1.0 && kb < 1.0 && kc > 0.0) s = mix(1.0, lookPcf(directionalShadowMap[2], c, lkShadowTexel.z * 1.6), kc);
  if (ka < 1.0 && kb > 0.0) s = mix(s, lookPcf(directionalShadowMap[1], b, lkShadowTexel.y * 1.6), kb);
  if (ka > 0.0) s = mix(s, lkShade.x > 0.5 ? lookPcfSoft(directionalShadowMap[0], a, lkShadowTexel.x, lkShadowTexel.x * 7.0, 0.012) : lookPcf(directionalShadowMap[0], a, lkShadowTexel.x * 1.6), ka);
  return mix(1.0, s, lkShade.y);
}
#endif`

const DIRECT = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'
const CASCADES = /* glsl */ `
#if defined( LOOK_LIT ) && defined( RE_Direct ) && defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 3 && defined( SHADOWMAP_TYPE_PCF )
	getDirectionalLightInfo( directionalLights[ 0 ], directLight );
	directLight.color *= receiveShadow ? lookShadow() : 1.0;
	RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#elif ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )`

const wetCall = (rough: string, metal: string) => /* glsl */ `
	{
		vec3 lookP = lookWorldPos();
		${rough === 'lookDummy' ? 'float lookDummy = 0.9;' : ''}
		#ifndef LOOK_SECO
		if (lkWet > 0.01) lookWetness(lookP, lookWorldDir(normal), ${metal}, diffuseColor.rgb, ${rough}, normal, nonPerturbedNormal);
		#endif
	}
`
const GLOW = /* glsl */ `
#if defined( RE_IndirectDiffuse ) && defined( LOOK_LIT )
	{
		vec3 lookP = lookWorldPos();
		vec3 lookN = lookWorldDir(geometryNormal);
		irradiance *= 1.0 + lkShade.z * smoothstep(4.0, 32.0, lookP.y) + lkFill * (1.0 - 0.5 * smoothstep(8.0, 60.0, lookP.y)) * (1.0 - 0.6 * max(lookN.y, 0.0));
		vec3 lookE = lookGlow(lookP, lookN);
		irradiance += lookE;
		#if defined( RE_IndirectSpecular )
			radiance += lookE * 0.14 * smoothstep( 0.08, 0.7, material.roughness );
		#endif
	}
#endif
`
const FOG = /* glsl */ `
#ifdef LOOK_LIT
	{
		vec3 lookP = lookWorldPos();
		gl_FragColor.rgb = mix(gl_FragColor.rgb, lookHazeColor(normalize(lookP - cameraPosition), distance(lookP, cameraPosition)), lookHazeAmount(cameraPosition, lookP));
		// El alfa se vuelve cobertura de MSAA (veil.ts). Sin ruido: la oclusión lee una sola muestra de profundidad y lo mostraría como manchas.
		#ifdef NO_REVEAL
			// Contorno de luz del jugador: de noche lo despega del fondo.
			gl_FragColor.rgb += vec3(1.0, 0.8, 0.58) * lkReveal.w * lkNight * (0.05 + 0.15 * lkPower) * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 4.0);
		#endif
		gl_FragColor.a *= lookKeep(lookP, lookWorldDir(normal));
	}
#else
`

type Chunk = keyof typeof THREE.ShaderChunk
const chunks = THREE.ShaderChunk as Record<Chunk, string>
function swap(name: Chunk, from: string, to: string) {
  if (!chunks[name].includes(from)) throw new Error(`three cambió el trozo ${name}`)
  chunks[name] = chunks[name].replace(from, () => to)
}
const before = (name: Chunk, code: string) => { chunks[name] = `${code}\n${chunks[name]}` }
const after = (name: Chunk, code: string) => { chunks[name] = `${chunks[name]}\n${code}` }

// lights_pars_begin también lo usan Phong, Toon y ShadowMaterial: solo se activa donde existe vViewPosition y luz física o Lambert.
before('lights_pars_begin', `#if defined( STANDARD ) || defined( LAMBERT )\n${LIT_PARS}\n#endif`)
after('shadowmap_pars_fragment', `#ifdef LOOK_LIT\n${SHADOW_PARS}\n#endif`)
swap('lights_fragment_begin', DIRECT, CASCADES)
before('lights_physical_fragment', wetCall('roughnessFactor', 'metalnessFactor'))
before('lights_lambert_fragment', wetCall('lookDummy', '0.0'))
after('lights_fragment_maps', GLOW)
chunks.fog_fragment = `${FOG}${chunks.fog_fragment}\n#endif`
