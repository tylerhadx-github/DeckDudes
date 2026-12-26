import * as THREE from 'three'
import type { DeckDesign } from '../types'
import { makeDeckMaterial } from './deckMaterials'
import { box, std } from './dispose'
import type { AttachFrame } from './houses'

const FT = 0.3048
const BOARD = 0.14
const GAP = 0.006
const BOARD_THICK = 0.028

function hash(n: number) {
  const x = Math.sin(n * 127.1) * 43758.5453
  return x - Math.floor(x)
}

function shiftBoardUVs(mesh: THREE.Mesh, seed: number) {
  const uv = mesh.geometry.getAttribute('uv')
  if (!uv) return
  const du = hash(seed) * 0.85
  const dv = hash(seed + 4.2) * 0.35
  for (let i = 0; i < uv.count; i += 1) {
    uv.setXY(i, uv.getX(i) + du, uv.getY(i) + dv)
  }
  uv.needsUpdate = true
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
    const post = postStyle === 'turned'
      ? new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, height, 8), postMat)
      : new THREE.Mesh(new THREE.BoxGeometry(0.09, height, 0.09), postMat)
    post.position.set(p.x, y + height / 2, p.z)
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

function addBoards(
  group: THREE.Group,
  center: THREE.Vector3,
  tangent: THREE.Vector3,
  normal: THREE.Vector3,
  width: number,
  depth: number,
  y: number,
  boardDir: DeckDesign['boardDir'],
  material: THREE.Material,
  quaternion: THREE.Quaternion,
) {
  const alongWidth = boardDir === 'width'
  const span = alongWidth ? depth : width
  const count = Math.max(1, Math.floor((span + GAP) / (BOARD + GAP)))
  const used = count * BOARD + (count - 1) * GAP
  const start = -used / 2 + BOARD / 2
  for (let i = 0; i < count; i += 1) {
    const offset = start + i * (BOARD + GAP)
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(alongWidth ? width : BOARD, BOARD_THICK, alongWidth ? BOARD : depth),
      material,
    )
    const pos = center.clone()
    if (alongWidth) pos.add(normal.clone().multiplyScalar(offset))
    else pos.add(tangent.clone().multiplyScalar(offset))
    board.position.copy(pos)
    board.position.y = y
    board.quaternion.copy(quaternion)
    board.castShadow = true
    board.receiveShadow = true
    shiftBoardUVs(board, i * 17 + width * 3 + depth)
    group.add(board)
  }
}

function addStairs(
  group: THREE.Group,
  start: THREE.Vector3,
  normal: THREE.Vector3,
  tangent: THREE.Vector3,
  deckY: number,
  run: DeckDesign['stairs'],
  turn: DeckDesign['stairTurn'],
  stairSide: DeckDesign['stairSide'],
  railing: DeckDesign['railing'],
  postStyle: DeckDesign['postStyle'],
  railH: number,
  material: THREE.Material,
) {
  if (run === 'none' || deckY < 0.25) return 0
  const steps = run === 'short' ? Math.max(3, Math.round(deckY / 0.19)) : Math.max(5, Math.round(deckY / 0.18))
  const tread = run === 'short' ? 0.28 : 0.3
  const rise = deckY / steps
  const width = 1.15
  const turnDir = stairSide === 'right' ? -1 : 1
  const firstRun = turn === 'corner' ? Math.max(2, Math.ceil(steps / 2)) : steps
  for (let i = 0; i < firstRun; i += 1) {
    const y = deckY - rise * (i + 0.5)
    const dist = 0.18 + tread * (i + 0.5)
    const pos = start.clone().add(normal.clone().multiplyScalar(dist))
    const step = new THREE.Mesh(new THREE.BoxGeometry(width, Math.max(rise, 0.04), tread - 0.01), material)
    step.position.set(pos.x, y, pos.z)
    step.lookAt(pos.x + normal.x, y, pos.z + normal.z)
    step.castShadow = true
    step.receiveShadow = true
    group.add(step)
  }
  if (turn === 'corner') {
    const landingY = deckY - rise * firstRun
    const landingDist = 0.18 + tread * firstRun + width / 2
    const landing = start.clone().add(normal.clone().multiplyScalar(landingDist))
    const pad = new THREE.Mesh(new THREE.BoxGeometry(width, 0.08, width), material)
    pad.position.set(landing.x, landingY, landing.z)
    pad.castShadow = true
    pad.receiveShadow = true
    group.add(pad)
    const second = steps - firstRun
    for (let i = 0; i < second; i += 1) {
      const y = landingY - rise * (i + 0.5)
      const pos = landing.clone().add(tangent.clone().multiplyScalar(turnDir * (width / 2 + tread * (i + 0.5))))
      const step = new THREE.Mesh(new THREE.BoxGeometry(tread - 0.01, Math.max(rise, 0.04), width), material)
      step.position.set(pos.x, y, pos.z)
      step.lookAt(pos.x + tangent.x * turnDir, y, pos.z + tangent.z * turnDir)
      step.castShadow = true
      step.receiveShadow = true
      group.add(step)
    }
  }
  if (railing !== 'none') {
    const runLen = tread * steps
    const leftStart = start.clone().add(tangent.clone().multiplyScalar(-width / 2))
    const rightStart = start.clone().add(tangent.clone().multiplyScalar(width / 2))
    for (const sideStart of [leftStart, rightStart]) {
      const sideEnd = sideStart.clone().add(normal.clone().multiplyScalar(runLen))
      const posts = steps + 1
      for (let i = 0; i < posts; i += 1) {
        const t = i / (posts - 1)
        const p = sideStart.clone().lerp(sideEnd, t)
        const y = deckY * (1 - t)
        const postMat = railing === 'wood' ? std('#8a5a32') : std('#2c3138', { metalness: 0.45, roughness: 0.35 })
        const post = postStyle === 'turned'
          ? new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, railH, 12), postMat)
          : new THREE.Mesh(new THREE.BoxGeometry(0.03, railH, 0.03), postMat)
        post.position.set(p.x, y + railH / 2, p.z)
        post.castShadow = true
        group.add(post)
      }
      const railMat = railing === 'wood' ? std('#a56b3c') : std('#1f242b', { metalness: 0.5, roughness: 0.3 })
      const topStart = sideStart.clone()
      topStart.y = deckY + railH
      const topEnd = sideStart.clone().add(normal.clone().multiplyScalar(runLen))
      topEnd.y = railH
      const rail = box(topStart.distanceTo(topEnd), 0.05, 0.06, 0, 0, 0, railMat)
      rail.position.copy(topStart).lerp(topEnd, 0.5)
      rail.lookAt(topEnd)
      rail.rotateY(Math.PI / 2)
      group.add(rail)
    }
  }
  return width
}

export function buildDeck(design: DeckDesign, attach: AttachFrame) {
  const group = new THREE.Group()
  const width = design.widthFt * FT
  const depth = design.depthFt * FT
  const height = Math.max(design.heightFt * FT, attach.floorY || 0.3)
  const alongWidth = design.boardDir === 'width'
  const deckMat = makeDeckMaterial(design.flooring, alongWidth)
  const grainRepeat = alongWidth ? Math.max(width / 1.15, 1) : Math.max(depth / 1.15, 1)
  for (const map of [deckMat.map, deckMat.bumpMap, deckMat.roughnessMap]) {
    map?.repeat.set(grainRepeat, 1)
  }
  const fasciaMat = std(design.fascia)
  const frameMat = std('#6b4a2e')
  const joistMat = std('#5c4634')

  const origin = attach.origin.clone()
  const tangent = attach.tangent.clone().normalize()
  const normal = attach.normal.clone().normalize()
  const doorShift = (design.doorOffset - 0.5) * Math.min(attach.length * 0.55, width * 0.4)
  const center = origin.clone().add(tangent.clone().multiplyScalar(doorShift)).add(normal.clone().multiplyScalar(depth / 2 + 0.04))
  const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal)

  const joists = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, 0.1, depth - 0.04), joistMat)
  joists.position.copy(center)
  joists.position.y = height - 0.06
  joists.quaternion.copy(quaternion)
  joists.receiveShadow = true
  group.add(joists)

  addBoards(group, center, tangent, normal, width, depth, height, design.boardDir, deckMat, quaternion)

  const fascia = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.18, depth + 0.08), fasciaMat)
  fascia.position.copy(center)
  fascia.position.y = height - 0.12
  fascia.quaternion.copy(quaternion)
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
      group.add(box(0.16, height, 0.16, corner.x, height / 2, corner.z, frameMat))
      group.add(box(0.38, 0.12, 0.38, corner.x, 0.06, corner.z, std('#8d8680')))
    }
  }

  const addSection = (sectionCenter: THREE.Vector3, sectionW: number, sectionD: number) => {
    const joist = new THREE.Mesh(new THREE.BoxGeometry(sectionW - 0.04, 0.1, sectionD - 0.04), joistMat)
    joist.position.copy(sectionCenter)
    joist.position.y = height - 0.06
    joist.quaternion.copy(quaternion)
    joist.receiveShadow = true
    group.add(joist)
    addBoards(group, sectionCenter, tangent, normal, sectionW, sectionD, height, design.boardDir, deckMat, quaternion)
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(sectionW + 0.08, 0.18, sectionD + 0.08), fasciaMat)
    skirt.position.copy(sectionCenter)
    skirt.position.y = height - 0.12
    skirt.quaternion.copy(quaternion)
    skirt.castShadow = true
    group.add(skirt)
    if (height > 0.4) {
      const sectionCorners = [
        sectionCenter.clone().add(tangent.clone().multiplyScalar(-sectionW / 2)).add(normal.clone().multiplyScalar(-sectionD / 2)),
        sectionCenter.clone().add(tangent.clone().multiplyScalar(sectionW / 2)).add(normal.clone().multiplyScalar(-sectionD / 2)),
        sectionCenter.clone().add(tangent.clone().multiplyScalar(sectionW / 2)).add(normal.clone().multiplyScalar(sectionD / 2)),
        sectionCenter.clone().add(tangent.clone().multiplyScalar(-sectionW / 2)).add(normal.clone().multiplyScalar(sectionD / 2)),
      ]
      for (const corner of sectionCorners) {
        group.add(box(0.16, height, 0.16, corner.x, height / 2, corner.z, frameMat))
        group.add(box(0.38, 0.12, 0.38, corner.x, 0.06, corner.z, std('#8d8680')))
      }
    }
  }

  const railEdges: [THREE.Vector3, THREE.Vector3][] = []
  const frontLeft = corners[3]
  const frontRight = corners[2]

  if (design.shape === 'L') {
    const stemW = Math.min(Math.max(width * 0.38, 1.8), 2.6)
    const stemD = depth + Math.max(1.8, depth * 0.45)
    const stemCenter = origin
      .clone()
      .add(tangent.clone().multiplyScalar(doorShift + width / 2 + stemW / 2))
      .add(normal.clone().multiplyScalar(stemD / 2 + 0.04))
    addSection(stemCenter, stemW, stemD)
    const stemFrontLeft = corners[2].clone().add(normal.clone().multiplyScalar(stemD - depth))
    const stemFrontRight = stemFrontLeft.clone().add(tangent.clone().multiplyScalar(stemW))
    const stemHouseRight = corners[1].clone().add(tangent.clone().multiplyScalar(stemW))
    railEdges.push(
      [corners[0], corners[3]],
      [corners[2], stemFrontLeft],
      [stemFrontLeft, stemFrontRight],
      [stemFrontRight, stemHouseRight],
    )
  } else if (design.shape === 'wrap') {
    const wingW = Math.min(Math.max(width * 0.32, 1.7), 2.4)
    const wingD = Math.max(depth * 0.58, 1.8)
    const leftCenter = origin
      .clone()
      .add(tangent.clone().multiplyScalar(doorShift - width / 2 - wingW / 2))
      .add(normal.clone().multiplyScalar(wingD / 2 + 0.04))
    const rightCenter = origin
      .clone()
      .add(tangent.clone().multiplyScalar(doorShift + width / 2 + wingW / 2))
      .add(normal.clone().multiplyScalar(wingD / 2 + 0.04))
    addSection(leftCenter, wingW, wingD)
    addSection(rightCenter, wingW, wingD)
    const leftHouse = corners[0].clone().add(tangent.clone().multiplyScalar(-wingW))
    const leftFront = leftHouse.clone().add(normal.clone().multiplyScalar(wingD))
    const leftJoin = corners[0].clone().add(normal.clone().multiplyScalar(wingD))
    const rightHouse = corners[1].clone().add(tangent.clone().multiplyScalar(wingW))
    const rightFront = rightHouse.clone().add(normal.clone().multiplyScalar(wingD))
    const rightJoin = corners[1].clone().add(normal.clone().multiplyScalar(wingD))
    railEdges.push(
      [leftHouse, leftFront],
      [leftFront, leftJoin],
      [leftJoin, corners[3]],
      [corners[2], rightJoin],
      [rightJoin, rightFront],
      [rightFront, rightHouse],
    )
  } else {
    railEdges.push([corners[0], corners[3]], [corners[1], corners[2]])
  }

  const railH = design.railHeightFt * FT
  let stairT = 0.5
  if (design.stairSide === 'left') stairT = 0.22
  if (design.stairSide === 'right') stairT = 0.78
  const stairOrigin = frontLeft.clone().lerp(frontRight, stairT)
  const stairWidth = design.stairs === 'none' || height < 0.25 ? 0 : 1.15

  for (const [from, to] of railEdges) addRail(group, from, to, height, railH, design.railing, design.postStyle)
  if (stairWidth > 0 && design.railing !== 'none') {
    const front = frontRight.clone().sub(frontLeft)
    const frontLen = front.length()
    front.normalize()
    const gap = stairWidth / 2 + 0.05
    const gapCenter = stairT * frontLen
    const leftEnd = frontLeft.clone().add(front.clone().multiplyScalar(Math.max(0.2, gapCenter - gap)))
    const rightStart = frontLeft.clone().add(front.clone().multiplyScalar(Math.min(frontLen - 0.2, gapCenter + gap)))
    addRail(group, frontLeft, leftEnd, height, railH, design.railing, design.postStyle)
    addRail(group, rightStart, frontRight, height, railH, design.railing, design.postStyle)
  } else {
    addRail(group, frontLeft, frontRight, height, railH, design.railing, design.postStyle)
  }

  addStairs(group, stairOrigin, normal, tangent, height, design.stairs, design.stairTurn, design.stairSide, design.railing, design.postStyle, railH, deckMat)

  if (design.covered) {
    const coverH = 2.45
    const roofMat = std('#5c4638', { roughness: 0.7 })
    const beamMat = std('#6b4a2e')
    const addCover = (coverCenter: THREE.Vector3, coverW: number, coverD: number) => {
      const coverCorners = [
        coverCenter.clone().add(tangent.clone().multiplyScalar(-coverW / 2)).add(normal.clone().multiplyScalar(-coverD / 2)),
        coverCenter.clone().add(tangent.clone().multiplyScalar(coverW / 2)).add(normal.clone().multiplyScalar(-coverD / 2)),
        coverCenter.clone().add(tangent.clone().multiplyScalar(coverW / 2)).add(normal.clone().multiplyScalar(coverD / 2)),
        coverCenter.clone().add(tangent.clone().multiplyScalar(-coverW / 2)).add(normal.clone().multiplyScalar(coverD / 2)),
      ]
      for (const corner of coverCorners) {
        group.add(box(0.14, coverH, 0.14, corner.x, height + coverH / 2, corner.z, beamMat))
      }
      const roof = new THREE.Mesh(new THREE.BoxGeometry(coverW + 0.7, 0.12, coverD + 0.7), roofMat)
      roof.position.copy(coverCenter)
      roof.position.y = height + coverH + 0.08
      roof.quaternion.copy(quaternion)
      roof.castShadow = true
      roof.receiveShadow = true
      group.add(roof)
    }
    addCover(center, width, depth)
    if (design.shape === 'L') {
      const stemW = Math.min(Math.max(width * 0.38, 1.8), 2.6)
      const stemD = depth + Math.max(1.8, depth * 0.45)
      addCover(
        origin.clone().add(tangent.clone().multiplyScalar(doorShift + width / 2 + stemW / 2)).add(normal.clone().multiplyScalar(stemD / 2 + 0.04)),
        stemW,
        stemD,
      )
    }
    if (design.shape === 'wrap') {
      const wingW = Math.min(Math.max(width * 0.32, 1.7), 2.4)
      const wingD = Math.max(depth * 0.58, 1.8)
      addCover(origin.clone().add(tangent.clone().multiplyScalar(doorShift - width / 2 - wingW / 2)).add(normal.clone().multiplyScalar(wingD / 2 + 0.04)), wingW, wingD)
      addCover(origin.clone().add(tangent.clone().multiplyScalar(doorShift + width / 2 + wingW / 2)).add(normal.clone().multiplyScalar(wingD / 2 + 0.04)), wingW, wingD)
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(width + 0.2, 0.12, 0.12), beamMat)
    beam.position.copy(center).add(normal.clone().multiplyScalar(depth / 2))
    beam.position.y = height + coverH
    beam.quaternion.copy(quaternion)
    group.add(beam)
  }

  const doorPos = origin.clone().add(tangent.clone().multiplyScalar(doorShift)).add(normal.clone().multiplyScalar(0.05))
  const door = box(1.85, 2.1, 0.06, doorPos.x, height + 1.05, doorPos.z, std('#9ec4dc', { transparent: true, opacity: 0.7, roughness: 0.12 }), false)
  door.quaternion.copy(quaternion)
  group.add(door)

  return group
}
