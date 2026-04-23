import * as THREE from 'three'

const loader = new THREE.TextureLoader()

function load(path: string, repeat: readonly [number, number] = [1, 1]): THREE.Texture {
  const tex = loader.load(path)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(...repeat)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

const BASE = `${import.meta.env.BASE_URL}textures/`

export const TEX = {
  wall: {
    cream: () => load(BASE + 'wall_cream.png', [2, 2]),
    peach: () => load(BASE + 'wall_peach.png', [2, 2]),
    lavender: () => load(BASE + 'wall_lavender.png', [2, 2]),
    mint: () => load(BASE + 'wall_mint.png', [2, 2]),
  },
  roof: {
    pink: () => load(BASE + 'roof_pink.png', [3, 1]),
    cream: () => load(BASE + 'roof_cream.png', [3, 1]),
    green: () => load(BASE + 'roof_green.png', [3, 1]),
  },
  ground: {
    cobble: () => load(BASE + 'ground_cobble.png', [4, 4]),
    grass: () => load(BASE + 'ground_grass.png', [6, 6]),
  },
  road: () => load(BASE + 'road_stone.png', [1, 3]),
  detail: {
    metal: () => load(BASE + 'roof_cream.png', [6, 2]),
    wood: () => load(BASE + 'wall_peach.png', [3, 2]),
    fabric: () => load(BASE + 'wall_lavender.png', [4, 3]),
  },
  sign: {
    bakery: () => load(BASE + 'sign_bakery.png'),
    cafe: () => load(BASE + 'sign_cafe.png'),
    berryShop: () => load(BASE + 'sign_berry_shop.png'),
    patisserie: () => load(BASE + 'sign_patisserie.png'),
    creamHouse: () => load(BASE + 'sign_cream_house.png'),
    jamStore: () => load(BASE + 'sign_jam_store.png'),
    shortcake: () => load(BASE + 'sign_shortcake.png'),
  },
}

type WallType = keyof typeof TEX.wall
type RoofType = keyof typeof TEX.roof

export function wallMat(type: WallType = 'cream', roughness = 0.88, metalness = 0.0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: TEX.wall[type](),
    roughness,
    metalness,
  })
}

export function roofMat(type: RoofType = 'pink', roughness = 0.85, metalness = 0.0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: TEX.roof[type](),
    roughness,
    metalness,
  })
}

export function groundMat(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: TEX.ground.grass(),
    roughness: 0.95,
  })
}

export function cobbleMat(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: TEX.ground.cobble(),
    roughness: 0.92,
  })
}

export function roadMat(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: TEX.road(),
    roughness: 0.9,
  })
}

export function woodMat(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: TEX.detail.wood(),
    roughness: 0.78,
    metalness: 0.03,
  })
}

export function metalMat(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: TEX.detail.metal(),
    roughness: 0.36,
    metalness: 0.52,
  })
}

export function fabricMat(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: TEX.detail.fabric(),
    roughness: 0.96,
    metalness: 0.0,
  })
}

const WALL_TYPES: WallType[] = ['cream', 'peach', 'lavender', 'mint']
const ROOF_TYPES: RoofType[] = ['pink', 'cream', 'green']
const SIGN_KEYS = Object.keys(TEX.sign) as Array<keyof typeof TEX.sign>

export function randomWallMat(i: number): THREE.MeshStandardMaterial {
  const idx = i % WALL_TYPES.length
  const roughness = 0.74 + (idx % 3) * 0.08
  const metalness = idx % 4 === 0 ? 0.03 : 0
  return wallMat(WALL_TYPES[idx] ?? 'cream', roughness, metalness)
}
export function randomRoofMat(i: number): THREE.MeshStandardMaterial {
  const idx = i % ROOF_TYPES.length
  const roughness = 0.58 + (idx % 3) * 0.13
  const metalness = idx === 1 ? 0.08 : 0.02
  return roofMat(ROOF_TYPES[idx] ?? 'pink', roughness, metalness)
}
export function randomSignTex(i: number): THREE.Texture {
  return TEX.sign[SIGN_KEYS[i % SIGN_KEYS.length] ?? 'bakery']()
}
