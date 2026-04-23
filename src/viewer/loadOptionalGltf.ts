import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

export interface LoadedGltf {
  root: THREE.Object3D
  mixer: THREE.AnimationMixer | null
  update: (deltaSec: number) => void
  dispose: () => void
}

export async function loadOptionalGltf(url: string): Promise<LoadedGltf | null> {
  if (!url) {
    return null
  }
  const loader = new GLTFLoader()
  try {
    const gltf = await loader.loadAsync(url)
    const root = gltf.scene
    root.traverse((obj) => {
      const o = obj as THREE.Mesh
      if (o.isMesh) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })

    let mixer: THREE.AnimationMixer | null = null
    if (gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(root)
      for (const clip of gltf.animations) {
        mixer.clipAction(clip).reset().play()
      }
    }

    return {
      root,
      mixer,
      update(deltaSec: number) {
        mixer?.update(deltaSec)
      },
      dispose() {
        if (mixer) {
          mixer.stopAllAction()
        }
        root.traverse((obj) => {
          const o = obj as THREE.Mesh
          if (o.isMesh) {
            o.geometry.dispose()
            const mat = o.material
            if (Array.isArray(mat)) {
              mat.forEach((m) => m.dispose())
            } else {
              mat.dispose()
            }
          }
        })
      },
    }
  } catch {
    return null
  }
}
