import * as THREE from 'three'
import { housePack } from '../data/houses'
import type { HouseId, LonLat } from '../types'
import { box, std } from './dispose'
import type { AttachFrame, BuiltHouse } from './houses'

const SIDING = std('#d4c4aa')
const ROOF = std('#4d5560', { roughness: 0.55 })
const GLASS = std('#8eb7d4', { roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.72 })
const TRIM = std('#f3eee4')

function toLocal(points: LonLat[]) {
  const lat0 = points.reduce((sum, p) => sum + p.lat, 0) / points.length
  const lon0 = points.reduce((sum, p) => sum + p.lon, 0) / points.length
  const mx = 111320 * Math.cos((lat0 * Math.PI) / 180)
  const my = 110540
  const local = points.map((p) => new THREE.Vector2((p.lon - lon0) * mx, -(p.lat - lat0) * my))
  if (local.length > 2 && local[0].distanceTo(local[local.length - 1]) < 0.05) local.pop()
  return local
}

function area(points: THREE.Vector2[]) {
  let sum = 0
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i]
    const b = points[(i + 1) % points.length]
    sum += a.x * b.y - b.x * a.y
  }
  return sum / 2
}

function simplify(points: THREE.Vector2[]) {
  if (points.length < 4) return points
  const kept: THREE.Vector2[] = []
  for (let i = 0; i < points.length; i += 1) {
    const prev = points[(i - 1 + points.length) % points.length]
    const curr = points[i]
    const next = points[(i + 1) % points.length]
    const v1 = curr.clone().sub(prev).normalize()
    const v2 = next.clone().sub(curr).normalize()
    if (Math.abs(v1.dot(v2)) < 0.995) kept.push(curr)
  }
  return kept.length >= 3 ? kept : points
}

export function footprintWallCount(points: LonLat[] | null) {
  if (!points?.length) return 4
  return simplify(toLocal(points)).length
}

export function buildFootprintHouse(
  points: LonLat[],
  houseType: HouseId,
  attachEdge: number,
  heightOverride: number | null,
): BuiltHouse {
  const pack = housePack(houseType)
  let ring = simplify(toLocal(points))
  if (area(ring) < 0) ring = ring.slice().reverse()

  const shape = new THREE.Shape(ring)
  const wallH = heightOverride && heightOverride > 2.2 ? Math.min(heightOverride, 12) : pack.wallHeightM + (pack.walkout ? pack.firstFloorM : 0)
  const geom = new THREE.ExtrudeGeometry(shape, { depth: wallH, bevelEnabled: false })
  geom.rotateX(-Math.PI / 2)
  const mesh = new THREE.Mesh(geom, SIDING)
  mesh.castShadow = true
  mesh.receiveShadow = true

  const group = new THREE.Group()
  group.add(mesh)

  const bounds = new THREE.Box2().setFromPoints(ring)
  const size = bounds.getSize(new THREE.Vector2())
  const center = bounds.getCenter(new THREE.Vector2())
  const roofShape = new THREE.Shape()
  roofShape.moveTo(-size.x / 2 - 0.3, 0)
  roofShape.lineTo(0, 1.7)
  roofShape.lineTo(size.x / 2 + 0.3, 0)
  roofShape.closePath()
  const roofGeom = new THREE.ExtrudeGeometry(roofShape, { depth: size.y + 0.6, bevelEnabled: false })
  roofGeom.translate(0, 0, -(size.y + 0.6) / 2)
  const roof = new THREE.Mesh(roofGeom, ROOF)
  roof.position.set(center.x, wallH, center.y)
  roof.castShadow = true
  group.add(roof)

  const count = ring.length
  const edge = ((attachEdge % count) + count) % count
  const a = ring[edge]
  const b = ring[(edge + 1) % count]
  const tangent2 = b.clone().sub(a)
  const length = tangent2.length()
  tangent2.normalize()
  const normal2 = new THREE.Vector2(tangent2.y, -tangent2.x)
  const mid = a.clone().add(b).multiplyScalar(0.5)
  const outward = mid.clone().add(normal2)
  if (Math.abs(area(ring)) > 0) {
    const center = new THREE.Vector2()
    ring.forEach((p) => center.add(p))
    center.multiplyScalar(1 / ring.length)
    if (outward.distanceTo(center) < mid.distanceTo(center)) normal2.negate()
  }

  const floorY = pack.walkout ? Math.min(pack.firstFloorM, wallH - 2.2) : pack.firstFloorM
  const door = box(1.9, 2.15, 0.08, mid.x + normal2.x * 0.06, floorY + 1.08, mid.y + normal2.y * 0.06, GLASS, false)
  door.lookAt(door.position.x + normal2.x, door.position.y, door.position.z + normal2.y)
  group.add(door)
  group.add(box(0.2, wallH, 0.2, mid.x, wallH / 2, mid.y, TRIM, false))

  const attach: AttachFrame = {
    origin: new THREE.Vector3(mid.x, 0, mid.y),
    tangent: new THREE.Vector3(tangent2.x, 0, tangent2.y),
    normal: new THREE.Vector3(normal2.x, 0, normal2.y),
    length,
    floorY,
    wallCount: count,
  }
  return { group, attach }
}
