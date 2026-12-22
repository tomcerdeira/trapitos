/** Estilos de fachada. El orden es el índice que lee el shader. */
export const STYLE = { chapa: 0, colonial: 1, frances: 2, racional: 3, balconero: 4, vidrio: 5, dock: 6, ph: 7, galpon: 8, muro: 9 } as const
export type StyleId = (typeof STYLE)[keyof typeof STYLE]

/** Capas de la textura de superficies, en el orden en que se empaquetan. */
export const LAYERS = ['plaster', 'worn', 'chapa', 'brick', 'concrete', 'panel', 'tiles', 'grass'] as const
export const LAYER = { plaster: 0, worn: 1, chapa: 2, brick: 3, concrete: 4, panel: 5, tiles: 6, grass: 7 } as const
/** Capas de dibujos a color, después de las superficies: cuatro motivos en cada una. */
export const ART_LAYERS = 3
/** Metros que cubre cada capa antes de repetirse. */
const LAYER_METERS = [4.2, 4.2, 2.1, 1.35, 3.4, 1.6, 1.8, 3]

export const FACE = { front: 0, party: 1, back: 2, roof: 3, trim: 4, yard: 5, prop: 6, leaf: 7, walk: 8 } as const
export const ROOF = { membrana: 0, baldosa: 1, brea: 2, chapa: 3, verde: 4, teja: 5, pizarra: 6, cemento: 7 } as const

export const FLAG = { shop: 1, closed: 2, balconies: 4, office: 8 } as const
/** Ancho y alto máximos de una cortina metálica. */
export const ROLLER = { w: 3.2, h: 3.1 }

interface StyleSpec {
  /** Ventana: ancho y alto máximos, antepecho, profundidad del hueco. */
  w: number; h: number; sill: number; recess: number
  /** Marco: ancho de moldura, flecha del arco, hojas, probabilidad de persiana. */
  surround: number; arch: number; cols: number; blinds: number
  bay: number; ground: number; floor: number
  /** Vuelo de la cornisa superior: también da la sombra analítica de lejos. */
  cornice: number
}
export const SPECS: StyleSpec[] = [
  { w: 1.05, h: 2.05, sill: 0.35, recess: 0.13, surround: 0.1, arch: 0, cols: 2, blinds: 0.1, bay: 2.5, ground: 3.2, floor: 2.9, cornice: 0.2 },
  { w: 1.2, h: 2.55, sill: 0.2, recess: 0.3, surround: 0.17, arch: 0.1, cols: 2, blinds: 0.35, bay: 2.8, ground: 4.5, floor: 4.1, cornice: 0.5 },
  { w: 1.25, h: 2.5, sill: 0.14, recess: 0.32, surround: 0.15, arch: 0, cols: 2, blinds: 0.3, bay: 2.6, ground: 4.6, floor: 3.5, cornice: 0.62 },
  { w: 2.1, h: 1.5, sill: 0.95, recess: 0.2, surround: 0.05, arch: 0, cols: 3, blinds: 0.75, bay: 3, ground: 3.9, floor: 2.9, cornice: 0.12 },
  { w: 2.7, h: 2.2, sill: 0.06, recess: 0.14, surround: 0, arch: 0, cols: 3, blinds: 0.6, bay: 3.4, ground: 4, floor: 2.85, cornice: 0.1 },
  { w: 9, h: 3.2, sill: 0.18, recess: 0.05, surround: 0, arch: 0, cols: 1, blinds: 0, bay: 1.5, ground: 5.2, floor: 3.6, cornice: 0.05 },
  { w: 1.7, h: 2.1, sill: 0.75, recess: 0.36, surround: 0.14, arch: 0.38, cols: 3, blinds: 0, bay: 3.6, ground: 4.4, floor: 3.8, cornice: 0.3 },
  { w: 1.35, h: 1.55, sill: 0.95, recess: 0.2, surround: 0.08, arch: 0, cols: 2, blinds: 0.7, bay: 2.9, ground: 3.5, floor: 3, cornice: 0.15 },
  { w: 3.4, h: 0.9, sill: 3.1, recess: 0.1, surround: 0, arch: 0, cols: 6, blinds: 0, bay: 4.4, ground: 5.4, floor: 4.6, cornice: 0.1 },
  { w: 0, h: 0, sill: 0, recess: 0, surround: 0, arch: 0, cols: 1, blinds: 0, bay: 1000, ground: 3, floor: 3, cornice: 0 },
]

/** Ventana de planta baja en viviendas y vidriera de local: las usan el shader y el kit de rejas y carteles. */
export const HOME = { y: 0.85, h: 1.75 }
export const SHOP = { y: 0.35, h: 2.5 }
/** Dintel de la vidriera según el alto de la planta baja; arriba va el cartel. */
export const shopTop = (ground: number): number => SHOP.y + Math.min(SHOP.h, ground - 1.25)

const f = (v: number) => v.toFixed(3)
const vec4s = (name: string, rows: number[][]) => `const vec4 ${name}[${rows.length}] = vec4[${rows.length}](${rows.map((r) => `vec4(${r.map(f).join(',')})`).join(',')});`
/** Las mismas tablas, para el shader. */
export const STYLE_GLSL = [
  vec4s('WIN_A', SPECS.map((s) => [s.w / 2, s.h, s.sill, s.recess])),
  vec4s('WIN_B', SPECS.map((s) => [s.surround, s.arch, s.cols, s.blinds])),
  `const float CORNICE[${SPECS.length}] = float[${SPECS.length}](${SPECS.map((s) => f(s.cornice)).join(',')});`,
  `const float TILE[${LAYER_METERS.length}] = float[${LAYER_METERS.length}](${LAYER_METERS.map((m) => f(1 / m)).join(',')});`,
  `const vec2 ROLLER = vec2(${f(ROLLER.w / 2)},${f(ROLLER.h)});`,
  `const vec4 HOME = vec4(${[HOME.y, HOME.h, SHOP.y, SHOP.h].map(f).join(',')});`,
].join('\n')
