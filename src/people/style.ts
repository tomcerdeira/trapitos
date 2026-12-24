import * as THREE from 'three'

export function hair() {
  const g = new THREE.Group()
  const hair = new THREE.MeshStandardMaterial({ color: '#311b16', roughness: 0.7 })
  const ribbon = new THREE.MeshStandardMaterial({ color: '#b31732' })
  const gold = new THREE.MeshStandardMaterial({ color: '#f3bd60', metalness: 0.6, roughness: 0.3 })
  const bun = new THREE.SphereGeometry(0.067, 20, 12).scale(1, 0.9, 0.95).translate(0, 0.18, -0.073)
  g.add(new THREE.Mesh(bun, hair))
  g.add(new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.009, 8, 24).rotateX(1).translate(0, 0.159, -0.06), ribbon))
  for (const side of [-1, 1]) {
    const hoop = new THREE.TorusGeometry(0.024, 0.003, 6, 20).rotateY(side * 0.65).translate(0.089 * side, 0.022, 0.021)
    g.add(new THREE.Mesh(hoop, gold))
  }
  return g
}

export function rivalCap() {
  const g = new THREE.Group()
  g.matrixAutoUpdate = false
  const cloth = new THREE.MeshStandardMaterial({ color: '#1a2335' })
  const trim = new THREE.MeshStandardMaterial({ color: '#e45e29' })
  const crown = new THREE.SphereGeometry(0.108, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 0.89, 1.18).translate(0, 0.136, 0.018)
  const bill = new THREE.SphereGeometry(0.095, 20, 6).scale(1, 0.07, 0.86).rotateX(-0.1).translate(0, 0.136, -0.105)
  const seam = new THREE.TorusGeometry(0.107, 0.006, 6, 24).rotateX(Math.PI / 2).scale(1, 1, 1.18).translate(0, 0.136, 0.018)
  g.add(new THREE.Mesh(crown, cloth), new THREE.Mesh(bill, cloth), new THREE.Mesh(seam, trim))
  return g
}

export function tattoo(map: THREE.Texture) {
  const canvas = document.createElement('canvas')
  const image = map.image as HTMLImageElement | ImageBitmap
  canvas.width = image.width
  canvas.height = image.height
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(image, 0, 0)
  ctx.scale(canvas.width / 512, canvas.height / 512)
  ctx.fillStyle = 'rgba(18, 37, 43, 0.84)'
  for (const [x, y, size] of [[337, 132, 6], [346, 142, 8], [357, 149, 5]]) {
    ctx.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5
      const r = i % 2 ? size * 0.45 : size
      ctx.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r)
    }
    ctx.fill()
  }
  map.image = canvas
  map.needsUpdate = true
}
