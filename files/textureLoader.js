// ── textureLoader.js ──────────────────────────────────────────────────────
// Three.js用テクスチャローダー
// 使い方: import { TEX } from './textureLoader.js'
// 必要: このファイルと同じディレクトリに textures/ フォルダを置く

import * as THREE from 'three';

const loader = new THREE.TextureLoader();

function load(path, repeat = [1, 1]) {
  const tex = loader.load(path);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(...repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// テクスチャパスは環境に合わせて変更してください
const BASE = './textures/';

export const TEX = {
  wall: {
    cream:    () => load(BASE + 'wall_cream.png',    [2, 2]),
    peach:    () => load(BASE + 'wall_peach.png',    [2, 2]),
    lavender: () => load(BASE + 'wall_lavender.png', [2, 2]),
    mint:     () => load(BASE + 'wall_mint.png',     [2, 2]),
  },
  roof: {
    pink:  () => load(BASE + 'roof_pink.png',  [3, 1]),
    cream: () => load(BASE + 'roof_cream.png', [3, 1]),
    green: () => load(BASE + 'roof_green.png', [3, 1]),
  },
  ground: {
    cobble: () => load(BASE + 'ground_cobble.png', [4, 4]),
    grass:  () => load(BASE + 'ground_grass.png',  [6, 6]),
  },
  road:   () => load(BASE + 'road_stone.png', [1, 3]),
  window: {
    dark: () => load(BASE + 'window_dark.png'),
    lit:  () => load(BASE + 'window_lit.png'),
  },
  sign: {
    bakery:     () => load(BASE + 'sign_bakery.png'),
    cafe:       () => load(BASE + 'sign_cafe.png'),
    berryShop:  () => load(BASE + 'sign_berry_shop.png'),
    patisserie: () => load(BASE + 'sign_patisserie.png'),
    creamHouse: () => load(BASE + 'sign_cream_house.png'),
    jamStore:   () => load(BASE + 'sign_jam_store.png'),
    shortcake:  () => load(BASE + 'sign_shortcake.png'),
  },
};

// ── マテリアルファクトリ ──────────────────────────────────────────────────
export function wallMat(type = 'cream') {
  return new THREE.MeshStandardMaterial({
    map: TEX.wall[type](),
    roughness: 0.88,
    metalness: 0.0,
  });
}

export function roofMat(type = 'pink') {
  return new THREE.MeshStandardMaterial({
    map: TEX.roof[type](),
    roughness: 0.85,
  });
}

export function groundMat() {
  return new THREE.MeshStandardMaterial({
    map: TEX.ground.grass(),
    roughness: 0.95,
  });
}

export function cobbleMat() {
  return new THREE.MeshStandardMaterial({
    map: TEX.ground.cobble(),
    roughness: 0.92,
  });
}

export function roadMat() {
  return new THREE.MeshStandardMaterial({
    map: TEX.road(),
    roughness: 0.90,
  });
}

const WALL_TYPES = ['cream', 'peach', 'lavender', 'mint'];
const ROOF_TYPES = ['pink', 'cream', 'green'];
const SIGN_KEYS  = Object.keys(TEX.sign);

export function randomWallMat(i) {
  return wallMat(WALL_TYPES[i % WALL_TYPES.length]);
}
export function randomRoofMat(i) {
  return roofMat(ROOF_TYPES[i % ROOF_TYPES.length]);
}
export function randomSignTex(i) {
  return TEX.sign[SIGN_KEYS[i % SIGN_KEYS.length]]();
}
