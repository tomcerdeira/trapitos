import * as THREE from 'three'
import { model } from '../../assets'
import { release } from '../../core/device'
import { seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { lados } from './fachada'
import { type Kit, type P2, pintura } from './kit'
import { BRILLO_MAX, conBrillo } from './materiales'
import { BALDOSA, HIERRO, PIZARRA } from './paleta'
import type { Hito } from './sitios'
import { vecinos } from './vecinos'

const GRIS = pintura('#c9c4b8', 1)

const REVOQUE = pintura('#a2957e', 1)
const REMATE = pintura('#b3a68e', 1)
const MANSARDA = pintura('#3c5f50', 0.9)
const LENTE = pintura('#a9bcc0', 0.15, 0.2, '#fff0cc', 9)
const EJE = { x: 0.28, z: 16.52 }
const NOCHE = new THREE.Color('#ffd3a0')
const FOCOS = [[0, 16, 0.07], [31, 12, 0.16], [41, 16, 0.34], [61, 26, 0.75]] as const
const foco = (y: number, ny: number) => (ny > 0.6 ? 0.35 : 1) * FOCOS.reduce((s, [y0, h, f]) => s + (y >= y0 ? f * Math.max(0, 1 - (y - y0) / h) : 0), 0.03)

function faro(k: Kit, seg: number) {
  k.torno('liso', [[1.4, 79.35], [1.4, 81.35]], EJE.x, 0, EJE.z, LENTE, seg)
}

function volumenes(k: Kit) {
  const mansarda = (z0: number, z1: number, y0: number, y1: number, w: number) => k.tramo('liso', -w, w, y0, y1, z0, z1, MANSARDA)
  k.tramo('liso', -14.8, 14.8, 0.1, 31.5, 11, 23.5, REVOQUE); mansarda(11, 20.8, 31.5, 38.5, 14.6); k.tramo('liso', -14.4, 14.4, 38.5, 41.8, 11, 17.4, REVOQUE)
  k.tramo('liso', -14.7, 14.7, 0.1, 50, -4.6, 4.6, REVOQUE).tramo('liso', -14.7, 14.7, 50, 60, 0, 4.6, REVOQUE); mansarda(-4.4, 0, 50, 59.5, 14.6); k.tramo('liso', -14.6, 14.6, 59.5, 60, -4.2, 4.2, REVOQUE)
  k.tramo('liso', -6.8, 6.8, 0.1, 64, -5, 11, REVOQUE)
  k.tramo('liso', -14.8, 14.8, 0.1, 23, -21.6, -11, REVOQUE); mansarda(-20.6, -11, 23, 29.5, 14.6); k.tramo('liso', -14.4, 14.4, 29.5, 31, -17, -11, REVOQUE)
  for (const [y0, y1] of [[0.1, 31], [31, 41], [41, 52]]) k.tramo('liso', -5.2, 5.2, y0, y1, -22, -5, REVOQUE)
  for (const [y0, y1, w] of [[0.1, 31, 5.2], [31, 41, 5.2], [41, 48, 5.6], [48, 61, 5.4]]) k.tramo('liso', -w, w, y0, y1, 11, y0 < 41 ? 23.7 : 22.2, REVOQUE)
  k.torno('liso', [[5.9, 61], [5.7, 65.5], [4.6, 66], [4.3, 69.5], [3.9, 70], [3.8, 72.5], [3.1, 73], [3.1, 76], [2.6, 78], [1.5, 79.35]], EJE.x, 0, EJE.z, REMATE, 14)
    .torno('liso', [[1.5, 81.35], [1.1, 82], [0.12, 83], [0.05, 86.4]], EJE.x, 0, EJE.z, REMATE, 8)
}

/** The photo texture of the model is blue-grey with bright green; the real stone is warm cream and the green is dark and dull. */
const PINTURA = `#include <map_fragment>
  float gris = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
  float verde = smoothstep(0.015, 0.06, diffuseColor.g - max(diffuseColor.r, diffuseColor.b));
  diffuseColor.rgb = mix(mix(vec3(gris), diffuseColor.rgb, 0.2) * vec3(1.1, 0.95, 0.7), mix(vec3(gris), diffuseColor.rgb, 0.6) * vec3(0.8, 0.86, 0.78), verde);`

let piedra: THREE.MeshStandardMaterial | null = null
function iluminar(o: THREE.Mesh) {
  piedra ??= conBrillo((o.material as THREE.MeshStandardMaterial).clone(), 'barolo', (s) => {
    s.fragmentShader = s.fragmentShader.replace('+= vBrillo *', '+= diffuseColor.rgb * vBrillo *').replace('#include <map_fragment>', PINTURA)
  })
  o.updateMatrix()
  const [p, n] = [o.geometry.getAttribute('position'), o.geometry.getAttribute('normal')]
  const [brillo, pasta] = [new Uint16Array(p.count * 4), new Uint8Array(p.count * 4).fill(255)]
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    const f = (foco(v.fromBufferAttribute(p, i).applyMatrix4(o.matrix).y, n.getY(i)) * 65535) / BRILLO_MAX
    brillo.set([NOCHE.r * f, NOCHE.g * f, NOCHE.b * f], i * 4)
  }
  o.geometry.setAttribute('brillo', new THREE.BufferAttribute(brillo, 4, true)).setAttribute('pasta', new THREE.BufferAttribute(pasta, 4, true))
  o.material = piedra
}

export function barolo(city: City): Hito {
  const m = manzanaEn(city, -58.3858, -34.6096)
  const borde = contorno(m).map(([x, z]): P2 => [x - m.cx, z - m.cz])
  const norte = lados(borde).map((l, i) => ({ l, i })).sort((a, b) => a.l.z - b.l.z)[0]
  const [px, giro] = [22, norte.l.giro]
  const pie = { x: norte.l.x + Math.cos(giro) * px - Math.sin(giro) * 23.4, z: norte.l.z - Math.sin(giro) * px - Math.cos(giro) * 23.4 }
  return {
    id: 'barolo', x: m.cx, z: m.cz, giro: 0, radio: 70, manzanas: [m],
    luces: [[-10, 0], [0, 0], [10, 0]].map(([d]) => ({ x: m.cx + norte.l.x + Math.cos(giro) * (px + d) + Math.sin(giro) * 3, z: m.cz + norte.l.z - Math.sin(giro) * (px + d) + Math.cos(giro) * 3, radius: 14, color: '#ffd0a0', power: 1 })),
    lejos(k) {
      k.prisma('liso', borde, 0.1, 19, pintura('#c2b7a4', 1), 'liso', PIZARRA)
      k.en(pie.x, 0, pie.z, giro, () => { const desde = new Map([['liso', k.malla('liso').nv] as const]); volumenes(k); k.bano(desde, NOCHE, (_x, y, _z, ny) => foco(y, ny)); faro(k, 8) })
    },
    *cerca(k) {
      k.piso('tiles', borde, 0.18, BALDOSA)
      yield* vecinos(k, borde, seeded(1923), { fondo: 13, min: 3, max: 6.4, ancho: 11.5, saltar: (i, x) => i === norte.i && Math.abs(x - px) < 20 })
      k.en(norte.l.x, 0, norte.l.z, giro, () => { for (const s of [-1, 1]) k.tramo('plaster', px + (s > 0 ? 15 : -20), px + (s > 0 ? 20 : -15), 0.1, 24, -14, -0.2, GRIS) })
      k.en(pie.x, 0.1, pie.z, giro, () => {
        faro(k, 24)
        for (let i = 0; i < 8; i++) { const [c, s] = [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)]; k.caja('liso', EJE.x + c * 1.42, 80.35, EJE.z + s * 1.42, 0.12, 2, 0.12, HIERRO) }
        for (const y of [79.25, 81.35]) k.torno('liso', [[1.3, y], [1.58, y], [1.58, y + 0.16], [1.3, y + 0.16]], EJE.x, 0, EJE.z, HIERRO, 24)
      })
      yield
    },
    vivo(g) {
      const o = model('barolo').clone()
      o.position.set(pie.x, 0.1, pie.z)
      o.rotation.y = giro + Math.PI
      const compartida = o.getObjectByProperty('isMesh', true) as THREE.Mesh | undefined
      if (compartida) { compartida.geometry = compartida.geometry.clone(); iluminar(compartida); release(compartida.geometry) }
      g.add(o)
      return () => {}
    },
  }
}
