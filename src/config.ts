function envString(key: keyof ImportMetaEnv): string {
  const v = import.meta.env[key]
  return typeof v === 'string' ? v : ''
}

/** Empty string = use procedural cake town only. */
export const TOWN_GLB_URL = envString('VITE_TOWN_GLB').trim()
