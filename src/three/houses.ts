import * as THREE from 'three'
import { housePack } from '../data/houses'
import type { GarageSide, HouseId } from '../types'
import { box, std } from './dispose'

export interface AttachFrame {
  origin: THREE.Vector3
  tangent: THREE.Vector3
  normal: THREE.Vector3
  length: number
  floorY: number
  wallCount: number
}

export interface BuiltHouse {
  group: THREE.Group
  attach: AttachFrame
}

const SIDING = std('#d9cbb3')
const SIDING_ALT = std('#c5b49a')
const TRIM = std('#f3eee4')
const ROOF = std('#4d5560', { roughness: 0.55 })
const GLASS = std('#8eb7d4', { roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.72 })
const DOOR = std('#6b3f24')
const FOUNDATION = std('#8d8680')

function gableRoof(width: number, depth: number, wallH: number, rise: number, yBase: number) {
  const shape = new THREE.Shape()
  shape.moveTo(-width / 2 - 0.25, 0)
  shape.lineTo(0, rise)
  shape.lineTo(width / 2 + 0.25, 0)
  shape.closePath()
  const geom = new THREE.ExtrudeGeometry(shape, { depth: depth + 0.5, bevelEnabled: false })
  geom.translate(0, 0, -(depth + 0.5) / 2)
  const mesh = new THREE.Mesh(geom, ROOF)
  mesh.position.y = yBase + wallH
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

function windows(group: THREE.Group, width: number, y: number, z: number, count: number) {
  const span = width * 0.7
  for (let i = 0; i < count; i += 1) {
    const x = -span / 2 + (span / Math.max(count - 1, 1)) * i
    group.add(box(1.15, 1.15, 0.08, x, y, z, GLASS, false))
    group.add(box(1.28, 1.28, 0.05, x, y, z - 0.02, TRIM, false))
  }
}

function patioDoor(group: THREE.Group, x: number, y: number, z: number) {
  group.add(box(1.9, 2.15, 0.08, x, y + 1.08, z, GLASS, false))
  group.add(box(2.05, 2.28, 0.05, x, y + 1.08, z - 0.02, TRIM, false))
  group.add(box(0.06, 2.15, 0.1, x, y + 1.08, z + 0.02, TRIM, false))
}

function garageMass(group: THREE.Group, side: GarageSide, houseW: number, depth: number, y0: number) {
  const dir = side === 'right' ? 1 : -1
  const gw = 6.4
  const gd = 6.6
  const x = dir * (houseW / 2 + gw / 2 - 0.2)
  group.add(box(gw, 2.6, gd, x, y0 + 1.3, -depth / 2 + gd / 2, SIDING_ALT))
  group.add(box(gw * 0.72, 2.05, 0.08, x, y0 + 1.15, -depth / 2 + 0.04, std('#d7d2c8')))
  const roof = gableRoof(gw, gd, 2.6, 1.3, y0)
  roof.position.x = x
  roof.position.z = -depth / 2 + gd / 2
  group.add(roof)
}

export function buildPackHouse(id: HouseId, garageSide: GarageSide): BuiltHouse {
  const pack = housePack(id)
  const group = new THREE.Group()
  const y0 = pack.walkout ? pack.firstFloorM : 0
  const wallH = pack.wallHeightM
  const w = pack.widthM
  const d = pack.depthM

  if (pack.walkout) {
    group.add(box(w, pack.firstFloorM, d, 0, pack.firstFloorM / 2, 0, FOUNDATION))
    group.add(box(1.6, 2.1, 0.08, 0, 1.05, d / 2 + 0.02, DOOR, false))
  }

  group.add(box(w, wallH, d, 0, y0 + wallH / 2, 0, SIDING))

  let rise = 1.8
  if (id === 'cape_cod' || id === 'minimal_traditional') rise = 2.6
  if (id === 'colonial' || id === 'two_story') rise = 2.1
  if (id === 'ranch' || id === 'ranch_garage' || id === 'walkout_ranch') rise = 1.55
  group.add(gableRoof(w, d, wallH, rise, y0))

  if (id === 'split_level') {
    group.add(box(w * 0.48, 2.5, d * 0.92, -w * 0.24, 1.25, 0.1, SIDING_ALT))
    group.add(gableRoof(w * 0.5, d * 0.92, 2.5, 1.2, 0))
    group.children[group.children.length - 1].position.x = -w * 0.24
  }

  if (id === 'bilevel') {
    group.add(box(1.3, 2.1, 0.08, -w * 0.18, 1.5, -d / 2 - 0.02, DOOR, false))
  }

  if (id === 'craftsman') {
    group.add(box(w * 0.7, 0.18, 1.8, 0, y0 + 2.35, -d / 2 - 0.8, TRIM))
    group.add(box(0.22, 2.2, 0.22, -w * 0.28, y0 + 1.1, -d / 2 - 1.5, TRIM))
    group.add(box(0.22, 2.2, 0.22, w * 0.28, y0 + 1.1, -d / 2 - 1.5, TRIM))
  }

  if (id === 'cape_cod' || id === 'minimal_traditional') {
    group.add(box(1.3, 1.1, 1.1, -w * 0.22, y0 + wallH + 0.7, -d / 2 + 0.2, SIDING))
    group.add(box(1.3, 1.1, 1.1, w * 0.22, y0 + wallH + 0.7, -d / 2 + 0.2, SIDING))
  }

  if (id === 'colonial') {
    group.add(box(1.2, 2.2, 0.08, 0, y0 + 1.15, -d / 2 - 0.02, DOOR, false))
    group.add(box(0.18, 2.6, 0.18, -0.8, y0 + 1.3, -d / 2 - 0.12, TRIM))
    group.add(box(0.18, 2.6, 0.18, 0.8, y0 + 1.3, -d / 2 - 0.12, TRIM))
  }

  windows(group, w, y0 + wallH * 0.55, -d / 2 - 0.03, id === 'colonial' || id === 'two_story' ? 4 : 3)
  if (id === 'two_story' || id === 'colonial' || id === 'split_level') {
    windows(group, w, y0 + wallH * 0.82, d / 2 + 0.03, 3)
  }

  const floorY = pack.walkout ? pack.firstFloorM : pack.firstFloorM
  patioDoor(group, 0, floorY, d / 2 + 0.03)

  if (pack.garage) garageMass(group, garageSide, w, d, pack.walkout ? 0 : 0)

  const attach: AttachFrame = {
    origin: new THREE.Vector3(0, 0, d / 2),
    tangent: new THREE.Vector3(1, 0, 0),
    normal: new THREE.Vector3(0, 0, 1),
    length: w,
    floorY,
    wallCount: 4,
  }
  return { group, attach }
}
