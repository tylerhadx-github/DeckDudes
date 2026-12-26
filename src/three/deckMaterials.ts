import * as THREE from 'three'
import { FLOORING } from '../data/defaults'
import type { FlooringId } from '../types'

export type FlooringSpec = (typeof FLOORING)[number]

export function flooringSpec(id: FlooringId): FlooringSpec {
  return FLOORING.find((item) => item.id === id) ?? FLOORING.find((item) => item.id === 'saddle') ?? FLOORING[0]
}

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
  const v00 = hash(x0 * 19.1 + y0 * 47.7 + seed)
  const v10 = hash((x0 + 1) * 19.1 + y0 * 47.7 + seed)
  const v01 = hash(x0 * 19.1 + (y0 + 1) * 47.7 + seed)
  const v11 = hash((x0 + 1) * 19.1 + (y0 + 1) * 47.7 + seed)
  return lerp(lerp(v00, v10, fx), lerp(v01, v11, fx), fy)
}

function fbm(x: number, y: number, seed: number) {
  return (
    valueNoise(x, y, seed) * 0.55 +
    valueNoise(x * 2.1, y * 2.1, seed + 11) * 0.3 +
    valueNoise(x * 4.3, y * 4.3, seed + 23) * 0.15
  )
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

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

function textureFrom(canvas: HTMLCanvasElement, alongWidth: boolean, color = true) {
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 8
  texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace
  if (!alongWidth) texture.rotation = Math.PI / 2
  texture.center.set(0.5, 0.5)
  texture.needsUpdate = true
  return texture
}

function paintBoardMaps(
  spec: FlooringSpec,
  seed: number,
  paint: (x: number, y: number, w: number, h: number) => { r: number; g: number; b: number; bump: number; rough: number },
) {
  const width = 1024
  const height = 256
  const colorCanvas = makeCanvas(width, height)
  const bumpCanvas = makeCanvas(width, height)
  const roughCanvas = makeCanvas(width, height)
  const colorCtx = colorCanvas.getContext('2d')
  const bumpCtx = bumpCanvas.getContext('2d')
  const roughCtx = roughCanvas.getContext('2d')
  if (!colorCtx || !bumpCtx || !roughCtx) return null

  const color = colorCtx.createImageData(width, height)
  const bump = bumpCtx.createImageData(width, height)
  const rough = roughCtx.createImageData(width, height)

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const sample = paint(x, y, width, height)
      const i = (y * width + x) * 4
      color.data[i] = clampByte(sample.r)
      color.data[i + 1] = clampByte(sample.g)
      color.data[i + 2] = clampByte(sample.b)
      color.data[i + 3] = 255
      const b = clampByte(sample.bump)
      bump.data[i] = b
      bump.data[i + 1] = b
      bump.data[i + 2] = b
      bump.data[i + 3] = 255
      const r = clampByte(sample.rough)
      rough.data[i] = r
      rough.data[i + 1] = r
      rough.data[i + 2] = r
      rough.data[i + 3] = 255
    }
  }

  colorCtx.putImageData(color, 0, 0)
  bumpCtx.putImageData(bump, 0, 0)
  roughCtx.putImageData(rough, 0, 0)

  const edge = spec.kind === 'pvc' ? 0.16 : 0.28
  colorCtx.fillStyle = `rgba(28, 16, 8, ${edge})`
  colorCtx.fillRect(0, 0, width, 4)
  colorCtx.fillRect(0, height - 4, width, 4)
  bumpCtx.fillStyle = '#3a3a3a'
  bumpCtx.fillRect(0, 0, width, 4)
  bumpCtx.fillRect(0, height - 4, width, 4)

  return { colorCanvas, bumpCanvas, roughCanvas, seed }
}

function woodKnots(spec: FlooringSpec, seed: number) {
  const count = spec.id === 'pt_pine' ? 6 : spec.id === 'cedar' ? 4 : 3
  return Array.from({ length: count }, (_, i) => ({
    x: 70 + hash(seed + i * 3.1) * 880,
    y: 36 + hash(seed + i * 7.4) * 180,
    rx: 11 + hash(seed + i) * 18,
    ry: 7 + hash(seed + i + 2) * 9,
  }))
}

function drawWoodMaps(spec: FlooringSpec, seed: number) {
  const base = parseHex(spec.color)
  const knots = woodKnots(spec, seed)
  const stained = spec.id === 'woodgrain'
  return paintBoardMaps(spec, seed, (x, y) => {
    const warp = fbm(x * 0.012, y * 0.04, seed) * 14
    const grain = Math.sin((y + warp) * 0.42 + Math.sin(x * 0.018 + seed) * 1.4)
    const late = Math.sin((y + warp * 0.6) * 1.15 + x * 0.01)
    const pores = fbm(x * 0.18, y * 0.55, seed + 4)
    const streak = fbm(x * 0.008, y * 0.09, seed + 8)
    let shade = grain * 24 + late * 11 + (pores - 0.5) * 20 + (streak - 0.5) * 28
    if (stained) shade *= 0.85

    let knotDark = 0
    let knotBump = 0
    for (const knot of knots) {
      const dx = (x - knot.x) / knot.rx
      const dy = (y - knot.y) / knot.ry
      const d = Math.sqrt(dx * dx + dy * dy)
      if (d < 1.8) {
        const ring = Math.sin(d * 14) * (1.8 - d)
        knotDark += (1.8 - d) * 28 + ring * 10
        knotBump += (1.2 - Math.min(d, 1.2)) * 40
      }
    }

    const r = base.r + shade - knotDark * 0.95
    const g = base.g + shade * 0.82 - knotDark
    const b = base.b + shade * 0.55 - knotDark * 0.85
    const bump = 128 + grain * 34 + late * 12 + (pores - 0.5) * 28 - knotBump
    const rough = 168 + (1 - (grain + 1) * 0.5) * 40 + pores * 20 + knotDark * 0.4
    return { r, g, b, bump, rough }
  })
}

function drawCompositeMaps(spec: FlooringSpec, seed: number) {
  const base = parseHex(spec.color)
  const premium = spec.id === 'spiced_rum' || spec.id === 'havana_gold' || spec.id === 'island_mist' || spec.id === 'lava_rock'
  return paintBoardMaps(spec, seed, (x, y) => {
    const molded = Math.sin(y * (premium ? 0.28 : 0.22) + Math.sin(x * 0.03 + seed) * (premium ? 2.4 : 1.3))
    const cathedral = Math.sin(y * 0.09 + Math.sin(x * 0.012 + seed) * 3.2)
    const cap = fbm(x * 0.09, y * 0.16, seed + 5)
    const fleck = hash(x * 13.7 + y * 7.3 + seed)
    const streak = premium ? (fbm(x * 0.006, y * 0.05, seed + 9) - 0.5) * 26 : (cap - 0.5) * 10
    const speck = fleck > 0.965 ? (premium ? 18 : 10) : fleck < 0.03 ? -14 : 0
    const shade = molded * (premium ? 20 : 15) + cathedral * (premium ? 13 : 9) + streak + speck
    const r = base.r + shade
    const g = base.g + shade * 0.9
    const b = base.b + shade * 0.78
    const bump = 136 + molded * 22 + cathedral * 10 + (cap - 0.5) * 16
    const rough = (premium ? 138 : 150) + (1 - (molded + 1) * 0.5) * 18 + cap * 12
    return { r, g, b, bump, rough }
  })
}

function drawPvcMaps(spec: FlooringSpec, seed: number) {
  const base = parseHex(spec.color)
  return paintBoardMaps(spec, seed, (x, y) => {
    const peel = fbm(x * 0.22, y * 0.22, seed)
    const groove = Math.sin(y * 0.55) * 0.5 + 0.5
    const line = Math.abs(((y + 0.5) % 18) - 9) < 0.7 ? -8 : 0
    const shade = (peel - 0.5) * 14 + (groove - 0.5) * 8 + line * 1.3
    const r = base.r + shade
    const g = base.g + shade
    const b = base.b + shade * 0.96
    const bump = 150 + (peel - 0.5) * 18 + (groove - 0.5) * 8 + line
    const rough = 118 + peel * 16
    return { r, g, b, bump, rough }
  })
}

export function makeDeckTexture(id: FlooringId, alongWidth: boolean) {
  const spec = flooringSpec(id)
  const seed = id.length * 13 + (alongWidth ? 2 : 9)
  const maps =
    spec.kind === 'wood' ? drawWoodMaps(spec, seed) : spec.kind === 'pvc' ? drawPvcMaps(spec, seed) : drawCompositeMaps(spec, seed)
  if (!maps) return null
  return textureFrom(maps.colorCanvas, alongWidth, true)
}

export function makeDeckMaterial(id: FlooringId, alongWidth: boolean) {
  const spec = flooringSpec(id)
  const seed = id.length * 13 + (alongWidth ? 2 : 9)
  const maps =
    spec.kind === 'wood' ? drawWoodMaps(spec, seed) : spec.kind === 'pvc' ? drawPvcMaps(spec, seed) : drawCompositeMaps(spec, seed)
  const map = maps ? textureFrom(maps.colorCanvas, alongWidth, true) : null
  const bumpMap = maps ? textureFrom(maps.bumpCanvas, alongWidth, false) : null
  const roughnessMap = maps ? textureFrom(maps.roughCanvas, alongWidth, false) : null
  const bumpScale = spec.kind === 'wood' ? 0.5 : spec.kind === 'pvc' ? 0.14 : 0.28
  return new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map,
    bumpMap,
    bumpScale,
    roughnessMap,
    roughness: spec.roughness,
    metalness: spec.kind === 'pvc' ? 0.05 : 0.02,
  })
}
