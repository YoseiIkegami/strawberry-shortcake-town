/// <reference types="vite/client" />

interface ImportMetaEnv {
  /**
   * GLB served from /public, e.g. put file at public/models/town.glb and set:
   * VITE_TOWN_GLB=/models/town.glb
   */
  readonly VITE_TOWN_GLB?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
