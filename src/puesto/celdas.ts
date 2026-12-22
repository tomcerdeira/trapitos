/** 2048 sheet: x, y, width and height in pixels, relief (normal) and roughness [mean, variation with lightness]. */
export interface Celda { x: number; y: number; w: number; h: number; relieve: number; aspero: readonly [number, number] }
const c = (x: number, y: number, w: number, h: number, relieve: number, media: number, varia = 0): Celda => ({ x, y, w, h, relieve, aspero: [media, varia] })

export const LAMINA = 2048
export const CELDAS = {
  liso: c(0, 0, 256, 256, 0.5, 1, -0.3),
  pelo: c(256, 0, 256, 256, 0.7, 1),
  pan: c(0, 256, 256, 256, 1.4, 0.8),
  tela: c(256, 256, 256, 256, 1, 1),
  madera: c(512, 0, 512, 512, 2.6, 0.95, 0.1),
  metal: c(1024, 0, 512, 512, 1.4, 0.8, -0.5),
  hollin: c(1536, 0, 512, 512, 1.8, 1, -0.2),
  filete: c(0, 512, 1024, 384, 0.5, 0.45),
  cinta: c(0, 896, 1024, 64, 0.3, 0.5),
  cordon: c(0, 960, 1024, 64, 1.6, 0.85),
  reservado: c(1024, 512, 512, 384, 1, 0.85),
  radio: c(1024, 896, 512, 128, 1.6, 0.5),
  rejilla: c(1536, 512, 512, 512, 3, 0.75),
  menu: c(0, 1024, 384, 512, 0.5, 0.95),
  carro: c(384, 1024, 640, 256, 0.5, 0.45),
  casetera: c(384, 1280, 640, 256, 1.8, 0.5),
  bocina: c(1024, 1024, 256, 256, 2.4, 0.7),
  chorizo: c(1280, 1024, 256, 256, 2, 0.38),
  etiqueta: c(1024, 1280, 256, 256, 0.4, 0.6),
  cubierta: c(1280, 1280, 256, 256, 3.5, 0.9),
  carton: c(1536, 1024, 512, 512, 1.6, 1),
  consola: c(0, 1536, 512, 256, 1.8, 0.45),
  verdura: c(0, 1792, 512, 256, 0.6, 0.9),
  toldo: c(512, 1536, 512, 512, 1.2, 0.9),
  mantel: c(1024, 1536, 512, 512, 1.2, 0.95),
  panel: c(1536, 1536, 512, 512, 0.5, 0.45),
} as const
export type NombreCelda = keyof typeof CELDAS
