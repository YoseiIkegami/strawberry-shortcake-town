import './style.css'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { TOWN_GLB_URL } from './config.ts'
import { buildCakeTown, type CakeTownHandle } from './viewer/cakeTown.ts'
import { loadOptionalGltf } from './viewer/loadOptionalGltf.ts'
import { SCALE } from './scaleConstants.ts'

const app = document.querySelector<HTMLDivElement>('#app')
if (!app) {
  throw new Error('Missing #app root element')
}

app.innerHTML = `
  <div class="hud">
    <div class="hud-title">strawberry shortcake town</div>
    <div class="hud-hint">drag: orbit · wheel: zoom · dblclick: reset camera</div>
    <div class="hud-glb" data-glb></div>
  </div>
  <div class="canvas-wrap"></div>
`

const canvasWrap = app.querySelector<HTMLDivElement>('.canvas-wrap')!
const glbLine = app.querySelector<HTMLDivElement>('[data-glb]')!
glbLine.textContent = TOWN_GLB_URL ? `GLB: ${TOWN_GLB_URL}` : 'GLB: (procedural — set VITE_TOWN_GLB to load your Blender export)'

const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.2
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
renderer.setClearColor(0xffe8d6)
canvasWrap.append(renderer.domElement)

const scene = new THREE.Scene()
scene.background = new THREE.Color(0xffe8d6)
scene.fog = new THREE.Fog(0xffe8d6, 12, 28)

const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 200)
camera.position.set(5.8, 3.8, 6.4)

const controls = new OrbitControls(camera, renderer.domElement)
controls.enableDamping = true
controls.dampingFactor = 0.07
controls.target.set(0, 1.15, 0)
controls.minDistance = 3
controls.maxDistance = 16
camera.updateProjectionMatrix()
controls.update()

const hemi = new THREE.HemisphereLight(0xffd0e8, 0xc8dfc0, 0.8)
scene.add(hemi)

const sun = new THREE.DirectionalLight(0xfff5cc, 2.0)
sun.position.set(6, 10, 5)
sun.castShadow = true
sun.shadow.mapSize.width = 2048
sun.shadow.mapSize.height = 2048
sun.shadow.camera.near = 0.5
sun.shadow.camera.far = 100
sun.shadow.camera.left = -15
sun.shadow.camera.right = 15
sun.shadow.camera.top = 15
sun.shadow.camera.bottom = -15
sun.shadow.bias = -0.001
scene.add(sun)

const rim = new THREE.DirectionalLight(0xc8e0ff, 0.15)
rim.position.set(-4, 6, -8)
scene.add(rim)
const nightFill = new THREE.PointLight(0x9eb7ff, 0, 18)
nightFill.position.set(0, 2.4, 0)
nightFill.castShadow = false
scene.add(nightFill)

const cakeSpot = new THREE.SpotLight(0xffeedd, 1.5)
cakeSpot.position.set(0, 8, 0)
cakeSpot.angle = Math.PI / 8
cakeSpot.penumbra = 0.3
cakeSpot.castShadow = false
scene.add(cakeSpot)
const cakeNightGlow = new THREE.PointLight(0xffcfa0, 0, 7.5)
cakeNightGlow.castShadow = false
scene.add(cakeNightGlow)

const CYCLE = 60 // seconds per day-night cycle
const timeKeys = [
  { t: 0.0, sky: 0x1a1f35, sun: 0x223366, sunInt: 0.05 },
  { t: 0.14, sky: 0x3b3550, sun: 0x42507d, sunInt: 0.18 },
  { t: 0.18, sky: 0x8a5860, sun: 0xcc7d63, sunInt: 0.45 },
  { t: 0.22, sky: 0xf08050, sun: 0xffa060, sunInt: 0.72 },
  { t: 0.28, sky: 0xffe4d0, sun: 0xfff0cc, sunInt: 1.45 },
  { t: 0.5, sky: 0xffeee4, sun: 0xfffff0, sunInt: 2.0 },
  { t: 0.72, sky: 0xffe4d0, sun: 0xfff0cc, sunInt: 1.45 },
  { t: 0.78, sky: 0xf07040, sun: 0xff9040, sunInt: 0.72 },
  { t: 0.82, sky: 0x855258, sun: 0xbb6d5b, sunInt: 0.45 },
  { t: 0.88, sky: 0x0a0f1e, sun: 0x30406a, sunInt: 0.12 },
  { t: 0.94, sky: 0x2a1f45, sun: 0x223366, sunInt: 0.14 },
  { t: 1.0, sky: 0x0a0f1e, sun: 0x223366, sunInt: 0.05 },
]

function lerpColor(a: number, b: number, t: number): THREE.Color {
  const c1 = new THREE.Color(a)
  const c2 = new THREE.Color(b)
  return new THREE.Color().lerpColors(c1, c2, t)
}

function getTimeValue(dayT: number): { sky: THREE.Color; sunColor: THREE.Color; sunInt: number } {
  let prev = timeKeys[timeKeys.length - 2]!
  let next = timeKeys[timeKeys.length - 1]!
  for (let i = 0; i < timeKeys.length - 1; i += 1) {
    const a = timeKeys[i]!
    const b = timeKeys[i + 1]!
    if (dayT >= a.t && dayT < b.t) {
      prev = a
      next = b
      break
    }
  }
  const alpha = (dayT - prev.t) / (next.t - prev.t)
  const ease = alpha * alpha * (3 - 2 * alpha)
  return {
    sky: lerpColor(prev.sky, next.sky, ease),
    sunColor: lerpColor(prev.sun, next.sun, ease),
    sunInt: prev.sunInt + (next.sunInt - prev.sunInt) * ease,
  }
}

let cakeTown: CakeTownHandle | null = null
let gltfUpdate: ((dt: number) => void) | null = null
let gltfDispose: (() => void) | null = null
const strawberries: THREE.Object3D[] = []
const buildings: THREE.Object3D[] = []
const benches: THREE.Object3D[] = []
const windowLights: THREE.Mesh[] = []
const lampLights: THREE.PointLight[] = []
const lampBulbs: THREE.Mesh[] = []
let centerCake: THREE.Object3D | null = null
const obstacleColliders: THREE.Box2[] = []
const RESIDENT_COLLIDER_RADIUS = 0.12
const raycaster = new THREE.Raycaster()
const mouse = new THREE.Vector2()
const heartParticles: THREE.Mesh[] = []
let selectedResident: THREE.Group | null = null
const residentLastValidPos = new THREE.Vector3()
let suppressBuildingClick = false
let residentDragActive = false
let residentDragMoved = false
const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
const dragHit = new THREE.Vector3()
let smoothedSunIntensity = sun.intensity
let smoothedHemiIntensity = hemi.intensity

function createResident(type: 'baker' | 'child' | 'elder'): THREE.Group {
  const g = new THREE.Group()
  g.name = 'resident'
  const colors = {
    baker: { body: 0xffffff, hair: 0x8b4513, apron: 0xffe0e0 },
    child: { body: 0xffccdd, hair: 0xffd700, apron: 0xccffdd },
    elder: { body: 0xd4c4b0, hair: 0xdddddd, apron: 0xffeecc },
  }[type]

  const bodyH = type === 'child' ? SCALE.RESIDENT_BODY_H * 0.8 : SCALE.RESIDENT_BODY_H
  const headR = type === 'child' ? SCALE.RESIDENT_HEAD_R * 1.1 : SCALE.RESIDENT_HEAD_R

  ;[-0.045, 0.045].forEach((ox, li) => {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.14, 6),
      new THREE.MeshStandardMaterial({ color: 0x8b6040, roughness: 0.8, metalness: 0.0 }),
    )
    leg.position.set(ox, 0.07, 0)
    leg.castShadow = true
    leg.receiveShadow = true
    leg.userData.legIdx = li
    g.add(leg)
  })

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.09, bodyH, 8),
    new THREE.MeshStandardMaterial({ color: colors.body, roughness: 0.8, metalness: 0.0 }),
  )
  body.position.y = 0.14 + bodyH * 0.3
  body.castShadow = true
  body.receiveShadow = true
  g.add(body)

  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, bodyH * 0.65, 0.015),
    new THREE.MeshStandardMaterial({ color: colors.apron, roughness: 0.9, metalness: 0.0 }),
  )
  apron.position.set(0, body.position.y - 0.02, 0.09)
  apron.castShadow = true
  apron.receiveShadow = true
  g.add(apron)

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(headR, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xffe0c8, roughness: 0.6, metalness: 0.0 }),
  )
  head.position.y = body.position.y + bodyH * 0.5 + headR
  head.name = 'residentHead'
  head.castShadow = true
  head.receiveShadow = true
  g.add(head)

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(headR * 1.05, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: colors.hair, roughness: 0.9, metalness: 0.0 }),
  )
  hair.position.copy(head.position)
  hair.position.y += headR * 0.1
  hair.castShadow = true
  hair.receiveShadow = true
  g.add(hair)

  if (type === 'baker') {
    const hat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.08, 0.18, 8),
      new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.9, metalness: 0.0 }),
    )
    hat.position.copy(head.position)
    hat.position.y += headR + 0.09
    hat.castShadow = true
    hat.receiveShadow = true
    g.add(hat)
  }

  g.userData.type = type
  g.userData.speed = 0.013 + Math.random() * 0.007
  g.userData.walkCycle = Math.random() * Math.PI * 2
  g.userData.state = 'walking'
  g.userData.targetPos = new THREE.Vector3()
  g.userData.stateTimer = 0
  g.userData.pendingState = null
  g.userData.pendingDuration = 0
  g.userData.chatPartner = null
  g.userData.homeBuilding = null
  g.userData.personalityPhase = Math.random() * Math.PI * 2
  g.userData.repathCooldown = 0
  g.userData.blockedStep = 0
  return g
}

const waypoints = [
  new THREE.Vector3(3.5, 0, 0),
  new THREE.Vector3(0, 0, 3.5),
  new THREE.Vector3(-3.5, 0, 0),
  new THREE.Vector3(0, 0, -3.5),
  new THREE.Vector3(0, 0, 0),
]

const residentTypes: Array<'baker' | 'child' | 'elder'> = ['baker', 'child', 'elder', 'baker', 'child']
const residents = residentTypes.map((type, i) => {
  const r = createResident(type)
  r.position.set(
    Math.cos((i / residentTypes.length) * Math.PI * 2) * 2.5,
    0,
    Math.sin((i / residentTypes.length) * Math.PI * 2) * 2.5,
  )
  scene.add(r)
  return r
})

function createBicycle(): THREE.Group {
  const bike = new THREE.Group()
  bike.name = 'bike'
  const mat = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0.0 })
  const wheelRadius = 0.2

  function makeWheel(z: number): { mount: THREE.Group; spinner: THREE.Group } {
    const mount = new THREE.Group()
    const spinner = new THREE.Group()
    spinner.rotation.y = Math.PI / 2 // keep wheel plane vertical
    const rim = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius, 0.022, 8, 20), mat(0x222222))
    rim.castShadow = true
    spinner.add(rim)
    for (let i = 0; i < 8; i += 1) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, wheelRadius * 1.75, 4), mat(0x666666))
      spoke.rotation.z = (i / 8) * Math.PI
      spoke.castShadow = true
      spinner.add(spoke)
    }
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), mat(0x111111))
    hub.castShadow = true
    spinner.add(hub)
    mount.position.set(0, wheelRadius, z)
    mount.userData.isWheel = true
    mount.add(spinner)
    return { mount, spinner }
  }

  const frontWheel = makeWheel(0.42)
  const rearWheel = makeWheel(-0.42)
  bike.add(frontWheel.mount, rearWheel.mount)

  const frameColor = 0xe8325a
  const frameMat = mat(frameColor)
  const tubeBetween = (a: THREE.Vector3, b: THREE.Vector3, r: number, material: THREE.MeshStandardMaterial): void => {
    const delta = b.clone().sub(a)
    const len = delta.length()
    if (len < 0.0001) return
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), material)
    tube.position.copy(a).addScaledVector(b.clone().sub(a), 0.5)
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize())
    tube.quaternion.copy(q)
    tube.castShadow = true
    bike.add(tube)
  }
  const rearHub = new THREE.Vector3(0, wheelRadius, -0.42)
  const frontHub = new THREE.Vector3(0, wheelRadius, 0.42)
  const bb = new THREE.Vector3(0, 0.26, -0.1)
  const seatTop = new THREE.Vector3(0, 0.56, -0.18)
  const headTop = new THREE.Vector3(0, 0.58, 0.26)
  const headBottom = new THREE.Vector3(0, 0.36, 0.3)

  // diamond-ish frame + stays/fork with guaranteed connections
  tubeBetween(bb, seatTop, 0.015, frameMat) // seat tube
  tubeBetween(seatTop, headTop, 0.015, frameMat) // top tube
  tubeBetween(headBottom, bb, 0.015, frameMat) // down tube
  tubeBetween(seatTop, rearHub, 0.012, frameMat) // seat stay
  tubeBetween(bb, rearHub, 0.012, frameMat) // chain stay
  tubeBetween(headTop, headBottom, 0.013, frameMat) // head tube
  tubeBetween(headBottom, frontHub, 0.012, frameMat) // fork leg 1
  tubeBetween(headBottom, frontHub.clone().add(new THREE.Vector3(0, 0.015, 0)), 0.009, frameMat) // fork leg 2 (visual thickness)

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.08), mat(0x202020))
  saddle.position.set(0, 0.59, -0.19)
  saddle.rotation.x = 0.1
  saddle.castShadow = true
  bike.add(saddle)

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.18, 6), mat(0x444444))
  stem.position.set(0, 0.61, 0.29)
  stem.rotation.x = 0.22
  stem.castShadow = true
  bike.add(stem)

  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.3, 6), mat(0x444444))
  bar.position.set(0, 0.67, 0.33)
  bar.rotation.z = Math.PI / 2
  bar.castShadow = true
  bike.add(bar)

  const crank = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 8), mat(0x111111))
  crank.rotation.z = Math.PI / 2
  crank.position.set(0, 0.26, -0.15)
  crank.castShadow = true
  bike.add(crank)

  const basket = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.14), mat(0xc9956b))
  basket.position.set(0, 0.53, 0.49)
  basket.castShadow = true
  bike.add(basket)

  const rider = new THREE.Group()
  const riderBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.09, 0.26, 8),
    new THREE.MeshStandardMaterial({ color: 0xffccdd, roughness: 0.8, metalness: 0.0 }),
  )
  riderBody.position.y = 0.13
  riderBody.castShadow = true
  rider.add(riderBody)
  const riderHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xe8325a, roughness: 0.6, metalness: 0.0 }),
  )
  riderHead.position.y = 0.33
  riderHead.castShadow = true
  rider.add(riderHead)
  rider.position.set(0, 0.6, -0.2)
  rider.rotation.set(0, 0, 0)
  bike.add(rider)

  bike.userData.frontWheel = frontWheel.spinner
  bike.userData.rearWheel = rearWheel.spinner
  bike.userData.rider = rider
  bike.userData.speed = 0.018
  bike.userData.pathT = 0
  bike.userData.wheelRadius = wheelRadius
  return bike
}

const bikePath = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(4.0, 0.02, 0.0),
    new THREE.Vector3(2.0, 0.02, 3.5),
    new THREE.Vector3(-1.0, 0.02, 4.5),
    new THREE.Vector3(-4.0, 0.02, 1.0),
    new THREE.Vector3(-4.5, 0.02, -1.5),
    new THREE.Vector3(-2.0, 0.02, -3.8),
    new THREE.Vector3(1.5, 0.02, -4.0),
    new THREE.Vector3(4.0, 0.02, -1.5),
  ],
  true,
)

const bikes = [createBicycle(), createBicycle()]
bikes[0]!.userData.pathT = 0.0
bikes[1]!.userData.pathT = 0.5
bikes[1]!.userData.speed = -0.014
bikes.forEach((b) => scene.add(b))

const particles: THREE.Mesh[] = []
const pGeo = new THREE.SphereGeometry(0.03, 4, 4)
const pMat = new THREE.MeshStandardMaterial({ color: 0xfff5ee, roughness: 1.0, metalness: 0.0 })
for (let i = 0; i < 30; i += 1) {
  const p = new THREE.Mesh(pGeo, pMat)
  p.castShadow = true
  p.receiveShadow = true
  p.position.set((Math.random() - 0.5) * 8, Math.random() * 2, (Math.random() - 0.5) * 8)
  p.userData.phase = Math.random() * Math.PI * 2
  scene.add(p)
  particles.push(p)
}

function spawnHearts(position: THREE.Vector3): void {
  const count = 3 + Math.floor(Math.random() * 3) // 3-5
  for (let i = 0; i < count; i += 1) {
    const heart = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 6, 6),
      new THREE.MeshStandardMaterial({
        color: 0xff6688,
        emissive: 0xff6688,
        emissiveIntensity: 0.5,
        transparent: true,
        opacity: 1.0,
      }),
    )
    heart.castShadow = true
    heart.receiveShadow = true
    heart.position.copy(position)
    heart.position.y += 1.0 + Math.random() * 0.25
    heart.userData.vy = 0.04 + Math.random() * 0.02
    heart.userData.vx = (Math.random() - 0.5) * 0.03
    heart.userData.life = 1.0
    scene.add(heart)
    heartParticles.push(heart)
  }
}

function collectAnimationTargets(root: THREE.Object3D): void {
  strawberries.length = 0
  buildings.length = 0
  benches.length = 0
  windowLights.length = 0
  lampLights.length = 0
  lampBulbs.length = 0
  centerCake = null
  root.traverse((o) => {
    if (o.name === 'berry' || o.name === 'landmarkBerry') {
      o.userData.baseY = o.position.y
      strawberries.push(o)
    }
    if (o.name === 'building') {
      o.userData.baseY = o.position.y
      buildings.push(o)
      o.userData.bounce = { active: false, t: 0 }
    }
    if (o.name === 'bench') {
      benches.push(o)
    }
    if (o.name === 'windowLight') {
      const mesh = o as THREE.Mesh
      windowLights.push(mesh)
    }
    if (o.name === 'lampLight') {
      lampLights.push(o as THREE.PointLight)
    }
    if (o.name === 'lampBulb') {
      lampBulbs.push(o as THREE.Mesh)
    }
    if (o.name === 'centerCake') {
      centerCake = o
    }
  })
}

function rebuildObstacleColliders(root: THREE.Object3D): void {
  obstacleColliders.length = 0
  const box3 = new THREE.Box3()
  root.traverse((o) => {
    const isObstacle =
      o.name === 'building' ||
      o.name === 'bench' ||
      o.name === 'streetLamp' ||
      o.name === 'centerCake' ||
      o.name === 'tree' ||
      Boolean(o.userData?.isPole)
    if (!isObstacle) {
      return
    }
    box3.setFromObject(o)
    if (box3.isEmpty()) {
      return
    }
    // Tighten footprints so residents can pass narrow streets.
    const shrinkX = (box3.max.x - box3.min.x) * 0.08
    const shrinkZ = (box3.max.z - box3.min.z) * 0.08
    box3.min.x += shrinkX
    box3.max.x -= shrinkX
    box3.min.z += shrinkZ
    box3.max.z -= shrinkZ
    const box2 = new THREE.Box2(
      new THREE.Vector2(box3.min.x, box3.min.z),
      new THREE.Vector2(box3.max.x, box3.max.z),
    )
    box2.expandByScalar(RESIDENT_COLLIDER_RADIUS * 0.55)
    obstacleColliders.push(box2)
  })
}

function isBlockedAt(x: number, z: number): boolean {
  const p = new THREE.Vector2(x, z)
  return obstacleColliders.some((c) => c.containsPoint(p))
}

function isResidentTooClose(self: THREE.Group, x: number, z: number): boolean {
  for (const other of residents) {
    if (other === self || !other.visible) {
      continue
    }
    const dx = other.position.x - x
    const dz = other.position.z - z
    if (dx * dx + dz * dz < 0.2 * 0.2) {
      return true
    }
  }
  return false
}

function pickWaypointWithJitter(): THREE.Vector3 {
  const wp = waypoints[Math.floor(Math.random() * waypoints.length)] ?? new THREE.Vector3()
  return new THREE.Vector3(wp.x + (Math.random() - 0.5) * 0.5, 0, wp.z + (Math.random() - 0.5) * 0.5)
}

function pickReachableTarget(base: THREE.Vector3): THREE.Vector3 {
  if (!isBlockedAt(base.x, base.z)) {
    return new THREE.Vector3(base.x, 0, base.z)
  }
  for (let i = 0; i < 16; i += 1) {
    const ang = Math.random() * Math.PI * 2
    const dist = 0.25 + Math.random() * 0.9
    const x = base.x + Math.cos(ang) * dist
    const z = base.z + Math.sin(ang) * dist
    if (!isBlockedAt(x, z)) {
      return new THREE.Vector3(x, 0, z)
    }
  }
  return pickWaypointWithJitter()
}

function setState(r: THREE.Group, state: 'walking' | 'chatting' | 'sitting' | 'entering' | 'exiting', duration: number): void {
  r.userData.state = state
  r.userData.stateTimer = duration
}

function moveResidentToward(r: THREE.Group, target: THREE.Vector3): { arrived: boolean; moved: boolean } {
  const dir = target.clone().sub(r.position)
  dir.y = 0
  if (dir.length() < 0.12) {
    return { arrived: true, moved: true }
  }
  const speed = (r.userData.speed as number) ?? 0.016
  dir.normalize().multiplyScalar(speed)
  const nextX = r.position.x + dir.x
  const nextZ = r.position.z + dir.z
  if (!isBlockedAt(nextX, nextZ) && !isResidentTooClose(r, nextX, nextZ)) {
    r.position.x = nextX
    r.position.z = nextZ
  } else {
    const slideX = !isBlockedAt(r.position.x + dir.x, r.position.z) && !isResidentTooClose(r, r.position.x + dir.x, r.position.z)
    const slideZ = !isBlockedAt(r.position.x, r.position.z + dir.z) && !isResidentTooClose(r, r.position.x, r.position.z + dir.z)
    if (slideX) {
      r.position.x += dir.x
    } else if (slideZ) {
      r.position.z += dir.z
    } else {
      r.children
        .filter((c) => c.userData.legIdx !== undefined)
        .forEach((leg) => {
          leg.rotation.x = 0
        })
      return { arrived: false, moved: false }
    }
  }
  const angle = Math.atan2(dir.x, dir.z)
  r.rotation.set(0, angle, 0)
  r.userData.walkCycle = ((r.userData.walkCycle as number) ?? 0) + 0.15
  const wc = r.userData.walkCycle as number
  r.children
    .filter((c) => c.userData.legIdx !== undefined)
    .forEach((leg) => {
      leg.rotation.x = Math.sin(wc + (leg.userData.legIdx as number) * Math.PI) * 0.35
    })
  r.position.y = Math.abs(Math.sin(wc)) * 0.015
  r.rotation.x = 0
  r.rotation.z = 0
  return { arrived: false, moved: true }
}

function updateResident(r: THREE.Group, dt: number): void {
  r.userData.stateTimer = ((r.userData.stateTimer as number) ?? 0) - dt
  r.userData.repathCooldown = Math.max(0, ((r.userData.repathCooldown as number) ?? 0) - dt)
  const state = (r.userData.state as string) ?? 'walking'

  if (state === 'walking') {
    const target = (r.userData.targetPos as THREE.Vector3) ?? pickWaypointWithJitter()
    const step = moveResidentToward(r, target)
    if (!step.moved) {
      r.userData.blockedFor = ((r.userData.blockedFor as number) ?? 0) + dt
      if ((r.userData.blockedFor as number) > 0.5 && (r.userData.blockedStep as number) === 0) {
        r.userData.blockedStep = 1
        const sidestep = new THREE.Vector3(
          r.position.x + (Math.random() - 0.5) * 1.2,
          0,
          r.position.z + (Math.random() - 0.5) * 1.2,
        )
        r.userData.targetPos = pickReachableTarget(sidestep)
      } else if ((r.userData.blockedFor as number) > 1.2 && (r.userData.repathCooldown as number) <= 0) {
        r.userData.blockedFor = 0
        r.userData.blockedStep = 0
        r.userData.repathCooldown = 1.1
        r.userData.pendingState = null
        r.userData.pendingDuration = 0
        r.userData.chatPartner = null
        r.userData.targetPos = pickReachableTarget(pickWaypointWithJitter())
      }
    } else {
      r.userData.blockedFor = 0
      r.userData.blockedStep = 0
    }
    if (!step.arrived) {
      return
    }

    const pendingState = r.userData.pendingState as string | null
    if (pendingState) {
      setState(r, pendingState as 'chatting' | 'sitting' | 'entering', (r.userData.pendingDuration as number) ?? 0)
      r.userData.pendingState = null
      r.userData.pendingDuration = 0
      return
    }

    const roll = Math.random()
    if (roll < 0.22 && benches.length > 0) {
      const bench = benches[Math.floor(Math.random() * benches.length)]
      if (bench) {
        r.userData.targetPos = pickReachableTarget(bench.position.clone())
        r.userData.pendingState = 'sitting'
        r.userData.pendingDuration = 3 + Math.random() * 5
        return
      }
    }
    if (roll < 0.42 && buildings.length > 0) {
      const home = (r.userData.homeBuilding as THREE.Object3D | null) ?? buildings[Math.floor(Math.random() * buildings.length)]
      const door = home?.userData?.doorPos as THREE.Vector3 | undefined
      if (door) {
        r.userData.targetPos = pickReachableTarget(door.clone())
        r.userData.pendingState = 'entering'
        r.userData.pendingDuration = 0
        return
      }
    }
    if (roll < 0.62) {
      const candidates = residents.filter(
        (o) => o !== r && o.visible && ((o.userData.state as string) === 'walking' || (o.userData.state as string) === 'chatting'),
      )
      const partner = candidates[Math.floor(Math.random() * candidates.length)]
      if (partner) {
        r.userData.chatPartner = partner
        r.userData.targetPos = pickReachableTarget(partner.position.clone())
        r.userData.pendingState = 'chatting'
        r.userData.pendingDuration = 2 + Math.random() * 3
        return
      }
    }
    r.userData.targetPos = pickReachableTarget(pickWaypointWithJitter())
    return
  }

  if (state === 'chatting') {
    const partner = r.userData.chatPartner as THREE.Group | null
    if (partner?.visible) {
      const angle = Math.atan2(partner.position.x - r.position.x, partner.position.z - r.position.z)
      r.rotation.set(0, angle, 0)
    }
    r.children
      .filter((c) => c.userData.legIdx !== undefined)
      .forEach((leg) => {
        leg.rotation.x = 0
      })
    if ((r.userData.stateTimer as number) <= 0) {
      r.userData.chatPartner = null
      setState(r, 'walking', 0)
      r.userData.targetPos = pickReachableTarget(pickWaypointWithJitter())
    }
    r.rotation.x = 0
    r.rotation.z = 0
    const head = r.getObjectByName('residentHead')
    if (head) {
      head.rotation.y = Math.sin(((r.userData.personalityPhase as number) ?? 0) + performance.now() * 0.0012) * 0.2
    }
    return
  }

  if (state === 'sitting') {
    r.children
      .filter((c) => c.userData.legIdx !== undefined)
      .forEach((leg) => {
        leg.rotation.x = -0.8
      })
    if ((r.userData.stateTimer as number) <= 0) {
      r.children
        .filter((c) => c.userData.legIdx !== undefined)
        .forEach((leg) => {
          leg.rotation.x = 0
        })
      setState(r, 'walking', 0)
      r.userData.targetPos = pickReachableTarget(pickWaypointWithJitter())
    }
    const head = r.getObjectByName('residentHead')
    if (head) {
      head.rotation.y = Math.sin(((r.userData.personalityPhase as number) ?? 0) + performance.now() * 0.0009) * 0.16
    }
    return
  }

  if (state === 'entering') {
    r.scale.setScalar(Math.max(0, r.scale.x - 0.05))
    if (r.scale.x <= 0) {
      r.visible = false
      setState(r, 'exiting', 5 + Math.random() * 5)
    }
    return
  }

  if (state === 'exiting') {
    const readyToSpawn = (r.userData.stateTimer as number) <= 0
    if (readyToSpawn && !r.visible) {
      const b = buildings[Math.floor(Math.random() * buildings.length)]
      const door = b?.userData?.doorPos as THREE.Vector3 | undefined
      if (door) {
        r.position.copy(door)
      } else {
        r.position.copy(pickWaypointWithJitter())
      }
      r.visible = true
      r.scale.setScalar(0)
      r.userData.growingOut = true
    }
    if (r.visible && (r.userData.growingOut as boolean)) {
      r.scale.setScalar(Math.min(1, r.scale.x + 0.08))
      if (r.scale.x >= 1) {
        r.userData.growingOut = false
        setState(r, 'walking', 0)
        r.userData.targetPos = pickReachableTarget(pickWaypointWithJitter())
      }
    }
  }
}

async function bootstrap(): Promise<void> {
  if (TOWN_GLB_URL) {
    const loaded = await loadOptionalGltf(TOWN_GLB_URL)
    if (loaded) {
      const box = new THREE.Box3().setFromObject(loaded.root)
      const c = new THREE.Vector3()
      box.getCenter(c)
      loaded.root.position.sub(c)
      loaded.root.position.y = 0
      const size = new THREE.Vector3()
      box.getSize(size)
      const maxDim = Math.max(size.x, size.y, size.z) || 1
      const target = 10
      const s = target / maxDim
      loaded.root.scale.setScalar(s)
      scene.add(loaded.root)
      gltfUpdate = loaded.update
      gltfDispose = loaded.dispose
      collectAnimationTargets(loaded.root)
      rebuildObstacleColliders(loaded.root)
      return
    }
  }

  cakeTown = buildCakeTown()
  scene.add(cakeTown.root)
  collectAnimationTargets(cakeTown.root)
  rebuildObstacleColliders(cakeTown.root)
  residents.forEach((r, i) => {
    r.userData.homeBuilding = buildings[i % Math.max(buildings.length, 1)] ?? null
    r.userData.targetPos = pickReachableTarget(pickWaypointWithJitter())
    r.scale.setScalar(1)
    r.visible = true
    setState(r, 'walking', 0)
  })
}

const clock = new THREE.Clock()

function resize(): void {
  const w = canvasWrap.clientWidth
  const h = canvasWrap.clientHeight
  renderer.setSize(w, h)
  camera.aspect = w / Math.max(h, 1)
  camera.updateProjectionMatrix()
}

function resetCamera(): void {
  camera.position.set(5.8, 3.8, 6.4)
  controls.target.set(0, 1.15, 0)
  camera.updateProjectionMatrix()
  controls.update()
}

function tick(): void {
  const delta = clock.getDelta()
  const t = clock.getElapsedTime()
  gltfUpdate?.(delta)
  cakeTown?.update(t)

  // Day/Night cycle
  const dayT = (t % CYCLE) / CYCLE
  const sunAngle = dayT * Math.PI * 2 - Math.PI * 0.5
  sun.position.set(Math.cos(sunAngle) * 15, Math.sin(sunAngle) * 15, 5)
  sun.lookAt(0, 0, 0)

  const nightMode = dayT < 0.2 || dayT > 0.8
  const tv = getTimeValue(dayT)
  scene.background = tv.sky
  if (scene.fog) {
    ;(scene.fog as THREE.Fog).color.copy(tv.sky)
  }
  sun.color.copy(tv.sunColor)
  const targetSunIntensity = tv.sunInt
  const targetHemiIntensity = nightMode ? 0.95 : 0.85
  const intensityLerp = 1 - Math.exp(-delta * 2.8)
  smoothedSunIntensity += (targetSunIntensity - smoothedSunIntensity) * intensityLerp
  smoothedHemiIntensity += (targetHemiIntensity - smoothedHemiIntensity) * intensityLerp
  sun.intensity = smoothedSunIntensity
  hemi.intensity = nightMode ? (smoothedHemiIntensity + 0.08) * 1.5 : smoothedHemiIntensity
  hemi.color.copy(nightMode ? new THREE.Color(0x0a0f1e) : new THREE.Color(0xffe0cc))
  hemi.groundColor.copy(nightMode ? new THREE.Color(0x121826) : new THREE.Color(0xc8dfc0))
  nightFill.intensity = nightMode ? 0.32 : 0

  lampLights.forEach((l) => {
    l.intensity = nightMode ? 1.6 : 0
  })
  lampBulbs.forEach((b) => {
    const mat = b.material as THREE.MeshStandardMaterial
    mat.emissiveIntensity = nightMode ? 1.2 : 0
  })

  // 1) strawberry float + slow spin
  strawberries.forEach((s, i) => {
    const offset = i * 0.7
    const baseY = (s.userData.baseY as number) ?? s.position.y
    s.position.y = baseY + Math.sin(t * 1.2 + offset) * 0.04
    s.rotation.y += 0.005
    const berryBody = s.getObjectByName('berryBody') as THREE.Mesh | null
    if (berryBody?.isMesh) {
      const mat = berryBody.material as THREE.MeshStandardMaterial
      if (mat && mat.emissive !== undefined) {
        mat.emissive.set(0xff2233)
      mat.emissiveIntensity = nightMode ? 0.8 : 0.03
      }
    }
    s.children.forEach((child) => {
      if (child.name !== 'berryLeaf' && child.name !== 'berryStem') {
        return
      }
      const m = child as THREE.Mesh
      if (!m.isMesh) {
        return
      }
      const mat = m.material as THREE.MeshStandardMaterial
      if (!mat || mat.emissive === undefined) {
        return
      }
      mat.emissive.set(0x2e8b3a)
      mat.emissiveIntensity = nightMode ? 0.45 : 0.02
    })
  })

  // 2) center cake slow rotation
  if (centerCake) {
    centerCake.scale.setScalar(2.0)
    cakeSpot.target = centerCake as THREE.Object3D
    if (!scene.children.includes(cakeSpot.target)) {
      scene.add(cakeSpot.target)
    }
    cakeSpot.intensity = nightMode ? 2.1 : 1.35
    cakeNightGlow.position.set(centerCake.position.x, centerCake.position.y + 1.8, centerCake.position.z)
    cakeNightGlow.intensity = nightMode ? 1.35 : 0
    centerCake.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) {
        return
      }
      const mat = m.material as THREE.MeshStandardMaterial
      if (!mat || mat.emissive === undefined) {
        return
      }
      const boost = nightMode ? 0.2 : 0.05
      mat.emissiveIntensity = Math.max(mat.emissiveIntensity ?? 0, boost)
    })
    if (centerCake.userData.rotate) {
      centerCake.rotation.y += 0.002
    }
  }

  // 3) floating cream particles
  particles.forEach((p, i) => {
    p.position.y += 0.008
    p.position.x += Math.sin(t * 0.5 + ((p.userData.phase as number) ?? i)) * 0.002
    if (p.position.y > 4.0) {
      p.position.y = 0.2
      p.position.x = (Math.random() - 0.5) * 8
      p.position.z = (Math.random() - 0.5) * 8
    }
    if (Math.abs(p.position.x) > 7 || Math.abs(p.position.z) > 7) {
      p.position.set((Math.random() - 0.5) * 8, Math.random() * 2, (Math.random() - 0.5) * 8)
    }
  })

  // 4) click-to-jump buildings
  buildings.forEach((building) => {
    const bounce = building.userData.bounce as { active: boolean; t: number } | undefined
    if (!bounce?.active) {
      return
    }
    const scale = 1 + Math.sin(bounce.t * Math.PI) * 0.15
    building.scale.set(scale, scale, scale)
    bounce.t += 0.08
    if (bounce.t >= 1) {
      bounce.active = false
      bounce.t = 0
      building.scale.set(1, 1, 1)
    }
  })

  // 5) window life lights (slow individual on/off)
  windowLights.forEach((w) => {
    const mat = w.material as THREE.MeshStandardMaterial
    if (nightMode) {
      mat.emissiveIntensity = 0.9
      return
    }
    const phase = (w.userData.phase as number) ?? 0
    const speed = (w.userData.speed as number) ?? 0.5
    const v = Math.sin(t * speed + phase)
    const flash = (w.userData.flash as number) ?? 0
    if (flash > 0) {
      w.userData.flash = Math.max(0, flash - 0.03)
    }
    mat.emissiveIntensity = Math.max(0, v) * 0.9 + ((w.userData.flash as number) ?? 0) * 1.5
  })

  // 6) residents state machine
  residents.forEach((r) => {
    updateResident(r, delta)
  })

  // 6.5) bicycles auto-drive on path
  bikes.forEach((bike) => {
    bike.userData.pathT = ((bike.userData.pathT as number) ?? 0) + ((bike.userData.speed as number) ?? 0.018) * delta
    if ((bike.userData.pathT as number) > 1) bike.userData.pathT -= 1
    if ((bike.userData.pathT as number) < 0) bike.userData.pathT += 1

    const tPath = bike.userData.pathT as number
    const speed = bike.userData.speed as number
    const pos = bikePath.getPoint(tPath)
    const ahead = bikePath.getPoint((tPath + Math.sign(speed) * 0.01 + 1) % 1)
    const prev = bike.position.clone()
    bike.position.copy(pos)
    const dir = ahead.clone().sub(pos).normalize()
    bike.rotation.y = Math.atan2(dir.x, dir.z)

    const moved = prev.distanceTo(pos)
    const wheelRadius = (bike.userData.wheelRadius as number) ?? 0.2
    const wheelSpin = wheelRadius > 0 ? (moved / wheelRadius) * Math.sign(speed) : 0
    const frontWheel = bike.userData.frontWheel as THREE.Group | undefined
    const rearWheel = bike.userData.rearWheel as THREE.Group | undefined
    if (frontWheel) frontWheel.rotation.x += wheelSpin
    if (rearWheel) rearWheel.rotation.x += wheelSpin
    bike.position.y = pos.y + Math.abs(Math.sin(t * 5 + tPath * 30)) * 0.008
  })

  // 7) heart particles
  for (let i = heartParticles.length - 1; i >= 0; i -= 1) {
    const h = heartParticles[i]
    h.userData.life = ((h.userData.life as number) ?? 1) - 0.015
    h.position.y += (h.userData.vy as number) ?? 0.04
    h.position.x += (h.userData.vx as number) ?? 0
    const mat = h.material as THREE.MeshStandardMaterial
    mat.opacity = h.userData.life as number
    if ((h.userData.life as number) <= 0) {
      scene.remove(h)
      h.geometry.dispose()
      mat.dispose()
      heartParticles.splice(i, 1)
    }
  }

  controls.update()
  renderer.render(scene, camera)
  requestAnimationFrame(tick)
}

void bootstrap().then(() => {
  resize()
  tick()
})

window.addEventListener('resize', resize)
window.addEventListener('click', (e) => {
  if (suppressBuildingClick || residentDragMoved) {
    suppressBuildingClick = false
    residentDragMoved = false
    return
  }
  if (buildings.length === 0) {
    return
  }
  const rect = renderer.domElement.getBoundingClientRect()
  mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
  mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
  raycaster.setFromCamera(mouse, camera)

  const hits = raycaster.intersectObjects(buildings, true)
  if (hits.length === 0) {
    return
  }

  let target: THREE.Object3D | null = hits[0].object
  while (target && !buildings.includes(target) && target.parent) {
    target = target.parent
  }
  if (!target) {
    return
  }

  // 1) flash all windows on the clicked building
  target.traverse((o) => {
    if (o.name === 'windowLight') {
      o.userData.flash = 1
    }
  })

  // 2) heart particles
  spawnHearts(target.position)

  // 3) scale bounce
  const bounce = target.userData.bounce as { active: boolean; t: number } | undefined
  if (bounce && !bounce.active) {
    bounce.active = true
    bounce.t = 0
  }
})
renderer.domElement.addEventListener('pointerdown', (e) => {
  const rect = renderer.domElement.getBoundingClientRect()
  mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
  mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
  raycaster.setFromCamera(mouse, camera)

  const residentHits = raycaster.intersectObjects(residents, true)
  if (residentHits.length > 0) {
    let target: THREE.Object3D | null = residentHits[0]?.object ?? null
    while (target && !residents.includes(target as THREE.Group) && target.parent) {
      target = target.parent
    }
    if (target) {
      selectedResident = target as THREE.Group
      residentLastValidPos.copy(selectedResident.position)
      residentDragActive = true
      residentDragMoved = false
      controls.enabled = false
      suppressBuildingClick = true
      ;(e.target as Element | null)?.setPointerCapture?.(e.pointerId)
      return
    }
  }
  selectedResident = null
  residentDragActive = false
  controls.enabled = true
})
renderer.domElement.addEventListener('pointermove', (e) => {
  if (!residentDragActive || !selectedResident) {
    return
  }
  const rect = renderer.domElement.getBoundingClientRect()
  mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
  mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
  raycaster.setFromCamera(mouse, camera)
  if (!raycaster.ray.intersectPlane(dragPlane, dragHit)) {
    return
  }
  const nx = dragHit.x
  const nz = dragHit.z
  if (!isBlockedAt(nx, nz)) {
    selectedResident.position.set(nx, 0, nz)
    selectedResident.userData.targetPos = pickReachableTarget(selectedResident.position.clone())
    residentLastValidPos.copy(selectedResident.position)
    residentDragMoved = true
  } else {
    selectedResident.position.x = residentLastValidPos.x
    selectedResident.position.z = residentLastValidPos.z
  }
})
renderer.domElement.addEventListener('pointerup', (e) => {
  void e
  if (residentDragActive && selectedResident) {
    selectedResident.userData.targetPos = pickReachableTarget(selectedResident.position.clone())
  }
  residentDragActive = false
  controls.enabled = true
})
canvasWrap.addEventListener('dblclick', () => {
  resetCamera()
})

window.addEventListener('beforeunload', () => {
  cakeTown?.dispose()
  gltfDispose?.()
  residents.forEach((r) => {
    r.traverse((o) => {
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
  })
  bikes.forEach((bike) => {
    bike.traverse((o) => {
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
  })
  pGeo.dispose()
  pMat.dispose()
})
