import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Sky } from 'three/examples/jsm/objects/Sky.js'
import { toRaw } from 'vue'
import type { CameraPreset, Planting, SceneMode, SiteDesign } from '../types'
import { buildDeck } from './deck'
import { clearGroup } from './dispose'
import { buildFootprintHouse, footprintWallCount } from './footprint'
import { buildPackHouse, type AttachFrame } from './houses'
import { buildPlants } from './vegetation'

const FILM_SHOTS = [
  { angle: -2.12, radius: 10.8, height: 4.5, look: new THREE.Vector3(-1.15, 2.15, 6.2) },
  { angle: -2.34, radius: 12.8, height: 3.55, look: new THREE.Vector3(-1.3, 2.35, 6.15) },
  { angle: -2.7, radius: 17.6, height: 5.75, look: new THREE.Vector3(-0.55, 2.45, 7.05) },
  { angle: -2.68, radius: 14.4, height: 2.9, look: new THREE.Vector3(-1.05, 1.55, 6.45) },
  { angle: -2.42, radius: 20.8, height: 7.3, look: new THREE.Vector3(-1.55, 2.15, 5.35) },
]

function filmPose(shot: (typeof FILM_SHOTS)[number]) {
  return {
    pos: new THREE.Vector3(Math.sin(shot.angle) * shot.radius, shot.height, -Math.cos(shot.angle) * shot.radius),
    look: shot.look,
  }
}

function cloneDesign(design: SiteDesign): SiteDesign {
  return JSON.parse(JSON.stringify(toRaw(design))) as SiteDesign
}

const PRESETS: Record<Exclude<CameraPreset, 'orbit'>, { pos: THREE.Vector3; look: THREE.Vector3 }> = {
  backyard: { pos: new THREE.Vector3(10.5, 6.4, 18.5), look: new THREE.Vector3(0, 2.3, 3.5) },
  street: { pos: new THREE.Vector3(2.5, 4.2, -22), look: new THREE.Vector3(0, 2.2, 0) },
  top: { pos: new THREE.Vector3(0.1, 26, 4), look: new THREE.Vector3(0, 0, 3) },
  deck: { pos: new THREE.Vector3(2.2, 4.2, 8.5), look: new THREE.Vector3(0, 2.4, 5.2) },
}

export class YardScene {
  readonly canvas: HTMLCanvasElement
  readonly mode: SceneMode
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  controls: OrbitControls | null = null
  houseRoot = new THREE.Group()
  deckRoot = new THREE.Group()
  plantRoot = new THREE.Group()
  attach: AttachFrame | null = null
  design: SiteDesign
  filmProgress = 0
  reducedMotion = false
  placing = false
  selectedPlant: string | null = null
  private houseKey = ''
  private raycaster = new THREE.Raycaster()
  private pointer = new THREE.Vector2()
  private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  private frame = 0
  private disposed = false
  onPlantChange: ((plants: Planting[]) => void) | null = null

  constructor(canvas: HTMLCanvasElement, mode: SceneMode, design: SiteDesign) {
    this.canvas = canvas
    this.mode = mode
    this.design = cloneDesign(design)
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.outputColorSpace = THREE.SRGBColorSpace

    this.scene = new THREE.Scene()
    this.scene.fog = new THREE.Fog('#cfe4f5', 40, 90)
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 200)
    const opening = filmPose(FILM_SHOTS[0])
    this.camera.position.copy(opening.pos)
    this.camera.lookAt(opening.look)

    this.addSky()
    this.addLights()
    this.addGround()
    this.scene.add(this.houseRoot, this.deckRoot, this.plantRoot)

    if (mode === 'builder') {
      this.controls = new OrbitControls(this.camera, canvas)
      this.controls.enableDamping = true
      this.controls.target.set(0, 2.1, 3.5)
      this.controls.maxPolarAngle = Math.PI * 0.49
      this.controls.minDistance = 4
      this.controls.maxDistance = 60
      this.rebuild()
      this.setCameraPreset('backyard')
      canvas.addEventListener('pointerdown', this.onPointerDown)
      canvas.addEventListener('pointermove', this.onPointerMove)
    }

    this.rebuild()
    this.resize()
    this.tick()
  }

  private addSky() {
    const sky = new Sky()
    sky.scale.setScalar(450)
    this.scene.add(sky)
    const uniforms = sky.material.uniforms
    uniforms.turbidity.value = 4.2
    uniforms.rayleigh.value = 1.4
    uniforms.mieCoefficient.value = 0.004
    uniforms.mieDirectionalG.value = 0.8
    const sun = new THREE.Vector3()
    sun.setFromSphericalCoords(1, THREE.MathUtils.degToRad(58), THREE.MathUtils.degToRad(160))
    uniforms.sunPosition.value.copy(sun)
  }

  private addLights() {
    this.scene.add(new THREE.HemisphereLight('#e7eef4', '#6f8550', 0.78))
    const sun = new THREE.DirectionalLight('#fff1d6', 2.2)
    sun.position.set(14, 20, 7)
    sun.castShadow = true
    sun.shadow.mapSize.set(4096, 4096)
    sun.shadow.camera.near = 1
    sun.shadow.camera.far = 55
    sun.shadow.camera.left = -26
    sun.shadow.camera.right = 26
    sun.shadow.camera.top = 26
    sun.shadow.camera.bottom = -26
    sun.shadow.bias = -0.00018
    sun.shadow.normalBias = 0.028
    sun.shadow.radius = 2.4
    this.scene.add(sun)
    const fill = new THREE.DirectionalLight('#d7e4f2', 0.38)
    fill.position.set(-10, 8, -6)
    this.scene.add(fill)
  }

  private addGround() {
    const grass = new THREE.Mesh(
      new THREE.CircleGeometry(46, 48),
      new THREE.MeshStandardMaterial({ color: '#6f9a45', roughness: 0.95 }),
    )
    grass.rotation.x = -Math.PI / 2
    grass.receiveShadow = true
    this.scene.add(grass)

    const street = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 7),
      new THREE.MeshStandardMaterial({ color: '#8c8f93', roughness: 0.9 }),
    )
    street.rotation.x = -Math.PI / 2
    street.position.set(0, 0.01, -16)
    street.receiveShadow = true
    this.scene.add(street)
  }

  setDesign(design: SiteDesign) {
    this.design = cloneDesign(design)
    this.rebuild()
  }

  setFilmProgress(progress: number) {
    this.filmProgress = THREE.MathUtils.clamp(progress, 0, 1)
  }

  setVegetation(on: boolean) {
    this.design.vegetation = on
    this.plantRoot.visible = on
  }

  setPlacing(on: boolean) {
    this.placing = on
    if (this.controls) this.controls.enabled = !on
  }

  wallCount() {
    if (this.design.useFootprint && this.design.footprint) return footprintWallCount(this.design.footprint)
    return 4
  }

  setCameraPreset(preset: CameraPreset) {
    if (preset === 'orbit') {
      if (this.controls) this.controls.enabled = !this.placing
      return
    }
    const attach = this.attach
    let pos = PRESETS[preset].pos.clone()
    let look = PRESETS[preset].look.clone()
    if (attach) {
      const span = Math.max(attach.length, this.design.useFootprint ? 24 : 12)
      if (preset === 'backyard') {
        pos = attach.origin.clone().add(attach.normal.clone().multiplyScalar(span + 12)).add(new THREE.Vector3(0, 8.4, 0))
        look = attach.origin.clone().add(attach.normal.clone().multiplyScalar(2)).add(new THREE.Vector3(0, attach.floorY + 1.6, 0))
      } else if (preset === 'street') {
        pos = attach.origin.clone().add(attach.normal.clone().multiplyScalar(-(span + 12))).add(new THREE.Vector3(0, 5.2, 0))
        look = new THREE.Vector3(0, 2.2, 0)
      } else if (preset === 'top') {
        pos = new THREE.Vector3(0.1, span + 18, 0.2)
        look = attach.origin.clone()
      } else if (preset === 'deck') {
        const deckY = Math.max(this.design.deck.heightFt * 0.3048, attach.floorY || 0.3)
        const depth = this.design.deck.depthFt * 0.3048
        pos = attach.origin
          .clone()
          .add(attach.normal.clone().multiplyScalar(depth + 1.8))
          .add(attach.tangent.clone().multiplyScalar(1.4))
          .add(new THREE.Vector3(0, deckY + 1.55, 0))
        look = attach.origin
          .clone()
          .add(attach.normal.clone().multiplyScalar(depth * 0.42))
          .add(new THREE.Vector3(0, deckY + 0.05, 0))
      }
    }
    this.camera.position.copy(pos)
    if (this.controls) {
      this.controls.target.copy(look)
      this.controls.update()
    } else {
      this.camera.lookAt(look)
    }
  }

  exportPng() {
    this.renderer.render(this.scene, this.camera)
    return this.canvas.toDataURL('image/png')
  }

  resize() {
    const width = Math.max(this.canvas.clientWidth || window.innerWidth, 1)
    const height = Math.max(this.canvas.clientHeight || window.innerHeight, 1)
    this.camera.aspect = width / height
    this.camera.fov = width < 720 ? 58 : 48
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height, false)
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.frame)
    this.canvas.removeEventListener('pointerdown', this.onPointerDown)
    this.canvas.removeEventListener('pointermove', this.onPointerMove)
    this.controls?.dispose()
    this.renderer.dispose()
  }

  private rebuild() {
    clearGroup(this.houseRoot)
    clearGroup(this.deckRoot)
    clearGroup(this.plantRoot)

    const built =
      this.design.useFootprint && this.design.footprint?.length
        ? buildFootprintHouse(this.design.footprint, this.design.houseType, this.design.attachEdge, this.design.footprintHeightM)
        : buildPackHouse(this.design.houseType, this.design.garageSide, this.design.attachEdge)

    this.attach = built.attach
    this.houseRoot.add(built.group)
    this.deckRoot.add(buildDeck(this.design.deck, built.attach))
    this.plantRoot.add(buildPlants(this.design.plants))
    this.plantRoot.visible = this.design.vegetation
    const houseKey = [
      this.design.useFootprint,
      this.design.attachEdge,
      this.design.houseType,
      this.design.garageSide,
      this.design.footprint?.length ?? 0,
      this.design.lat,
      this.design.lon,
    ].join(':')
    if (this.mode === 'builder' && this.controls) {
      this.controls.target.copy(built.attach.origin).add(new THREE.Vector3(0, built.attach.floorY + 1.2, 0))
      if (houseKey !== this.houseKey) this.setCameraPreset('backyard')
    }
    this.houseKey = houseKey

    if (this.design.garageSide === 'left' && !this.design.useFootprint) {
      this.houseRoot.scale.x = 1
    }
  }

  private tick = () => {
    if (this.disposed) return
    this.frame = requestAnimationFrame(this.tick)
    if (this.mode === 'film') this.updateFilmCamera()
    this.controls?.update()
    this.renderer.render(this.scene, this.camera)
  }

  private updateFilmCamera() {
    const scaled = this.filmProgress * (FILM_SHOTS.length - 1)
    const index = Math.min(FILM_SHOTS.length - 2, Math.floor(scaled))
    const t = this.reducedMotion ? (this.filmProgress > 0.5 ? 1 : 0) : scaled - index
    const a = FILM_SHOTS[index]
    const b = FILM_SHOTS[index + 1]
    const angle = THREE.MathUtils.lerp(a.angle, b.angle, t)
    const radius = THREE.MathUtils.lerp(a.radius, b.radius, t)
    const height = THREE.MathUtils.lerp(a.height, b.height, t)
    this.camera.position.set(Math.sin(angle) * radius, height, -Math.cos(angle) * radius)
    const look = a.look.clone().lerp(b.look, t)
    this.camera.lookAt(look)
    const viewW = Math.max(this.canvas.clientWidth || window.innerWidth, 1)
    const viewH = Math.max(this.canvas.clientHeight || window.innerHeight, 1)
    if (viewW >= 900) this.camera.setViewOffset(viewW, viewH, -viewW * 0.08, viewH * 0.02, viewW, viewH)
    else this.camera.clearViewOffset()
  }

  private pointerToGround(event: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect()
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const hit = new THREE.Vector3()
    this.raycaster.ray.intersectPlane(this.ground, hit)
    return hit
  }

  private pickPlant(event: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect()
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const hits = this.raycaster.intersectObjects(this.plantRoot.children, true)
    return (hits[0]?.object.userData.plantId as string | undefined) ?? null
  }

  private onPointerDown = (event: PointerEvent) => {
    if (this.mode !== 'builder') return
    const plantId = this.pickPlant(event)
    if (this.placing) {
      const point = this.pointerToGround(event)
      if (!point) return
      const plant: Planting = {
        id: `p-${Date.now()}`,
        kind: event.shiftKey ? 'shrub' : 'tree',
        x: point.x,
        z: point.z,
        rot: Math.random() * Math.PI,
        scale: 0.9 + Math.random() * 0.4,
      }
      this.design.plants = [...this.design.plants, plant]
      this.onPlantChange?.(this.design.plants)
      this.rebuild()
      return
    }
    this.selectedPlant = plantId
  }

  private onPointerMove = (event: PointerEvent) => {
    if (!this.selectedPlant || this.placing || event.buttons !== 1) return
    const point = this.pointerToGround(event)
    if (!point) return
    this.design.plants = this.design.plants.map((plant) =>
      plant.id === this.selectedPlant ? { ...plant, x: point.x, z: point.z } : plant,
    )
    this.onPlantChange?.(this.design.plants)
    this.rebuild()
  }

  deleteSelectedPlant() {
    if (!this.selectedPlant) return
    this.design.plants = this.design.plants.filter((plant) => plant.id !== this.selectedPlant)
    this.selectedPlant = null
    this.onPlantChange?.(this.design.plants)
    this.rebuild()
  }

  rotateSelectedPlant() {
    if (!this.selectedPlant) return
    this.design.plants = this.design.plants.map((plant) =>
      plant.id === this.selectedPlant ? { ...plant, rot: plant.rot + Math.PI / 8 } : plant,
    )
    this.onPlantChange?.(this.design.plants)
    this.rebuild()
  }
}

export function webglAvailable() {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl') || canvas.getContext('webgl2'))
  } catch {
    return false
  }
}
