import * as THREE from 'three'
import type { System } from '../core/types'
import type { City } from './city'
import { crearAeroparque } from './terrain/aeroparque'
import { crearRio } from './terrain/agua'
import { crearBarcos } from './terrain/barcos'
import { crearCalles } from './terrain/calles'
import { Casas } from './terrain/casas'
import { crearDiques } from './terrain/diques'
import { crearOrilla } from './terrain/orilla'
import { crearParques } from './terrain/parques'
import { crearTapas, hundir } from './terrain/tapa'
import { crearConurbano, crearSueloCiudad } from './terrain/suelo'
import { crearPlayas } from './terrain/vias'

/** Rails, trains and parked planes: farther away they don't reach a pixel. From the map they fill the yards. */
const VER_DETALLE = 2200
const VER_DESDE_EL_MAPA = 6000
function esferaDe(o: THREE.Mesh): THREE.Sphere {
  if (o instanceof THREE.InstancedMesh) { o.computeBoundingSphere(); return o.boundingSphere! }
  o.geometry.computeBoundingSphere()
  return o.geometry.boundingSphere!
}

/** The world around the city: river, coast, base asphalt and suburbs up to the horizon. */
export function createTerrain(city: City): System {
  const root = new THREE.Group()
  root.name = 'terrain'
  const casas = new Casas(city)
  const aero = crearAeroparque(city)
  const playas = crearPlayas(city)
  const calles = crearCalles(city)
  const detalle = [...aero.detalle, ...playas.detalle].map((o) => ({ o, esfera: esferaDe(o) }))
  root.add(hundir(crearRio()), crearSueloCiudad(city), calles, crearConurbano(), hundir(crearOrilla()), ...crearDiques(city).map(hundir), crearTapas(city), crearParques(city), ...crearBarcos().map(hundir), ...playas.objetos, ...aero.objetos, casas.root)
  root.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false })
  return {
    root,
    update(f) {
      casas.update(f)
      aero.update(f)
      calles.visible = f.altitude > 60
      for (const { o, esfera } of detalle) o.visible = esfera.distanceToPoint(f.camera.position) < (f.altitude > VER_DETALLE ? VER_DESDE_EL_MAPA : VER_DETALLE)
    },
  }
}
