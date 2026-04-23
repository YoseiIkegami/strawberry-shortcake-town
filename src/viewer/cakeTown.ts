import * as THREE from 'three'
import { SCALE } from '../scaleConstants.ts'
import { groundMat, cobbleMat, roadMat, randomWallMat, randomRoofMat, randomSignTex, woodMat, metalMat, fabricMat } from '../textureLoader.ts'

export interface CakeTownHandle {
  root: THREE.Group
  update: (elapsedSec: number) => void
  dispose: () => void
}

const sponge = 0xf6e6a4
const caramel = 0xc9956b

const BUILDING_COLORS = [
  0xf5e6c8, // cream
  0xffccdd, // vivid pink
  0xc8e4ff, // sky blue
  0xd4efd4, // mint
  0xfff5cc, // butter
  0xffccaa, // salmon
]

const SHOP_NAMES = ['BAKERY', 'CAFE', 'BERRY\nSHOP', 'PATISSERIE', 'CREAM\nHOUSE', 'JAM\nSTORE', 'SHORTCAKE']
const SIGN_BG_COLORS = ['#FFE8D6', '#D4EFD4', '#FFD0E8', '#FFF0C8']
const SIGN_TEXT_COLORS = ['#8B2020', '#2A5A2A', '#8B2060', '#8B6020']
const BUILDING_TYPES = ['standard', 'wide', 'narrow', 'stepped', 'corner'] as const
type BuildingType = (typeof BUILDING_TYPES)[number]
type BuildingSpec = {
  x: number
  z: number
  floors: number
  ry: number
  type: BuildingType
}
const BUILDING_LAYOUT: BuildingSpec[] = [
  { x: 0.8, z: -2.2, floors: 3, ry: 0.1, type: 'narrow' },
  { x: 1.9, z: -1.8, floors: 2, ry: -0.15, type: 'standard' },
  { x: 0.2, z: -3.0, floors: 1, ry: 0.05, type: 'wide' },
  { x: 2.5, z: -2.8, floors: 2, ry: 0.2, type: 'standard' },
  { x: 3.0, z: -0.5, floors: 3, ry: -0.1, type: 'narrow' },
  { x: 3.5, z: 0.8, floors: 1, ry: 0.3, type: 'wide' },
  { x: 2.8, z: 1.8, floors: 2, ry: -0.2, type: 'stepped' },
  { x: 1.0, z: 2.8, floors: 2, ry: 0.1, type: 'standard' },
  { x: -0.5, z: 3.2, floors: 1, ry: -0.1, type: 'wide' },
  { x: -1.5, z: 2.5, floors: 3, ry: 0.2, type: 'narrow' },
  { x: -2.8, z: 0.5, floors: 2, ry: -0.15, type: 'standard' },
  { x: -3.2, z: -0.8, floors: 1, ry: 0.1, type: 'corner' },
  { x: -2.2, z: -2.0, floors: 3, ry: -0.05, type: 'narrow' },
  { x: 1.5, z: 0.5, floors: 1, ry: 0.3, type: 'wide' },
  { x: -1.0, z: -1.5, floors: 1, ry: -0.2, type: 'wide' },
]
const TREE_POSITIONS: Array<[number, number]> = [
  [2.0, -3.8],
  [-1.8, -3.5],
  [4.0, -1.0],
  [4.0, 1.5],
  [2.0, 3.8],
  [-0.5, 4.0],
  [-3.5, 1.5],
  [-4.0, -1.5],
  [-3.0, -3.0],
]
const ROAD_ZONES = [
  { axis: 'x' as const, position: 0, width: 1.0, length: 20 },
  { axis: 'z' as const, position: 0, width: 1.0, length: 20 },
]

function mulberry32(seed: number): () => number {
  let t = seed >>> 0
  return () => {
    t += 0x6d2b79f5
    let x = Math.imul(t ^ (t >>> 15), 1 | t)
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

function makeShadowedMesh<TGeo extends THREE.BufferGeometry, TMat extends THREE.Material>(
  geo: TGeo,
  mat: TMat,
): THREE.Mesh<TGeo, TMat> {
  const m = new THREE.Mesh(geo, mat)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

const tl = new THREE.TextureLoader()

function resolveAssetPath(path: string): string {
  const rel = path.startsWith('/') ? path.slice(1) : path
  return `${import.meta.env.BASE_URL}${rel}`
}

function cakeTex(path: string, repeatX = 1, repeatY = 1): THREE.Texture {
  const t = tl.load(resolveAssetPath(path))
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(repeatX, repeatY)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function cakeMaterial(color: number, emissiveBoost = 0.08): THREE.MeshStandardMaterial {
  void emissiveBoost
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.75,
    metalness: 0.0,
    emissive: new THREE.Color(color),
    emissiveIntensity: 0.04,
  })
}

function createStrawberry(seedRand: () => number): THREE.Group {
  const g = new THREE.Group()
  const body = makeShadowedMesh(
    new THREE.SphereGeometry(SCALE.BERRY_RADIUS, 12, 10),
    new THREE.MeshStandardMaterial({
      color: 0xdd2244,
      roughness: 0.2,
      metalness: 0.05,
      envMapIntensity: 1.0,
    }),
  )
  body.name = 'berryBody'
  body.scale.set(1.0, 1.25, 1.0)
  g.add(body)

  const seedMat = new THREE.MeshStandardMaterial({ color: 0xffdd60, roughness: 0.7, metalness: 0.0 })
  const seedGeo = new THREE.SphereGeometry(SCALE.BERRY_RADIUS * 0.08, 4, 4)
  for (let i = 0; i < 18; i += 1) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / 18) * 0.9
    const theta = Math.PI * (1 + Math.sqrt(5)) * i
    const s = makeShadowedMesh(seedGeo, seedMat)
    s.position.set(
      Math.sin(phi) * Math.cos(theta) * (SCALE.BERRY_RADIUS * 1.02),
      Math.cos(phi) * (SCALE.BERRY_RADIUS * 1.22) - SCALE.BERRY_RADIUS * 0.09,
      Math.sin(phi) * Math.sin(theta) * (SCALE.BERRY_RADIUS * 1.02),
    )
    g.add(s)
  }

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2e8b3a, roughness: 0.8, metalness: 0.0 })
  for (let i = 0; i < 5; i += 1) {
    const leaf = makeShadowedMesh(new THREE.ConeGeometry(SCALE.BERRY_RADIUS * 0.36, SCALE.BERRY_RADIUS * 0.9, 4), leafMat)
    leaf.name = 'berryLeaf'
    leaf.position.y = SCALE.BERRY_RADIUS * 1.28
    leaf.rotation.z = 0.55
    leaf.rotation.y = (i / 5) * Math.PI * 2
    leaf.position.x = Math.sin(leaf.rotation.y) * (SCALE.BERRY_RADIUS * 0.36)
    leaf.position.z = Math.cos(leaf.rotation.y) * (SCALE.BERRY_RADIUS * 0.36)
    g.add(leaf)
  }

  const stem = makeShadowedMesh(
    new THREE.CylinderGeometry(SCALE.BERRY_RADIUS * 0.09, SCALE.BERRY_RADIUS * 0.09, SCALE.BERRY_RADIUS * 0.54, 4),
    new THREE.MeshStandardMaterial({ color: 0x2e8b3a, roughness: 0.8, metalness: 0.0 }),
  )
  stem.name = 'berryStem'
  stem.position.y = SCALE.BERRY_RADIUS * 1.64
  g.add(stem)

  g.rotation.z = (seedRand() - 0.5) * 0.2
  const scale = SCALE.BERRY_SCALE_MIN + seedRand() * (SCALE.BERRY_SCALE_MAX - SCALE.BERRY_SCALE_MIN)
  g.scale.setScalar(scale)
  g.userData.bobOffset = seedRand() * Math.PI * 2

  return g
}

function addBuildingDetails(
  root: THREE.Group,
  town: THREE.Group,
  building: THREE.Group,
  bx: number,
  bz: number,
  height: number,
  rand: () => number,
): void {
  // 1) potted plant near entrance
  if (rand() < 0.6) {
    const pot = makeShadowedMesh(
      new THREE.CylinderGeometry(0.07, 0.09, 0.12, 6),
      new THREE.MeshStandardMaterial({ color: 0xc9956b, roughness: 0.9, metalness: 0.0 }),
    )
    pot.position.set(bx + 0.35 * (rand() - 0.5) * 2, 0.06, bz + 0.35 * (rand() - 0.5) * 2)

    const plant = makeShadowedMesh(
      new THREE.SphereGeometry(0.1, 6, 6),
      new THREE.MeshStandardMaterial({
        color: 0x4caf6a,
        roughness: 0.9,
        emissive: 0x2a6a3a,
        emissiveIntensity: 0.05,
      }),
    )
    plant.position.y = 0.15
    pot.add(plant)
    root.add(pot)
  }

  // 1.5) mailbox / parcel / cloth awning for narrative feel
  if (rand() < 0.55) {
    const mailbox = makeShadowedMesh(
      new THREE.BoxGeometry(0.1, 0.12, 0.08),
      metalMat(),
    )
    mailbox.position.set(bx + 0.36, 0.12, bz + 0.1)
    mailbox.rotation.y = rand() * 0.2
    root.add(mailbox)
  }
  if (rand() < 0.5) {
    const parcel = makeShadowedMesh(
      new THREE.BoxGeometry(0.12, 0.09, 0.1),
      woodMat(),
    )
    parcel.position.set(bx - 0.24, 0.045, bz + 0.26)
    parcel.rotation.y = rand() * 0.4
    root.add(parcel)
  }
  if (rand() < 0.35) {
    const awning = makeShadowedMesh(new THREE.BoxGeometry(0.34, 0.02, 0.18), fabricMat())
    awning.position.set(bx, height * 0.42, bz + 0.44)
    awning.rotation.x = -0.26
    root.add(awning)
  }

  // 2) clothesline
  const hasNeighbor = town.children.some((c) => c !== building && c.position.distanceTo(building.position) < 1.8)
  if (hasNeighbor && rand() < 0.4) {
    const ropeStart = new THREE.Vector3(bx, height * 0.7, bz)
    const ropeEnd = new THREE.Vector3(bx + (rand() - 0.5) * 3, height * 0.7, bz + (rand() - 0.5) * 3)
    const ropeCurve = new THREE.CatmullRomCurve3([
      ropeStart,
      new THREE.Vector3((ropeStart.x + ropeEnd.x) / 2, height * 0.65, (ropeStart.z + ropeEnd.z) / 2),
      ropeEnd,
    ])
    const rope = makeShadowedMesh(
      new THREE.TubeGeometry(ropeCurve, 8, 0.008, 4, false),
      new THREE.MeshStandardMaterial({ color: 0xc8a880, roughness: 0.9, metalness: 0.0 }),
    )
    root.add(rope)

    const count = 2 + Math.floor(rand() * 2)
    const clothColors = [0xffffff, 0xffccdd, 0xccddff]
    for (let i = 0; i < count; i += 1) {
      const u = (i + 1) / (count + 1)
      const pos = ropeCurve.getPoint(u)
      const cloth = makeShadowedMesh(
        new THREE.BoxGeometry(0.15, 0.2, 0.01),
        new THREE.MeshStandardMaterial({
          color: clothColors[Math.floor(rand() * clothColors.length)] ?? 0xffffff,
          roughness: 0.9,
          metalness: 0.0,
          side: THREE.DoubleSide,
        }),
      )
      cloth.position.copy(pos)
      cloth.position.y -= 0.12
      cloth.rotation.z = (rand() - 0.5) * 0.3
      root.add(cloth)
    }
  }

  // 3) bench near center
  const distFromCenter = Math.sqrt(bx * bx + bz * bz)
  if (distFromCenter < 3.5 && rand() < 0.4) {
    const bench = new THREE.Group()
    bench.name = 'bench'
    const seat = makeShadowedMesh(
      new THREE.BoxGeometry(0.4, 0.04, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xc9956b, roughness: 0.85, metalness: 0.0 }),
    )
    seat.position.y = 0.18
    bench.add(seat)
    const legMat = new THREE.MeshStandardMaterial({ color: 0xa07850, roughness: 0.85, metalness: 0.0 })
    for (const lx of [-0.15, 0.15]) {
      const leg = makeShadowedMesh(new THREE.BoxGeometry(0.04, 0.18, 0.18), legMat)
      leg.position.set(lx, 0.09, 0)
      bench.add(leg)
    }
    bench.position.set(bx + 0.5, 0, bz)
    bench.rotation.y = Math.atan2(bz, bx)
    root.add(bench)
  }
}

function createSignboard(text: string, width: number, height: number, bgColor: string, textColor: string, signTex?: THREE.Texture): THREE.Mesh {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return makeShadowedMesh(
      new THREE.BoxGeometry(width, height, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x8b6040, roughness: 0.9, metalness: 0.0 }),
    )
  }

  ctx.fillStyle = bgColor
  ctx.fillRect(0, 0, 256, 128)
  ctx.strokeStyle = textColor
  ctx.lineWidth = 6
  ctx.strokeRect(4, 4, 248, 120)
  ctx.fillStyle = textColor
  ctx.font = 'bold 36px monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const lines = text.split('\n')
  lines.forEach((line, i) => {
    ctx.fillText(line, 128, 64 + (i - (lines.length - 1) / 2) * 44)
  })

  const canvasTex = new THREE.CanvasTexture(canvas)
  canvasTex.needsUpdate = true
  const edge = new THREE.MeshStandardMaterial({ color: 0x8b6040, roughness: 0.9, metalness: 0.0 })
  const front = new THREE.MeshStandardMaterial({ map: signTex ?? canvasTex, roughness: 0.8, metalness: 0.0 })
  const sign = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.03), [edge, edge, edge, edge, front, edge])
  sign.castShadow = true
  sign.receiveShadow = true
  return sign
}

function addUtilityPole(root: THREE.Group, x: number, z: number, height: number): THREE.Vector3 {
  const group = new THREE.Group()
  group.userData.isPole = true
  const pole = makeShadowedMesh(
    new THREE.CylinderGeometry(SCALE.POLE_R, SCALE.POLE_R * 1.2, SCALE.POLE_H, 6),
    new THREE.MeshStandardMaterial({ color: 0x8b7355, roughness: 0.9, metalness: 0.0 }),
  )
  pole.position.y = SCALE.POLE_H / 2
  group.add(pole)
  group.rotation.set(0, 0, 0)
  group.position.set(x, 0, z)
  root.add(group)
  void height
  return new THREE.Vector3(x, SCALE.POLE_H * 0.9, z)
}

function addWire(root: THREE.Group, pointA: THREE.Vector3, pointB: THREE.Vector3): void {
  const mid = pointA.clone().lerp(pointB, 0.5)
  mid.y -= 0.3
  const curve = new THREE.CatmullRomCurve3([pointA, mid, pointB])
  const wire = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 12, 0.012, 4, false),
    new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.9, metalness: 0.0 }),
  )
  wire.castShadow = false
  wire.receiveShadow = false
  root.add(wire)
}

function addWindowsAndDoor(
  g: THREE.Group,
  w: number,
  d: number,
  floors: number,
  floorH: number,
  rand: () => number,
): void {
  const faces = [
    { axis: 'z' as const, sign: 1, rotY: 0 },
    { axis: 'z' as const, sign: -1, rotY: Math.PI },
    { axis: 'x' as const, sign: 1, rotY: -Math.PI / 2 },
    { axis: 'x' as const, sign: -1, rotY: Math.PI / 2 },
  ]
  const windowCols = 2
  const windowRows = Math.max(1, floors)

  for (const face of faces) {
    for (let col = 0; col < windowCols; col += 1) {
      for (let row = 0; row < windowRows; row += 1) {
        const win = makeShadowedMesh(
          new THREE.BoxGeometry(0.14, 0.16, 0.02),
          new THREE.MeshStandardMaterial({
            color: 0xfff5cc,
            emissive: new THREE.Color(0xffe080),
            emissiveIntensity: 0,
            roughness: 0.3,
            metalness: 0.0,
          }),
        )
        win.name = 'windowLight'
        win.userData.phase = rand() * Math.PI * 2
        win.userData.speed = 0.3 + rand() * 0.4

        const offset = (col - (windowCols - 1) / 2) * 0.28
        const yPos = 0.22 + row * floorH
        if (face.axis === 'z') {
          win.position.set(offset, yPos, face.sign * (d / 2 + 0.011))
        } else {
          win.position.set(face.sign * (w / 2 + 0.011), yPos, offset)
          win.rotation.y = face.rotY
        }
        g.add(win)
      }
    }
  }

  const door = makeShadowedMesh(
    new THREE.BoxGeometry(0.2, 0.3, 0.02),
    new THREE.MeshStandardMaterial({
      color: caramel,
      roughness: 0.55,
      metalness: 0.0,
      emissive: new THREE.Color(caramel).multiplyScalar(0.06),
    }),
  )
  door.position.set(0, 0.15, d / 2 + 0.01)
  g.add(door)
}

function addRoofDecoration(g: THREE.Group, h: number, rand: () => number): void {
  if (rand() >= 0.5) {
    return
  }
  const y = h + 0.16
  const kind = Math.floor(rand() * 3)
  if (kind === 0) {
    const pot = makeShadowedMesh(
      new THREE.CylinderGeometry(0.07, 0.1, 0.1, 10),
      new THREE.MeshStandardMaterial({ color: 0x4caf6a, roughness: 0.55, metalness: 0.0 }),
    )
    pot.position.set((rand() - 0.5) * 0.25, y, (rand() - 0.5) * 0.25)
    g.add(pot)
    return
  }
  if (kind === 1) {
    const pole = makeShadowedMesh(
      new THREE.BoxGeometry(0.5, 0.01, 0.01),
      new THREE.MeshStandardMaterial({ color: 0xc9956b, roughness: 0.6, metalness: 0.0 }),
    )
    pole.position.set(0, y, 0)
    pole.rotation.y = rand() * Math.PI
    g.add(pole)
    return
  }
  const sign = makeShadowedMesh(
    new THREE.BoxGeometry(0.3, 0.15, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xff8080, roughness: 0.5, metalness: 0.0 }),
  )
  sign.position.set(0, y + 0.08, 0)
  sign.rotation.y = rand() * Math.PI
  g.add(sign)
}

function addSilhouetteTrim(g: THREE.Group, w: number, d: number, h: number): void {
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x5f4d41, roughness: 0.55, metalness: 0.08 })
  const x1 = -w / 2
  const x2 = w / 2
  const z1 = -d / 2
  const z2 = d / 2
  const y = h + 0.02
  const trims: Array<[THREE.Vector3, THREE.Vector3]> = [
    [new THREE.Vector3(x1, y, z1), new THREE.Vector3(x2, y, z1)],
    [new THREE.Vector3(x1, y, z2), new THREE.Vector3(x2, y, z2)],
    [new THREE.Vector3(x1, y, z1), new THREE.Vector3(x1, y, z2)],
    [new THREE.Vector3(x2, y, z1), new THREE.Vector3(x2, y, z2)],
  ]
  for (const [a, b] of trims) {
    const delta = b.clone().sub(a)
    const len = delta.length()
    const tube = makeShadowedMesh(new THREE.CylinderGeometry(0.012, 0.012, len, 6), trimMat)
    tube.position.copy(a).add(delta.multiplyScalar(0.5))
    tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())
    g.add(tube)
  }
}

function sampleBuildingFootprint(seed: number, type: BuildingType, floorsOverride?: number): { bw: number; bd: number } {
  const rand = mulberry32(seed * 137 + 17)
  const floors = floorsOverride ?? 2
  if (type === 'wide') {
    return { bw: 1.8, bd: Math.max(0.9, 0.8 + floors * 0.04) }
  }
  if (type === 'narrow') {
    return { bw: 0.65, bd: 0.65 }
  }
  if (type === 'stepped') {
    return { bw: 1.2, bd: 1.2 }
  }
  if (type === 'corner') {
    return { bw: 1.25, bd: 1.25 }
  }
  return { bw: 0.8 + rand() * 0.4, bd: 0.8 + rand() * 0.4 + floors * 0.03 }
}

function isOnRoad(x: number, z: number, buildingW: number, buildingD: number): boolean {
  const hw = buildingW / 2 + 0.3
  const hd = buildingD / 2 + 0.3
  for (const road of ROAD_ZONES) {
    if (road.axis === 'x') {
      if (Math.abs(z - road.position) < road.width / 2 + hd) {
        return true
      }
    } else {
      if (Math.abs(x - road.position) < road.width / 2 + hw) {
        return true
      }
    }
  }
  return false
}

function createStreetLamp(x: number, z: number): THREE.Group {
  const group = new THREE.Group()
  group.name = 'streetLamp'

  const pole = makeShadowedMesh(
    new THREE.CylinderGeometry(0.04, 0.05, 1.4, 6),
    new THREE.MeshStandardMaterial({ color: 0xc9956b, roughness: 0.7, metalness: 0.0 }),
  )
  pole.position.y = 0.7
  group.add(pole)

  const shade = makeShadowedMesh(
    new THREE.SphereGeometry(0.12, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.6),
    new THREE.MeshStandardMaterial({ color: 0xfff8dc, roughness: 0.5, metalness: 0.0 }),
  )
  shade.position.y = 1.45
  shade.rotation.x = Math.PI
  group.add(shade)

  const lampLight = new THREE.PointLight(0xffb060, 0, 3.0)
  lampLight.position.y = 1.35
  lampLight.castShadow = false
  lampLight.name = 'lampLight'
  group.add(lampLight)

  const bulb = makeShadowedMesh(
    new THREE.SphereGeometry(0.05, 6, 6),
    new THREE.MeshStandardMaterial({
      color: 0xffe080,
      emissive: 0xffe080,
      emissiveIntensity: 0,
      roughness: 0.35,
      metalness: 0.0,
    }),
  )
  bulb.position.y = 1.35
  bulb.name = 'lampBulb'
  group.add(bulb)

  group.position.set(x, 0, z)
  return group
}

function cakeHouse(ix: number, iz: number, seed: number, colorIndex: number, type: BuildingType, floorsOverride?: number): THREE.Group {
  const g = new THREE.Group()
  g.name = 'building'
  const rand = mulberry32(seed * 137 + 17)
  let w = SCALE.FLOOR_W_MIN + rand() * (SCALE.FLOOR_W_MAX - SCALE.FLOOR_W_MIN)
  let d = SCALE.FLOOR_W_MIN + rand() * (SCALE.FLOOR_W_MAX - SCALE.FLOOR_W_MIN)
  let floors = 1 + Math.floor(rand() * 3)
  if (floorsOverride !== undefined) {
    floors = Math.max(1, Math.floor(floorsOverride))
  }
  let floorH = SCALE.FLOOR_H
  let h = floors * floorH
  const baseColor = BUILDING_COLORS[colorIndex % BUILDING_COLORS.length] ?? sponge
  const isOld = rand() < 0.3
  const bodyColor = isOld ? new THREE.Color(baseColor).multiplyScalar(0.85).getHex() : baseColor

  if (type === 'wide') {
    w = 1.8
    d = 0.9
    floors = 1
    if (floorsOverride !== undefined) {
      floors = Math.max(1, Math.floor(floorsOverride))
    }
    floorH = 0.6
    h = floorH
    const body = makeShadowedMesh(
      new THREE.BoxGeometry(w, h, d),
      randomWallMat(colorIndex),
    )
    body.position.y = h / 2
    g.add(body)
    const eave = makeShadowedMesh(
      new THREE.BoxGeometry(w + 0.2, 0.04, d + 0.15),
      randomRoofMat(colorIndex),
    )
    eave.position.y = h
    g.add(eave)
  } else if (type === 'narrow') {
    w = 0.65
    d = 0.65
    floors = floorsOverride !== undefined ? Math.max(1, Math.floor(floorsOverride)) : 3 + Math.floor(rand() * 2)
    floorH = SCALE.FLOOR_H * 0.85
    h = floors * floorH
    for (let f = 0; f < floors; f += 1) {
      const fw = Math.max(0.48, w - f * 0.03)
      const fd = Math.max(0.48, d - f * 0.03)
      const floor = makeShadowedMesh(
        new THREE.BoxGeometry(fw, floorH, fd),
        randomWallMat(colorIndex + f),
      )
      floor.position.y = f * floorH + floorH / 2
      g.add(floor)
    }
  } else if (type === 'stepped') {
    const steps: Array<[number, number]> = [
      [1.2, 0.6],
      [0.85, 0.55],
      [0.5, 0.5],
    ]
    w = 1.2
    d = 1.2
    floors = floorsOverride !== undefined ? Math.max(1, Math.floor(floorsOverride)) : steps.length
    floorH = 0.6
    h = 0
    steps.forEach(([sw, sh], i) => {
      const step = makeShadowedMesh(
        new THREE.BoxGeometry(sw, sh, sw),
        randomWallMat(colorIndex + i),
      )
      step.position.y = i * 0.6 + sh / 2 + (i > 0 ? 0.05 : 0)
      h = Math.max(h, step.position.y + sh / 2)
      g.add(step)
    })
  } else if (type === 'corner') {
    const wingHeights = [0.9 + rand() * 0.4, 0.9 + rand() * 0.4]
    w = 1.25
    d = 1.25
    floors = floorsOverride !== undefined ? Math.max(1, Math.floor(floorsOverride)) : 2
    floorH = SCALE.FLOOR_H * 0.85
    h = 0
    ;[
      [0.9, 0, 0],
      [0, 0, 0.9],
    ].forEach(([ox, _oy, oz], idx) => {
      const wh = wingHeights[idx] ?? 1.0
      const wing = makeShadowedMesh(
        new THREE.BoxGeometry(0.8, wh, 0.8),
        randomWallMat(colorIndex + idx),
      )
      wing.position.set(ox * 0.5, wh / 2, oz * 0.5)
      h = Math.max(h, wh)
      g.add(wing)
    })
  } else {
    for (let f = 0; f < floors; f += 1) {
      const fw = Math.max(0.5, w - f * 0.05)
      const fd = Math.max(0.5, d - f * 0.05)
      const floorColor = BUILDING_COLORS[(colorIndex + f) % BUILDING_COLORS.length] ?? bodyColor
      const floorMesh = makeShadowedMesh(
        new THREE.BoxGeometry(fw, floorH, fd),
        isOld
          ? cakeMaterial(new THREE.Color(floorColor).multiplyScalar(0.9).getHex(), 0.06)
          : randomWallMat(colorIndex + f),
      )
      floorMesh.position.y = f * floorH + floorH / 2
      g.add(floorMesh)

      if (f > 0) {
        const ledge = makeShadowedMesh(
          new THREE.BoxGeometry(fw + 0.1, 0.04, fd + 0.1),
          new THREE.MeshStandardMaterial({ color: 0xe8d0b0, roughness: 0.9, metalness: 0.0 }),
        )
        ledge.position.y = f * floorH
        g.add(ledge)
      }

      if (f >= 1 && rand() < 0.5) {
        const pot = makeShadowedMesh(
          new THREE.CylinderGeometry(0.05, 0.06, 0.08, 5),
          new THREE.MeshStandardMaterial({ color: 0xc9956b, roughness: 0.9, metalness: 0.0 }),
        )
        pot.position.set((rand() - 0.5) * fw * 0.6, f * floorH + 0.06, fd / 2 + 0.02)
        const leaf = makeShadowedMesh(
          new THREE.SphereGeometry(0.07, 5, 5),
          new THREE.MeshStandardMaterial({ color: 0x4caf6a, roughness: 0.9, metalness: 0.0 }),
        )
        leaf.position.y = 0.1
        pot.add(leaf)
        g.add(pot)
      }
    }
  }

  addWindowsAndDoor(g, w, d, floors, floorH, rand)
  addSilhouetteTrim(g, w, d, h)

  const roofTop = h + 0.04
  const roof = makeShadowedMesh(
    new THREE.BoxGeometry(Math.max(0.55, w - (floors - 1) * 0.05) + 0.08, 0.12, Math.max(0.55, d - (floors - 1) * 0.05) + 0.08),
    randomRoofMat(colorIndex),
  )
  roof.position.set(0, roofTop, 0)
  g.add(roof)

  if (rand() < 0.6) {
    const unit = makeShadowedMesh(
      new THREE.BoxGeometry(0.2, 0.15, 0.15),
      new THREE.MeshStandardMaterial({ color: 0xd0d0d0, roughness: 0.7, metalness: 0.0 }),
    )
    unit.position.set((rand() - 0.5) * w * 0.5, h + 0.12, (rand() - 0.5) * d * 0.5)
    g.add(unit)
  }

  addRoofDecoration(g, h, rand)

  const s = createStrawberry(rand)
  s.position.set(w * 0.2, h + 0.24, 0)
  s.name = 'berry'
  s.userData.spin = 0.45 + rand() * 0.45
  s.userData.seedOffset = rand() * Math.PI * 2
  s.userData.baseRotY = s.rotation.y
  g.add(s)

  const stone = makeShadowedMesh(
    new THREE.BoxGeometry(w + 0.3, 0.04, d + 0.3),
    new THREE.MeshStandardMaterial({
      color: 0xd0c0a0,
      roughness: 0.95,
      metalness: 0.0,
    }),
  )
  stone.position.set(0, 0.01, 0)
  g.add(stone)

  g.position.set(ix * 0.98, 0, iz * 0.98)
  g.rotation.y = (rand() - 0.5) * 0.18
  if (isOld) {
    g.rotation.z = (rand() - 0.5) * 0.04
  }
  g.userData.height = h
  g.userData.width = w
  g.userData.depth = d
  g.userData.floors = floors
  g.userData.type = type
  return g
}

function createTree(x: number, z: number, scale = 1.0): THREE.Group {
  const g = new THREE.Group()
  g.name = 'tree'
  const trunk = makeShadowedMesh(
    new THREE.CylinderGeometry(0.06, 0.09, 0.5, 6),
    new THREE.MeshStandardMaterial({ color: 0xa07850, roughness: 0.9, metalness: 0.0 }),
  )
  trunk.position.y = 0.25
  g.add(trunk)
  const leafColors = [0x5caf6a, 0x4a9e58, 0x6abf78]
  ;[0.28, 0.22, 0.18].forEach((r, i) => {
    const leaf = makeShadowedMesh(
      new THREE.SphereGeometry(r, 7, 6),
      new THREE.MeshStandardMaterial({ color: leafColors[i] ?? 0x5caf6a, roughness: 0.85, metalness: 0.0 }),
    )
    leaf.position.y = 0.5 + i * 0.15
    g.add(leaf)
  })
  g.position.set(x, 0, z)
  g.scale.setScalar(scale)
  return g
}

function createStreetCrate(x: number, z: number, rotY: number): THREE.Group {
  const g = new THREE.Group()
  g.name = 'streetProp'
  const base = makeShadowedMesh(
    new THREE.BoxGeometry(0.28, 0.18, 0.24),
    new THREE.MeshStandardMaterial({ color: 0xa8805a, roughness: 0.85, metalness: 0.0 }),
  )
  base.position.y = 0.09
  g.add(base)
  const top = makeShadowedMesh(
    new THREE.BoxGeometry(0.24, 0.04, 0.2),
    new THREE.MeshStandardMaterial({ color: 0xc7a27e, roughness: 0.8, metalness: 0.0 }),
  )
  top.position.y = 0.2
  g.add(top)
  g.position.set(x, 0, z)
  g.rotation.y = rotY
  return g
}

function createStreetLampPost(x: number, z: number, rotY: number): THREE.Group {
  const g = new THREE.Group()
  g.name = 'streetProp'
  const post = makeShadowedMesh(new THREE.CylinderGeometry(0.035, 0.04, 0.7, 6), metalMat())
  post.position.y = 0.35
  g.add(post)
  const cap = makeShadowedMesh(new THREE.SphereGeometry(0.055, 6, 6), new THREE.MeshStandardMaterial({ color: 0xffd7a0, roughness: 0.45, metalness: 0 }))
  cap.position.y = 0.73
  g.add(cap)
  g.position.set(x, 0, z)
  g.rotation.y = rotY
  return g
}

type CenterCakeMaterials = {
  matSpongeTop: THREE.MeshStandardMaterial
  matSpongeSide: THREE.MeshStandardMaterial
  matCream: THREE.MeshStandardMaterial
  matCreamLayer: THREE.MeshStandardMaterial
  matBerry: THREE.MeshStandardMaterial
}

function createCenterCakeMaterials(): CenterCakeMaterials {
  return {
    matSpongeTop: new THREE.MeshStandardMaterial({
      map: cakeTex('/textures/cake/sponge.png'),
      roughness: 0.9,
      metalness: 0,
    }),
    matSpongeSide: new THREE.MeshStandardMaterial({
      map: cakeTex('/textures/cake/sponge_side.png', 3, 1),
      roughness: 0.9,
      metalness: 0,
    }),
    matCream: new THREE.MeshStandardMaterial({
      map: cakeTex('/textures/cake/cream.png', 2, 2),
      emissive: 0xfff8ec,
      emissiveIntensity: 0.08,
      roughness: 0.55,
      metalness: 0,
    }),
    matCreamLayer: new THREE.MeshStandardMaterial({
      map: cakeTex('/textures/cake/cream_layer.png', 4, 1),
      roughness: 0.6,
      metalness: 0,
    }),
    matBerry: new THREE.MeshStandardMaterial({
      color: 0xe8325a,
      roughness: 0.25,
      metalness: 0,
    }),
  }
}

function addCenterCakeBaseLayers(g: THREE.Group, mats: CenterCakeMaterials, R: number): void {
  const bottomSponge = new THREE.Mesh(
    new THREE.CylinderGeometry(R, R * 1.02, 0.55, 32),
    [mats.matSpongeSide, mats.matSpongeTop, mats.matSpongeTop],
  )
  bottomSponge.position.y = 0.275
  bottomSponge.castShadow = true
  bottomSponge.receiveShadow = true
  g.add(bottomSponge)

  const creamLayer1 = new THREE.Mesh(
    new THREE.CylinderGeometry(R * 0.98, R * 0.98, 0.28, 32),
    [mats.matCreamLayer, mats.matCream, mats.matCream],
  )
  creamLayer1.position.y = 0.69
  creamLayer1.castShadow = true
  creamLayer1.receiveShadow = true
  g.add(creamLayer1)

  const topSponge = new THREE.Mesh(
    new THREE.CylinderGeometry(R * 0.97, R * 0.98, 0.5, 32),
    [mats.matSpongeSide, mats.matSpongeTop, mats.matSpongeTop],
  )
  topSponge.position.y = 1.12
  topSponge.castShadow = true
  topSponge.receiveShadow = true
  g.add(topSponge)

  const topCream = new THREE.Mesh(
    new THREE.CylinderGeometry(R * 0.96, R * 0.96, 0.12, 32),
    [mats.matCreamLayer, mats.matCream, mats.matCream],
  )
  topCream.position.y = 1.43
  topCream.castShadow = true
  topCream.receiveShadow = true
  g.add(topCream)
}

function addCenterCakeInnerBerries(g: THREE.Group, mats: CenterCakeMaterials, R: number): void {
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2
    const r = R * 0.78
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), mats.matBerry)
    s.scale.set(0.9, 1.1, 0.9)
    s.position.set(Math.cos(angle) * r, 0.7, Math.sin(angle) * r)
    s.castShadow = true
    s.receiveShadow = true
    g.add(s)
  }
}

function addCenterCakeTopDollops(g: THREE.Group, matCream: THREE.MeshStandardMaterial, R: number): void {
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * Math.PI * 2
    const dollop = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), matCream)
    dollop.scale.set(1.0, 1.5, 1.0)
    dollop.position.set(Math.cos(angle) * R * 0.8, 1.58, Math.sin(angle) * R * 0.8)
    dollop.castShadow = true
    dollop.receiveShadow = true
    g.add(dollop)
  }
}

function addCenterCakeTopBerries(g: THREE.Group, R: number): void {
  const berryPositions = [
    { x: 0, z: 0, scale: SCALE.BERRY_CAKE, name: 'landmarkBerry' },
    { x: R * 0.5, z: 0, scale: SCALE.BERRY_CAKE * 0.72, name: 'berry' },
    { x: R * -0.28, z: R * 0.44, scale: SCALE.BERRY_CAKE * 0.67, name: 'berry' },
    { x: R * -0.28, z: R * -0.44, scale: SCALE.BERRY_CAKE * 0.67, name: 'berry' },
  ] as const
  berryPositions.forEach((bp, idx) => {
    const berry = createStrawberry(mulberry32(999 + idx * 17))
    berry.scale.setScalar(bp.scale)
    berry.position.set(bp.x, 1.55, bp.z)
    berry.rotation.z = (Math.random() - 0.5) * 0.3
    berry.name = bp.name
    berry.userData.spin = 1.0 + idx * 0.04
    berry.userData.seedOffset = 1.7 + idx * 0.8
    berry.userData.baseRotY = berry.rotation.y
    g.add(berry)
  })
}

function addCenterCakeCutLines(g: THREE.Group, R: number): void {
  ;[0.555, 0.83].forEach((y) => {
    const line = new THREE.Mesh(
      new THREE.TorusGeometry(R * 0.99, 0.012, 8, 32),
      new THREE.MeshStandardMaterial({ color: 0xe8d888, roughness: 0.9, metalness: 0 }),
    )
    line.position.y = y
    line.rotation.x = Math.PI / 2
    line.castShadow = true
    line.receiveShadow = true
    g.add(line)
  })
}

function createCenterCake(): THREE.Group {
  const g = new THREE.Group()
  g.name = 'centerCake'
  const mats = createCenterCakeMaterials()
  const R = SCALE.CAKE_R

  addCenterCakeBaseLayers(g, mats, R)
  addCenterCakeInnerBerries(g, mats, R)
  addCenterCakeTopDollops(g, mats.matCream, R)
  addCenterCakeTopBerries(g, R)
  addCenterCakeCutLines(g, R)

  g.position.set(0, 0, 0)
  g.userData.rotate = true
  return g
}

function initBerryBases(grp: THREE.Object3D): void {
  grp.traverse((o) => {
    if (o.name === 'berry' || o.name === 'landmarkBerry') {
      o.userData.baseY = o.position.y
    }
  })
}

export function buildCakeTown(): CakeTownHandle {
  const root = new THREE.Group()
  root.name = 'CakeTown'

  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20),
    groundMat(),
  )
  ;(road.material as THREE.MeshStandardMaterial).side = THREE.FrontSide
  ;(road.material as THREE.MeshStandardMaterial).color.set(0xc8dfc0)
  road.rotation.x = -Math.PI / 2
  road.position.y = 0.01
  road.receiveShadow = true
  root.add(road)

  const plaza = makeShadowedMesh(
    new THREE.CylinderGeometry(2.5, 2.5, 0.05, 16),
    cobbleMat(),
  )
  ;(plaza.material as THREE.MeshStandardMaterial).side = THREE.FrontSide
  plaza.position.y = 0.02
  root.add(plaza)

  const pathMat = roadMat()
  pathMat.color.set(0xe8d4a8)
  const pathDirections = [0, Math.PI / 2, Math.PI, Math.PI * 1.5]
  for (const angle of pathDirections) {
    const centerPath = makeShadowedMesh(new THREE.BoxGeometry(1.1, 0.04, 2.4), pathMat)
    centerPath.position.set(Math.sin(angle) * 1.2, 0.02, Math.cos(angle) * 1.2)
    centerPath.rotation.y = angle
    root.add(centerPath)
    const outerPath = makeShadowedMesh(new THREE.BoxGeometry(0.9, 0.04, 2.8), pathMat)
    outerPath.position.set(Math.sin(angle) * 3.8, 0.02, Math.cos(angle) * 3.8)
    outerPath.rotation.y = angle
    root.add(outerPath)
  }

  const lampPositions: Array<[number, number]> = [
    [0, 2.6],
    [0, -2.6],
    [2.6, 0],
    [-2.6, 0],
    [0, 4.1],
    [0, -4.1],
    [4.1, 0],
    [-4.1, 0],
  ]
  for (const [x, z] of lampPositions) {
    root.add(createStreetLamp(x, z))
  }

  const town = new THREE.Group()
  const buildings: THREE.Group[] = []
  BUILDING_LAYOUT.forEach((rawSpec, i) => {
    const spec = { ...rawSpec }
    const distFromCenter = Math.sqrt(spec.x * spec.x + spec.z * spec.z)
    if (distFromCenter < 2.0) {
      spec.floors = 1
    }
    if ((spec.z < -1.5 || spec.x > 2.5) && spec.floors < 3) {
      spec.floors = 3
    }
    const seed = (Math.floor((spec.x + 10) * 100) + 11) * 197 + (Math.floor((spec.z + 10) * 100) + 17) * 389
    const rand = mulberry32(seed)
    const { bw, bd } = sampleBuildingFootprint(seed, spec.type, spec.floors)
    if (isOnRoad(spec.x, spec.z, bw, bd)) {
      return
    }
    const colorIndex = i % BUILDING_COLORS.length
    const h = cakeHouse(spec.x, spec.z, seed, colorIndex, spec.type, spec.floors)
    h.position.set(spec.x, 0, spec.z)
    h.rotation.y = spec.ry
    const facingAngle = h.rotation.y
    h.userData.facingAngle = facingAngle
    const doorOffset = new THREE.Vector3(0, 0.05, ((h.userData.depth as number) ?? bd) / 2 + 0.1)
    doorOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), facingAngle)
    h.userData.doorPos = new THREE.Vector3(h.position.x + doorOffset.x, doorOffset.y, h.position.z + doorOffset.z)
    h.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) {
        m.castShadow = true
        m.receiveShadow = true
      }
    })
    town.add(h)
    buildings.push(h)
    const buildingHeight = (h.userData.height as number) ?? 1.2
    addBuildingDetails(root, town, h, h.position.x, h.position.z, buildingHeight, rand)
  })
  root.add(town)

  TREE_POSITIONS.forEach(([x, z]) => {
    const tree = createTree(x, z, 0.85 + Math.random() * 0.3)
    tree.rotation.y = Math.random() * Math.PI * 2
    root.add(tree)
  })

  const propSeeds: Array<[number, number, number]> = [
    [4.6, -2.2, 0.4],
    [4.2, 2.6, 1.2],
    [2.9, 4.6, 2.0],
    [-2.2, 4.8, 2.6],
    [-4.9, 2.3, 3.6],
    [-5.0, -2.0, 4.1],
    [-2.8, -4.7, 5.2],
    [2.3, -4.9, 5.8],
  ]
  for (const [x, z, r] of propSeeds) {
    root.add(createStreetCrate(x, z, r))
  }
  const postSeeds: Array<[number, number, number]> = [
    [5.2, 0.2, 0.2],
    [3.8, 4.2, 1.1],
    [-0.4, 5.3, 1.7],
    [-4.2, 4.0, 2.3],
    [-5.4, -0.3, 3.5],
    [-3.8, -4.2, 4.4],
    [0.5, -5.3, 5.2],
    [4.0, -4.1, 5.9],
  ]
  for (const [x, z, r] of postSeeds) {
    root.add(createStreetLampPost(x, z, r))
  }

  buildings.forEach((building, i) => {
    const buildingHeight = (building.userData.height as number) ?? 1.2
    const buildingWidth = (building.userData.width as number) ?? 0.9
    const shopIdx = i % SHOP_NAMES.length
    const sign = createSignboard(
      SHOP_NAMES[shopIdx] ?? 'SHOP',
      0.6,
      0.25,
      SIGN_BG_COLORS[shopIdx % SIGN_BG_COLORS.length] ?? '#FFE8D6',
      SIGN_TEXT_COLORS[shopIdx % SIGN_TEXT_COLORS.length] ?? '#8B2020',
      randomSignTex(i),
    )
    const facingAngle = (building.userData.facingAngle as number) ?? building.rotation.y
    sign.position.set(
      building.position.x + Math.sin(facingAngle) * (buildingWidth * 0.5 + 0.05),
      buildingHeight * 0.35,
      building.position.z + Math.cos(facingAngle) * (buildingWidth * 0.5 + 0.05),
    )
    sign.rotation.y = facingAngle
    root.add(sign)
  })

  const polePoints: THREE.Vector3[] = []
  buildings.forEach((building, i) => {
    if (i % 6 !== 0) {
      return
    }
    const h = (building.userData.height as number) ?? 1.2
    const w = (building.userData.width as number) ?? 0.9
    const d = (building.userData.depth as number) ?? 0.9
    const cornerOffset = new THREE.Vector3(w * 0.5 + 0.12, 0, d * 0.5 + 0.12)
    cornerOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), building.rotation.y)
    const pt = addUtilityPole(root, building.position.x + cornerOffset.x, building.position.z + cornerOffset.z, h)
    polePoints.push(pt)
  })
  for (let i = 0; i < polePoints.length - 1; i += 1) {
    const a = polePoints[i]
    const b = polePoints[i + 1]
    if (!a || !b) {
      continue
    }
    if (a.distanceTo(b) < 5) {
      addWire(root, a, b)
    }
  }

  const landmark = createCenterCake()
  landmark.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.isMesh) {
      m.castShadow = true
      m.receiveShadow = true
    }
  })
  root.add(landmark)

  initBerryBases(root)

  return {
    root,
    update(elapsedSec: number) {
      void elapsedSec
    },
    dispose() {
      root.traverse((o) => {
        const m = o as THREE.Mesh
        if (m.isMesh) {
          m.geometry.dispose()
          const mat = m.material
          if (Array.isArray(mat)) {
            mat.forEach((mm) => mm.dispose())
          } else {
            mat.dispose()
          }
        }
      })
    },
  }
}
