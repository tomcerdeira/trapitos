import * as THREE from 'three'
import { HAIRS, type Persona, REACH, START, isWoman } from '../persona'
import cleanFace from './cara.webp?url'
import { hairstyle } from './peinados'
import { Features } from './rasgos'
import { type Rig, outward, SIDES } from './rig'

const SMILE = 2
const FRONT = new THREE.Vector3(0, 0, 1)
const BALD = new THREE.BufferGeometry()

let clean: Promise<THREE.Texture> | null = null
export function loadFace(): Promise<THREE.Texture> {
  clean ??= new THREE.TextureLoader().loadAsync(cleanFace).then((t) => {
    t.flipY = false
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    return t
  })
  clean.catch(() => { clean = null })
  return clean
}

interface Meshes {
  head: THREE.SkinnedMesh
  body: THREE.SkinnedMesh
  hair: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>
  /** The head before `Head` changed it. */
  whole: THREE.BufferGeometry
}

/** The look of an account on a trapito that already wears the basic clothes. */
export class Aspecto {
  private persona = START
  private features: Features

  constructor(private meshes: Meshes, face: THREE.Texture, size: number) {
    const { head, body, hair, whole } = meshes
    const bare = (body.material as THREE.MeshStandardMaterial).roughnessMap!
    this.features = new Features(head, body, whole, face, bare, hair.material, size)
    for (const m of [head, body, hair]) (m.material as THREE.Material).needsUpdate = true
  }

  get height(): number { return 1 + 0.09 * this.persona.height / REACH - (isWoman(this.persona) ? 0.06 : 0) }

  wear(p: Persona) {
    this.persona = p
    this.features.wear(p)
    this.meshes.hair.geometry = hairstyle(HAIRS[p.hair], isWoman(p)) ?? BALD
  }

  /** Before `rig.fk`. */
  widen(rig: Rig) {
    const wide = 1 + 0.1 * this.persona.muscle / REACH - (isWoman(this.persona) ? 0.3 : 0)
    for (const side of SIDES) rig.bones[rig.arm[side].a].position.multiplyScalar(wide)
  }

  /** After the pose, so that the arms do not go into a wide body. */
  openArms(rig: Rig) {
    const open = (0.17 * Math.max(0, this.persona.weight) + 0.1 * Math.max(0, this.persona.muscle)) / REACH
    for (const side of SIDES) rig.turn(rig.arm[side].a, FRONT, outward(side) * open)
  }

  smile() {
    const face = this.meshes.head.morphTargetInfluences!
    if (isWoman(this.persona)) face[SMILE] = Math.max(face[SMILE], 0.5)
  }
}
