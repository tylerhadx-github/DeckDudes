import * as THREE from 'three'
import type { Planting } from '../types'
import { std } from './dispose'

export function buildPlant(plant: Planting) {
  const group = new THREE.Group()
  group.position.set(plant.x, 0, plant.z)
  group.rotation.y = plant.rot
  group.scale.setScalar(plant.scale)
  group.userData.plantId = plant.id

  if (plant.kind === 'tree') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.6, 7), std('#6b4423'))
    trunk.position.y = 0.8
    trunk.castShadow = true
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 0), std('#3f7a3a'))
    crown.position.y = 2.15
    crown.castShadow = true
    const crown2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.8, 0), std('#4f8d45'))
    crown2.position.set(0.45, 2.45, 0.1)
    crown2.castShadow = true
    group.add(trunk, crown, crown2)
  } else {
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), std('#4d7d3a'))
    bush.position.y = 0.45
    bush.castShadow = true
    group.add(bush)
  }

  group.traverse((child) => {
    child.userData.plantId = plant.id
  })
  return group
}

export function buildPlants(plants: Planting[]) {
  const group = new THREE.Group()
  for (const plant of plants) group.add(buildPlant(plant))
  return group
}
