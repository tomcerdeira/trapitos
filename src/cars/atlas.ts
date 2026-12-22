import * as THREE from 'three'
import { SMALL } from '../core/device'
import type { Cell } from './soup'

const SIZES = [1024, 512, 512, 512, 256, 256, 256]
const SPOTS = [[0, 0], [1024, 0], [1536, 0], [1024, 512], [1536, 512], [1792, 512], [1536, 768]]
type Source = CanvasImageSource & { width: number; height: number }

/** Pinta varias texturas en una sola lámina de 2:1 para que el auto salga en un dibujo. */
export class Atlas {
  private canvas = document.createElement('canvas')
  private g: CanvasRenderingContext2D
  private cells = new Map<unknown, Cell>()
  private pixels: ImageData | null = null
  private readonly k = SMALL ? 0.5 : 1

  constructor() {
    this.canvas.width = 2048 * this.k
    this.canvas.height = 1024 * this.k
    this.g = this.canvas.getContext('2d', { willReadFrequently: true })!
    this.g.fillStyle = '#fff'
    this.g.fillRect(0, 0, this.canvas.width, this.canvas.height)
  }
  /** Hay que pedirlas de la más importante a la menos. */
  cell(image: Source, rubber = false): Cell {
    const known = this.cells.get(image)
    if (known) return known
    const i = this.cells.size
    if (i >= SIZES.length) throw new Error('No entran más texturas en la lámina del auto')
    const [size, [x, y]] = [SIZES[i], SPOTS[i]]
    this.g.drawImage(image, x * this.k, y * this.k, size * this.k, size * this.k)
    if (rubber) for (const [mode, color] of [['saturation', '#808080'], ['multiply', '#6b6b6b']] as const) this.wash(mode, color, x, y, size)
    const c: Cell = [(x + 1) / 2048, (y + 1) / 1024, (size - 2) / 2048, (size - 2) / 1024]
    this.cells.set(image, c)
    return c
  }
  /** Apaga una textura de ruedas que viene pintada de amarillo. */
  private wash(mode: GlobalCompositeOperation, color: string, x: number, y: number, size: number) {
    this.g.globalCompositeOperation = mode
    this.g.fillStyle = color
    this.g.fillRect(x * this.k, y * this.k, size * this.k, size * this.k)
    this.g.globalCompositeOperation = 'source-over'
  }
  /** Color lineal en un punto, para hornear la versión lejana. */
  sample = (u: number, v: number): [number, number, number] => {
    this.pixels ??= this.g.getImageData(0, 0, this.canvas.width, this.canvas.height)
    const { width, height, data } = this.pixels
    const i = (Math.min(height - 1, Math.max(0, Math.floor(v * height))) * width + Math.min(width - 1, Math.max(0, Math.floor(u * width)))) * 4
    return [0, 1, 2].map((k) => (data[i + k] / 255) ** 2.2) as [number, number, number]
  }
  texture(): THREE.CanvasTexture {
    const t = new THREE.CanvasTexture(this.canvas)
    t.flipY = false
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    this.pixels = null
    return t
  }
}
