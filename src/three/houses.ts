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

interface HousePalette {
  siding: string
  alt: string
  roof: string
  trim: string
  door: string
}

export interface HouseMats {
  siding: THREE.MeshStandardMaterial
  sidingAlt: THREE.MeshStandardMaterial
  trim: THREE.MeshStandardMaterial
  roof: THREE.MeshStandardMaterial
  glass: THREE.MeshStandardMaterial
  door: THREE.MeshStandardMaterial
  foundation: THREE.MeshStandardMaterial
  garageDoor: THREE.MeshStandardMaterial
}

const PALETTES: Record<HouseId, HousePalette> = {
  ranch: { siding: '#c3b49c', alt: '#b5a58c', roof: '#3d3a36', trim: '#efeae1', door: '#5a4030' },
  ranch_garage: { siding: '#b8b2a7', alt: '#a8a297', roof: '#393c40', trim: '#f0ece5', door: '#4d453c' },
  split_level: { siding: '#a6a796', alt: '#969786', roof: '#3c3a35', trim: '#ebe6dd', door: '#534236' },
  bilevel: { siding: '#c1b5a3', alt: '#b2a593', roof: '#3f3b37', trim: '#eeeae3', door: '#594234' },
  walkout_ranch: { siding: '#c7b8a2', alt: '#b6a68e', roof: '#3a3834', trim: '#f1ece4', door: '#5b4030' },
  two_story: { siding: '#b2ada5', alt: '#a29d95', roof: '#34373b', trim: '#f2eee8', door: '#3e3935' },
  cape_cod: { siding: '#cfc5b5', alt: '#bfb4a3', roof: '#393632', trim: '#f4f0e8', door: '#49362c' },
  craftsman: { siding: '#8e8575', alt: '#7e7567', roof: '#3d3731', trim: '#e6ded1', door: '#593b28' },
  minimal_traditional: { siding: '#c4bfb5', alt: '#b4afa5', roof: '#3b3936', trim: '#efebe5', door: '#4b3f35' },
  colonial: { siding: '#d4cec3', alt: '#c5bfb3', roof: '#33363a', trim: '#f6f3ed', door: '#39312b' },
}

const canvasCache = new Map<string, HTMLCanvasElement>()

function hash(n: number) {
  const x = Math.sin(n * 127.1) * 43758.5453
  return x - Math.floor(x)
}

function fade(t: number) {
  return t * t * (3 - 2 * t)
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

function valueNoise(x: number, y: number, seed: number) {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = fade(x - x0)
  const fy = fade(y - y0)
  const v00 = hash(x0 * 17.3 + y0 * 41.9 + seed)
  const v10 = hash((x0 + 1) * 17.3 + y0 * 41.9 + seed)
  const v01 = hash(x0 * 17.3 + (y0 + 1) * 41.9 + seed)
  const v11 = hash((x0 + 1) * 17.3 + (y0 + 1) * 41.9 + seed)
  return lerp(lerp(v00, v10, fx), lerp(v01, v11, fx), fy)
}

function fbm(x: number, y: number, seed: number) {
  return valueNoise(x, y, seed) * 0.6 + valueNoise(x * 2.2, y * 2.2, seed + 9) * 0.4
}

function parseHex(hex: string) {
  const value = hex.replace('#', '')
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  }
}

function clampByte(value: number) {
  return Math.max(0, Math.min(255, Math.round(value)))
}

function cachedCanvas(key: string, width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const hit = canvasCache.get(key)
  if (hit) return hit
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (ctx) draw(ctx)
  canvasCache.set(key, canvas)
  return canvas
}

function textureFrom(canvas: HTMLCanvasElement, color = true) {
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 8
  texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace
  texture.needsUpdate = true
  return texture
}

function sidingCanvas(color: string, seed: number) {
  return cachedCanvas(`siding:${color}:${seed}`, 1024, 512, (ctx) => {
    const base = parseHex(color)
    const image = ctx.createImageData(1024, 512)
    const course = 46
    for (let y = 0; y < 512; y += 1) {
      const local = y % course
      const lap = local < 5 ? 0.62 : local > course - 4 ? 0.88 : 1
      const courseShift = (Math.floor(y / course) % 2) * 18
      for (let x = 0; x < 1024; x += 1) {
        const grain = fbm((x + courseShift) * 0.03, y * 0.08, seed)
        const shade = (grain - 0.5) * 16 + (lap - 1) * 70
        const i = (y * 1024 + x) * 4
        image.data[i] = clampByte(base.r + shade)
        image.data[i + 1] = clampByte(base.g + shade * 0.96)
        image.data[i + 2] = clampByte(base.b + shade * 0.9)
        image.data[i + 3] = 255
      }
    }
    ctx.putImageData(image, 0, 0)
  })
}

function roofCanvas(color: string, seed: number) {
  return cachedCanvas(`roof:${color}:${seed}`, 512, 512, (ctx) => {
    const base = parseHex(color)
    const image = ctx.createImageData(512, 512)
    const rowH = 28
    const tabW = 42
    for (let y = 0; y < 512; y += 1) {
      const row = Math.floor(y / rowH)
      const localY = y % rowH
      const offset = (row % 2) * (tabW / 2)
      for (let x = 0; x < 512; x += 1) {
        const localX = (x + offset) % tabW
        const tab = hash(row * 31 + Math.floor((x + offset) / tabW) * 17 + seed)
        const gap = localX < 1.6 || localY < 2.1 ? 0.42 : 1
        const grit = fbm(x * 0.12, y * 0.12, seed)
        const shade = 18 + (tab - 0.5) * 36 + (grit - 0.5) * 18 + (gap - 1) * 92 + (localY > rowH - 5 ? -22 : 0)
        const i = (y * 512 + x) * 4
        image.data[i] = clampByte(base.r + shade)
        image.data[i + 1] = clampByte(base.g + shade)
        image.data[i + 2] = clampByte(base.b + shade * 1.02)
        image.data[i + 3] = 255
      }
    }
    ctx.putImageData(image, 0, 0)
  })
}

function concreteCanvas(seed: number) {
  return cachedCanvas(`concrete:${seed}`, 512, 512, (ctx) => {
    const image = ctx.createImageData(512, 512)
    for (let y = 0; y < 512; y += 1) {
      for (let x = 0; x < 512; x += 1) {
        const n = fbm(x * 0.04, y * 0.04, seed)
        const pit = hash(x * 0.7 + y * 1.3 + seed) > 0.985 ? -22 : 0
        const v = 158 + (n - 0.5) * 26 + pit
        const i = (y * 512 + x) * 4
        image.data[i] = clampByte(v)
        image.data[i + 1] = clampByte(v - 3)
        image.data[i + 2] = clampByte(v - 8)
        image.data[i + 3] = 255
      }
    }
    ctx.putImageData(image, 0, 0)
  })
}

function glassCanvas() {
  return cachedCanvas('glass', 256, 256, (ctx) => {
    const gradient = ctx.createLinearGradient(0, 0, 40, 256)
    gradient.addColorStop(0, '#c5d8e4')
    gradient.addColorStop(0.35, '#8eafc2')
    gradient.addColorStop(0.7, '#6d8ea3')
    gradient.addColorStop(1, '#547484')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 256, 256)
    ctx.fillStyle = 'rgba(230, 240, 246, 0.18)'
    ctx.beginPath()
    ctx.moveTo(18, 0)
    ctx.lineTo(92, 0)
    ctx.lineTo(28, 256)
    ctx.lineTo(-20, 256)
    ctx.closePath()
    ctx.fill()
  })
}

function garageDoorCanvas() {
  return cachedCanvas('garage-door', 512, 384, (ctx) => {
    ctx.fillStyle = '#e4dfd6'
    ctx.fillRect(0, 0, 512, 384)
    for (let row = 0; row < 4; row += 1) {
      const y = 10 + row * 92
      ctx.fillStyle = '#d5cfc4'
      ctx.fillRect(16, y, 480, 80)
      ctx.strokeStyle = '#9f988c'
      ctx.lineWidth = 4
      ctx.strokeRect(16, y, 480, 80)
      ctx.fillStyle = '#c8c1b5'
      ctx.fillRect(28, y + 12, 456, 8)
      ctx.fillRect(28, y + 58, 456, 8)
    }
  })
}

function doorCanvas(color: string) {
  return cachedCanvas(`door:${color}`, 256, 384, (ctx) => {
    const base = parseHex(color)
    ctx.fillStyle = color
    ctx.fillRect(0, 0, 256, 384)
    ctx.strokeStyle = `rgb(${clampByte(base.r - 28)}, ${clampByte(base.g - 24)}, ${clampByte(base.b - 18)})`
    ctx.lineWidth = 8
    ctx.strokeRect(22, 22, 212, 150)
    ctx.strokeRect(22, 196, 212, 160)
    ctx.fillStyle = '#c9b48a'
    ctx.beginPath()
    ctx.arc(214, 200, 7, 0, Math.PI * 2)
    ctx.fill()
  })
}

export function createHouseMaterials(id: HouseId): HouseMats {
  return makeMats(id)
}

function makeMats(id: HouseId): HouseMats {
  const palette = PALETTES[id]
  const seed = id.length * 11 + id.charCodeAt(0)
  const sidingMap = textureFrom(sidingCanvas(palette.siding, seed))
  const sidingAltMap = textureFrom(sidingCanvas(palette.alt, seed + 3))
  const roofMap = textureFrom(roofCanvas(palette.roof, seed + 5))
  const foundationMap = textureFrom(concreteCanvas(seed + 7))
  const glassMap = textureFrom(glassCanvas())
  const garageMap = textureFrom(garageDoorCanvas())
  const doorMap = textureFrom(doorCanvas(palette.door))
  return {
    siding: new THREE.MeshStandardMaterial({ color: '#ffffff', map: sidingMap, roughness: 0.78, metalness: 0.02 }),
    sidingAlt: new THREE.MeshStandardMaterial({ color: '#ffffff', map: sidingAltMap, roughness: 0.8, metalness: 0.02 }),
    trim: new THREE.MeshStandardMaterial({ color: palette.trim, roughness: 0.46, metalness: 0.03 }),
    roof: new THREE.MeshStandardMaterial({ color: '#ffffff', map: roofMap, roughness: 0.9, metalness: 0.02 }),
    glass: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: glassMap,
      roughness: 0.08,
      metalness: 0.42,
      transparent: true,
      opacity: 0.78,
    }),
    door: new THREE.MeshStandardMaterial({ color: '#ffffff', map: doorMap, roughness: 0.58, metalness: 0.04 }),
    foundation: new THREE.MeshStandardMaterial({ color: '#ffffff', map: foundationMap, roughness: 0.92, metalness: 0.02 }),
    garageDoor: new THREE.MeshStandardMaterial({ color: '#ffffff', map: garageMap, roughness: 0.55, metalness: 0.06 }),
  }
}

export function applyWallUVs(mesh: THREE.Mesh, metersPerTile = 1.7) {
  const geom = mesh.geometry
  const pos = geom.getAttribute('position')
  const nor = geom.getAttribute('normal')
  const uv = geom.getAttribute('uv')
  if (!pos || !nor || !uv) return
  for (let i = 0; i < pos.count; i += 1) {
    const nx = Math.abs(nor.getX(i))
    const ny = Math.abs(nor.getY(i))
    const nz = Math.abs(nor.getZ(i))
    let u = pos.getX(i)
    let v = pos.getY(i)
    if (ny >= nx && ny >= nz) {
      u = pos.getX(i)
      v = pos.getZ(i)
    } else if (nx >= nz) {
      u = pos.getZ(i)
      v = pos.getY(i)
    }
    uv.setXY(i, u / metersPerTile, v / metersPerTile)
  }
  uv.needsUpdate = true
}

export function applyRoofUVs(mesh: THREE.Mesh) {
  const geom = mesh.geometry
  const pos = geom.getAttribute('position')
  const nor = geom.getAttribute('normal')
  const uv = geom.getAttribute('uv')
  if (!pos || !nor || !uv) return
  for (let i = 0; i < pos.count; i += 1) {
    const nz = Math.abs(nor.getZ(i))
    if (nz > 0.7) uv.setXY(i, pos.getX(i) * 0.55, pos.getY(i) * 0.55)
    else uv.setXY(i, pos.getZ(i) * 0.55, (pos.getX(i) + pos.getY(i) * 0.85) * 0.55)
  }
  uv.needsUpdate = true
}

function houseBox(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  material: THREE.Material,
  uv: 'wall' | 'roof' | 'none' = 'wall',
  cast = true,
) {
  const mesh = box(w, h, d, x, y, z, material, cast)
  if (uv === 'wall') applyWallUVs(mesh)
  if (uv === 'roof') applyRoofUVs(mesh)
  return mesh
}

function gableRoof(width: number, depth: number, wallH: number, rise: number, yBase: number, roofMat: THREE.Material, trimMat: THREE.Material) {
  const shape = new THREE.Shape()
  shape.moveTo(-width / 2 - 0.32, 0)
  shape.lineTo(0, rise)
  shape.lineTo(width / 2 + 0.32, 0)
  shape.closePath()
  const geom = new THREE.ExtrudeGeometry(shape, { depth: depth + 0.62, bevelEnabled: false })
  geom.translate(0, 0, -(depth + 0.62) / 2)
  const mesh = new THREE.Mesh(geom, roofMat)
  applyRoofUVs(mesh)
  mesh.position.y = yBase + wallH
  mesh.castShadow = true
  mesh.receiveShadow = true

  const group = new THREE.Group()
  group.add(mesh)
  const fasciaY = yBase + wallH - 0.04
  group.add(houseBox(width + 0.7, 0.12, 0.08, 0, fasciaY, depth / 2 + 0.28, trimMat, 'none'))
  group.add(houseBox(width + 0.7, 0.12, 0.08, 0, fasciaY, -depth / 2 - 0.28, trimMat, 'none'))
  group.add(houseBox(0.08, 0.12, depth + 0.62, -width / 2 - 0.3, fasciaY, 0, trimMat, 'none'))
  group.add(houseBox(0.08, 0.12, depth + 0.62, width / 2 + 0.3, fasciaY, 0, trimMat, 'none'))
  return group
}

function addCornerBoards(group: THREE.Group, width: number, depth: number, y0: number, wallH: number, trim: THREE.Material) {
  const t = 0.08
  const y = y0 + wallH / 2
  const corners: [number, number][] = [
    [-width / 2, -depth / 2],
    [width / 2, -depth / 2],
    [-width / 2, depth / 2],
    [width / 2, depth / 2],
  ]
  for (const [x, z] of corners) {
    group.add(houseBox(t, wallH, t, x, y, z, trim, 'none'))
  }
}

function windows(
  group: THREE.Group,
  width: number,
  y: number,
  z: number,
  count: number,
  mats: HouseMats,
  inward: number,
) {
  const span = width * 0.7
  for (let i = 0; i < count; i += 1) {
    const x = -span / 2 + (span / Math.max(count - 1, 1)) * i
    const outward = -inward
    group.add(houseBox(1.22, 1.24, 0.08, x, y, z + outward * 0.02, std('#2c3338'), 'none', false))
    group.add(houseBox(1.46, 1.5, 0.06, x, y, z + outward * 0.05, mats.trim, 'none', false))
    group.add(houseBox(1.14, 1.18, 0.04, x, y + 0.02, z + outward * 0.07, mats.glass, 'none', false))
    group.add(houseBox(0.05, 1.18, 0.05, x, y + 0.02, z + outward * 0.085, mats.trim, 'none', false))
    group.add(houseBox(1.14, 0.045, 0.05, x, y + 0.02, z + outward * 0.085, mats.trim, 'none', false))
    group.add(houseBox(1.52, 0.07, 0.14, x, y - 0.76, z + outward * 0.08, mats.trim, 'none'))
  }
}

function patioDoor(group: THREE.Group, attach: AttachFrame, mats: HouseMats) {
  const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), attach.normal)
  const place = (w: number, h: number, d: number, along: number, y: number, material: THREE.Material) => {
    const mesh = box(w, h, d, 0, y, 0, material, false)
    mesh.position.copy(attach.origin).add(attach.normal.clone().multiplyScalar(along))
    mesh.position.y = y
    mesh.quaternion.copy(quaternion)
    group.add(mesh)
  }
  place(2.08, 2.3, 0.05, 0.012, attach.floorY + 1.08, mats.trim)
  place(1.9, 2.15, 0.05, 0.035, attach.floorY + 1.08, mats.glass)
  place(0.05, 2.15, 0.08, 0.05, attach.floorY + 1.08, mats.trim)
}

function packAttach(edge: number, width: number, depth: number, floorY: number): AttachFrame {
  const wall = ((edge % 4) + 4) % 4
  if (wall === 1) {
    return {
      origin: new THREE.Vector3(width / 2, 0, 0),
      tangent: new THREE.Vector3(0, 0, -1),
      normal: new THREE.Vector3(1, 0, 0),
      length: depth,
      floorY,
      wallCount: 4,
    }
  }
  if (wall === 2) {
    return {
      origin: new THREE.Vector3(0, 0, -depth / 2),
      tangent: new THREE.Vector3(-1, 0, 0),
      normal: new THREE.Vector3(0, 0, -1),
      length: width,
      floorY,
      wallCount: 4,
    }
  }
  if (wall === 3) {
    return {
      origin: new THREE.Vector3(-width / 2, 0, 0),
      tangent: new THREE.Vector3(0, 0, 1),
      normal: new THREE.Vector3(-1, 0, 0),
      length: depth,
      floorY,
      wallCount: 4,
    }
  }
  return {
    origin: new THREE.Vector3(0, 0, depth / 2),
    tangent: new THREE.Vector3(1, 0, 0),
    normal: new THREE.Vector3(0, 0, 1),
    length: width,
    floorY,
    wallCount: 4,
  }
}

function garageMass(
  group: THREE.Group,
  side: GarageSide,
  houseW: number,
  depth: number,
  y0: number,
  mats: HouseMats,
) {
  const dir = side === 'right' ? 1 : -1
  const gw = 6.4
  const gd = 6.6
  const x = dir * (houseW / 2 + gw / 2 - 0.2)
  group.add(houseBox(gw, 2.6, gd, x, y0 + 1.3, -depth / 2 + gd / 2, mats.sidingAlt))
  group.add(houseBox(gw * 0.72, 2.05, 0.06, x, y0 + 1.15, -depth / 2 - 0.02, mats.garageDoor, 'none', false))
  group.add(houseBox(gw * 0.78, 2.16, 0.05, x, y0 + 1.16, -depth / 2 - 0.005, mats.trim, 'none', false))
  const roof = gableRoof(gw, gd, 2.6, 1.3, y0, mats.roof, mats.trim)
  roof.position.x = x
  roof.position.z = -depth / 2 + gd / 2
  group.add(roof)
  const garageTrim = new THREE.Group()
  addCornerBoards(garageTrim, gw, gd, y0, 2.6, mats.trim)
  garageTrim.position.set(x, 0, -depth / 2 + gd / 2)
  group.add(garageTrim)
}

export function buildPackHouse(id: HouseId, garageSide: GarageSide, attachEdge = 0): BuiltHouse {
  const pack = housePack(id)
  const group = new THREE.Group()
  const mats = makeMats(id)
  const y0 = pack.walkout ? pack.firstFloorM : 0
  const wallH = pack.wallHeightM
  const w = pack.widthM
  const d = pack.depthM

  if (pack.walkout) {
    group.add(houseBox(w + 0.08, pack.firstFloorM, d + 0.08, 0, pack.firstFloorM / 2, 0, mats.foundation))
    group.add(houseBox(1.62, 2.12, 0.08, 0, 1.05, d / 2 + 0.03, mats.door, 'none', false))
    group.add(houseBox(1.78, 2.24, 0.04, 0, 1.08, d / 2 + 0.01, mats.trim, 'none', false))
  } else {
    group.add(houseBox(w + 0.06, 0.28, d + 0.06, 0, 0.14, 0, mats.foundation))
  }

  group.add(houseBox(w, wallH, d, 0, y0 + wallH / 2, 0, mats.siding))
  addCornerBoards(group, w, d, y0, wallH, mats.trim)

  let rise = 1.8
  if (id === 'cape_cod' || id === 'minimal_traditional') rise = 2.6
  if (id === 'colonial' || id === 'two_story') rise = 2.1
  if (id === 'ranch' || id === 'ranch_garage' || id === 'walkout_ranch') rise = 1.55
  group.add(gableRoof(w, d, wallH, rise, y0, mats.roof, mats.trim))

  if (id === 'split_level') {
    group.add(houseBox(w * 0.48, 2.5, d * 0.92, -w * 0.24, 1.25, 0.1, mats.sidingAlt))
    const splitRoof = gableRoof(w * 0.5, d * 0.92, 2.5, 1.2, 0, mats.roof, mats.trim)
    splitRoof.position.x = -w * 0.24
    group.add(splitRoof)
  }

  if (id === 'bilevel') {
    group.add(houseBox(1.32, 2.12, 0.08, -w * 0.18, 1.5, -d / 2 - 0.03, mats.door, 'none', false))
    group.add(houseBox(1.48, 2.24, 0.04, -w * 0.18, 1.52, -d / 2 - 0.01, mats.trim, 'none', false))
  }

  if (id === 'craftsman') {
    group.add(houseBox(w * 0.7, 0.16, 1.8, 0, y0 + 2.35, -d / 2 - 0.8, mats.trim, 'none'))
    group.add(houseBox(0.16, 2.2, 0.16, -w * 0.28, y0 + 1.1, -d / 2 - 1.5, mats.trim, 'none'))
    group.add(houseBox(0.16, 2.2, 0.16, w * 0.28, y0 + 1.1, -d / 2 - 1.5, mats.trim, 'none'))
  }

  if (id === 'cape_cod' || id === 'minimal_traditional') {
    group.add(houseBox(1.3, 1.1, 1.1, -w * 0.22, y0 + wallH + 0.7, -d / 2 + 0.2, mats.siding))
    group.add(houseBox(1.3, 1.1, 1.1, w * 0.22, y0 + wallH + 0.7, -d / 2 + 0.2, mats.siding))
    group.add(houseBox(1.38, 0.08, 1.18, -w * 0.22, y0 + wallH + 1.26, -d / 2 + 0.2, mats.trim, 'none'))
    group.add(houseBox(1.38, 0.08, 1.18, w * 0.22, y0 + wallH + 1.26, -d / 2 + 0.2, mats.trim, 'none'))
  }

  if (id === 'colonial') {
    group.add(houseBox(1.22, 2.22, 0.08, 0, y0 + 1.15, -d / 2 - 0.03, mats.door, 'none', false))
    group.add(houseBox(1.4, 2.36, 0.04, 0, y0 + 1.18, -d / 2 - 0.01, mats.trim, 'none', false))
    group.add(houseBox(0.16, 2.6, 0.16, -0.8, y0 + 1.3, -d / 2 - 0.12, mats.trim, 'none'))
    group.add(houseBox(0.16, 2.6, 0.16, 0.8, y0 + 1.3, -d / 2 - 0.12, mats.trim, 'none'))
  }

  windows(group, w, y0 + wallH * 0.55, -d / 2, id === 'colonial' || id === 'two_story' ? 4 : 3, mats, 1)
  if (id === 'two_story' || id === 'colonial' || id === 'split_level') {
    windows(group, w, y0 + wallH * 0.82, d / 2, 3, mats, -1)
  }

  const floorY = pack.walkout ? pack.firstFloorM : pack.firstFloorM
  const attach = packAttach(attachEdge, w, d, floorY)
  patioDoor(group, attach, mats)

  if (pack.garage) garageMass(group, garageSide, w, d, pack.walkout ? 0 : 0, mats)

  return { group, attach }
}
