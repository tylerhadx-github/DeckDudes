import * as THREE from 'three'
import { FLOORING } from '../data/defaults'
import type { DeckDesign } from '../types'
import { box, std } from './dispose'
import type { AttachFrame } from './houses'

const FT = 0.3048

function boardTexture(color: string, alongWidth: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 256, 256)
  ctx.strokeStyle = 'rgba(40, 24, 12, 0.28)'
  ctx.lineWidth = 2
  for (let i = 0; i <= 256; i += 16) {
    ctx.beginPath()
    if (alongWidth) {
      ctx.moveTo(0, i)
      ctx.lineTo(256, i)
    } else {
      ctx.moveTo(i, 0)
      ctx.lineTo(i, 256)
    }
    ctx.stroke()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(4, 4)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function addRail(
  group: THREE.Group,
  from: THREE.Vector3,
  to: THREE.Vector3,
  y: number,
  height: number,
  railing: DeckDesign['railing'],
  postStyle: DeckDesign['postStyle'],
) {
  if (railing === 'none') return
  const dir = to.clone().sub(from)
  const length = dir.length()
  if (length < 0.3) return
  dir.normalize()
  const posts = Math.max(2, Math.round(length / 1.6) + 1)
  const postMat = railing === 'wood' ? std('#8a5a32') : std('#2c3138', { metalness: 0.45, roughness: 0.35 })
  const railMat = railing === 'wood' ? std('#a56b3c') : std('#1f242b', { metalness: 0.5, roughness: 0.3 })
  for (let i = 0; i < posts; i += 1) {
    const p = from.clone().lerp(to, i / (posts - 1))
    const postH = height
    const post = postStyle === 'turned'
      ? new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, postH, 8), postMat)
      : new THREE.Mesh(new THREE.BoxGeometry(0.09, postH, 0.09), postMat)
    post.position.set(p.x, y + postH / 2, p.z)
    post.castShadow = true
    group.add(post)
  }
  const mid = from.clone().lerp(to, 0.5)
  const top = box(length, 0.06, 0.08, mid.x, y + height, mid.z, railMat)
  top.lookAt(to.x, y + height, to.z)
  top.rotateY(Math.PI / 2)
  group.add(top)

  if (railing === 'cable') {
    const cableMat = std('#c5c8cc', { metalness: 0.7, roughness: 0.25 })
    for (let c = 1; c <= 4; c += 1) {
      const cable = box(length, 0.015, 0.015, mid.x, y + (height * c) / 5, mid.z, cableMat, false)
      cable.lookAt(to.x, y + (height * c) / 5, to.z)
      cable.rotateY(Math.PI / 2)
      group.add(cable)
    }
  } else {
    const balusters = Math.max(2, Math.round(length / 0.14))
    for (let i = 1; i < balusters; i += 1) {
      const p = from.clone().lerp(to, i / balusters)
      group.add(box(0.03, height - 0.12, 0.03, p.x, y + height / 2, p.z, railMat, false))
    }
  }
}

function addStairs(
  group: THREE.Group,
  start: THREE.Vector3,
  normal: THREE.Vector3,
  tangent: THREE.Vector3,
  deckY: number,
  run: DeckDesign['stairs'],
  railing: DeckDesign['railing'],
  postStyle: DeckDesign['postStyle'],
  railH: number,
) {
  if (run === 'none' || deckY < 0.25) return
  const steps = run === 'short' ? Math.max(3, Math.round(deckY / 0.19)) : Math.max(5, Math.round(deckY / 0.18))
  const tread = run === 'short' ? 0.28 : 0.3
  const rise = deckY / steps
  const width = 1.15
  const mat = std('#b08958')
  for (let i = 0; i < steps; i += 1) {
    const y = deckY - rise * (i + 0.5)
    const dist = 0.2 + tread * (i + 0.5)
    const pos = start.clone().add(normal.clone().multiplyScalar(dist))
    const step = box(width, rise, tread, pos.x, y, pos.z, mat)
    step.lookAt(pos.x + normal.x, y, pos.z + normal.z)
    group.add(step)
  }
  if (railing !== 'none') {
    const leftStart = start.clone().add(tangent.clone().multiplyScalar(-width / 2))
    const leftEnd = leftStart.clone().add(normal.clone().multiplyScalar(tread * steps))
    addRail(group, leftStart, leftEnd, 0, railH, railing, postStyle)
    const rightStart = start.clone().add(tangent.clone().multiplyScalar(width / 2))
    const rightEnd = rightStart.clone().add(normal.clone().multiplyScalar(tread * steps))
    addRail(group, rightStart, rightEnd, 0, railH, railing, postStyle)
  }
}

export function buildDeck(design: DeckDesign, attach: AttachFrame) {
  const group = new THREE.Group()
  const width = design.widthFt * FT
  const depth = design.depthFt * FT
  const height = Math.max(design.heightFt * FT, attach.floorY || 0.3)
  const floor = FLOORING.find((item) => item.id === design.flooring)?.color ?? '#8a5a32'
  const texture = boardTexture(floor, design.boardDir === 'width')
  const deckMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: texture,
    roughness: 0.62,
  })
  const fasciaMat = std(design.fascia)
  const frameMat = std('#6b4a2e')

  const origin = attach.origin.clone()
  const tangent = attach.tangent.clone().normalize()
  const normal = attach.normal.clone().normalize()
  const doorShift = (design.doorOffset - 0.5) * Math.min(attach.length * 0.55, width * 0.4)
  const center = origin.clone().add(tangent.clone().multiplyScalar(doorShift)).add(normal.clone().multiplyScalar(depth / 2 + 0.04))

  const slab = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, depth), deckMat)
  slab.position.copy(center)
  slab.position.y = height
  slab.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal)
  slab.castShadow = true
  slab.receiveShadow = true
  group.add(slab)

  const fascia = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.18, depth + 0.08), fasciaMat)
  fascia.position.copy(center)
  fascia.position.y = height - 0.1
  fascia.quaternion.copy(slab.quaternion)
  fascia.castShadow = true
  group.add(fascia)

  const corners = [
    center.clone().add(tangent.clone().multiplyScalar(-width / 2)).add(normal.clone().multiplyScalar(-depth / 2)),
    center.clone().add(tangent.clone().multiplyScalar(width / 2)).add(normal.clone().multiplyScalar(-depth / 2)),
    center.clone().add(tangent.clone().multiplyScalar(width / 2)).add(normal.clone().multiplyScalar(depth / 2)),
    center.clone().add(tangent.clone().multiplyScalar(-width / 2)).add(normal.clone().multiplyScalar(depth / 2)),
  ]

  if (height > 0.4) {
    for (const corner of corners) {
      const post = box(0.16, height, 0.16, corner.x, height / 2, corner.z, frameMat)
      group.add(post)
      group.add(box(0.38, 0.12, 0.38, corner.x, 0.06, corner.z, std('#8d8680')))
    }
  }

  if (design.shape === 'L' || design.shape === 'wrap') {
    const wingW = Math.min(width * 0.38, 2.4)
    const wingD = depth * 0.72
    const side = 1
    const wingCenter = origin
      .clone()
      .add(tangent.clone().multiplyScalar(side * (width / 2 + wingW / 2 - 0.1)))
      .add(normal.clone().multiplyScalar(wingD / 2 + 0.04))
    const wing = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.12, wingD), deckMat)
    wing.position.copy(wingCenter)
    wing.position.y = height
    wing.quaternion.copy(slab.quaternion)
    wing.castShadow = true
    group.add(wing)
    if (design.shape === 'wrap') {
      const other = wingCenter.clone().add(tangent.clone().multiplyScalar(-width - wingW + 0.2))
      const wing2 = wing.clone()
      wing2.position.copy(other)
      wing2.position.y = height
      group.add(wing2)
    }
  }

  const railH = design.railHeightFt * FT
  addRail(group, corners[3], corners[2], height, railH, design.railing, design.postStyle)
  addRail(group, corners[0], corners[3], height, railH, design.railing, design.postStyle)
  addRail(group, corners[1], corners[2], height, railH, design.railing, design.postStyle)

  let stairOrigin = corners[3].clone().lerp(corners[2], 0.5)
  if (design.stairSide === 'left') stairOrigin = corners[3].clone().lerp(corners[2], 0.22)
  if (design.stairSide === 'right') stairOrigin = corners[3].clone().lerp(corners[2], 0.78)
  addStairs(group, stairOrigin, normal, tangent, height, design.stairs, design.railing, design.postStyle, railH)

  const doorPos = origin.clone().add(tangent.clone().multiplyScalar(doorShift)).add(normal.clone().multiplyScalar(0.05))
  const door = box(1.85, 2.1, 0.06, doorPos.x, height + 1.05, doorPos.z, std('#9ec4dc', { transparent: true, opacity: 0.7, roughness: 0.12 }), false)
  door.quaternion.copy(slab.quaternion)
  group.add(door)

  return group
}
