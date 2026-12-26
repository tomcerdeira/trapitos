import * as THREE from 'three'
import type { Baked } from '../people/bake'
import { Batch, type Dress, type Playing } from '../people/batch'
import { attachment } from '../people/cartera'
import type { FolkName } from '../people/clips'
import { dye } from '../people/wardrobe'
import { bucketHat, DECK, flag } from './extras'
import { Soup } from './soup'

const [SKY, WHITE] = ['#74acdf', '#f3f4f2'].map((c) => dye(c, 1))
const PANTS = ['#1c2433', '#2d3b55', '#39424a'].map((c) => dye(c))
const HAIR = ['#150f0c', '#3d2616', '#6a4a2a'].map((c) => dye(c, 0.75))
type Clip = 'hincha' | 'aplaude' | 'asta' | 'festeja'
interface Fan { x: number; z: number; turn: number; tall: number; hat: boolean; dress: Dress; playing: Playing; seconds: number }
const CLIPS: readonly Clip[] = ['hincha', 'asta', 'aplaude', 'hincha', 'festeja', 'hincha', 'aplaude', 'asta', 'hincha']

/** The people on the roof of the champions' bus: the same models as the street. */
export class Hinchada {
  static readonly CAST: readonly FolkName[] = ['m01', 'f12', 'm16']
  readonly root = new THREE.Group()
  private batches: Batch[]
  private fans: Fan[]
  private hats = this.item(bucketHat)
  private flags = this.item(flag)
  private at = new THREE.Matrix4()
  private spot = new THREE.Matrix4()
  private hand = new THREE.Vector3()
  private size = new THREE.Vector3()

  constructor(bakes: readonly Baked[]) {
    this.batches = bakes.map((b) => new Batch(b, 6))
    this.fans = CLIPS.map((clip, i) => {
      const track = bakes[i % bakes.length].tracks.get(clip)!
      const white = i % 4 === 2
      return {
        x: i % 2 ? 0.5 : -0.5, z: 2.9 - i * 0.72, turn: Math.sin(i * 2.1) * 0.9, tall: 0.95 + ((i * 5) % 7) * 0.013, hat: i % 3 !== 1 && !!track.head,
        dress: { shirt: white ? WHITE : SKY, pants: PANTS[(i * 2) % 3], hair: HAIR[(i + (i > 5 ? 1 : 0)) % 3] },
        playing: { track, at: 0, prev: null, prevAt: 0, mix: 0 }, seconds: track.seconds * (0.9 + (i % 4) * 0.07),
      }
    })
    this.root.add(...this.batches.flatMap((b) => b.meshes), this.hats, this.flags)
  }
  private item(build: (s: Soup) => void) {
    const s = new Soup()
    build(s)
    const g = s.build()
    const mesh = new THREE.InstancedMesh(g.setAttribute('color', g.attributes.aCol), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), CLIPS.length * 2)
    mesh.count = 0
    mesh.frustumCulled = false
    mesh.castShadow = true
    return mesh
  }

  begin() { this.hats.count = this.flags.count = 0 }
  ride(bus: THREE.Matrix4, t: number, close: boolean) {
    for (const [i, { x, z, turn, tall, hat, dress, playing, seconds }] of this.fans.entries()) {
      const { near, far } = this.batches[i % this.batches.length]
      playing.at = (t / seconds + i * 0.37) % 1
      this.at.makeRotationY(turn).scale(this.size.setScalar(tall)).setPosition(x, DECK, z).premultiply(bus)
      ;(close ? near : far).add(this.at, playing, dress, 1)
      if (hat) this.put(this.hats, this.spot.multiplyMatrices(this.at, attachment(playing, 'head')))
      if (CLIPS[i] === 'asta') this.put(this.flags, this.spot.extractRotation(bus).setPosition(this.hand.setFromMatrixPosition(this.at.multiply(attachment(playing, 'hands')))))
    }
  }
  private put(mesh: THREE.InstancedMesh, m: THREE.Matrix4) { mesh.setMatrixAt(mesh.count++, m) }
  end() {
    for (const b of this.batches) b.flush()
    for (const m of [this.hats, this.flags]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true }
  }
}
