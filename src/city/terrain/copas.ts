/** Painted treetops with their shadow, for ground seen from the air. `cuantas` 0 to 1, `px` meters per pixel. Needs uSunDir. */
export const COPAS = /* glsl */ `
vec3 copas(vec3 fondo, vec2 p, float cuantas, float px, float grano) {
  for (int i = 0; i < 4; i++) {
    vec2 c = p / 8.5 + vec2(i & 1, i >> 1) * 0.5 + float(i) * 7.3;
    vec2 id = floor(c);
    vec4 az = fract(sin(vec4(dot(id, vec2(12.98, 78.23)), dot(id, vec2(39.34, 11.13)), dot(id, vec2(73.15, 52.23)), dot(id, vec2(9.13, 27.17)))) * 43758.5);
    vec2 l = (c - id - 0.5 - (az.xy - 0.5) * 0.5) * 8.5;
    float r = (2.2 + 2.2 * az.z) * step(az.w, cuantas);
    fondo *= 1.0 - 0.62 * (1.0 - smoothstep(r - 0.6, r + 0.6 + px, length(l + uSunDir.xz * 4.0))) * step(0.1, r);
    float copa = (1.0 - smoothstep(r - 0.4 - px * 0.5, r + 0.2 + px * 0.5, length(l) + (grano - 0.5) * 2.0)) * step(0.1, r);
    float lado = 0.75 + 0.45 * dot(l / max(r, 0.1), normalize(uSunDir.xz + 0.001));
    vec3 hoja = az.y > 0.95 ? vec3(0.2, 0.13, 0.3) : mix(vec3(0.05, 0.085, 0.025), vec3(0.1, 0.13, 0.04), az.x);
    fondo = mix(fondo, hoja * lado, copa);
  }
  return fondo;
}
`
/** Declares a shared uniform only when the global look patch has not done it yet. */
export const declarar = (fuente: string, tipo: string, nombre: string): string => (fuente.includes(`uniform ${tipo} ${nombre}`) ? '' : `uniform ${tipo} ${nombre};\n`)
