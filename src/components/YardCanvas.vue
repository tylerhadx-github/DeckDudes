<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { CameraPreset, SiteDesign } from '../types'
import { YardScene, webglAvailable } from '../three/YardScene'

const props = defineProps<{
  mode: 'film' | 'builder'
  design: SiteDesign
  progress?: number
  placing?: boolean
}>()

const emit = defineEmits<{
  plants: [SiteDesign['plants']]
  ready: []
}>()

const canvas = ref<HTMLCanvasElement | null>(null)
const fallback = ref(false)
let scene: YardScene | null = null

onMounted(() => {
  if (!canvas.value || !webglAvailable()) {
    fallback.value = true
    return
  }
  scene = new YardScene(canvas.value, props.mode, props.design)
  scene.onPlantChange = (plants) => emit('plants', plants)
  scene.setPlacing(Boolean(props.placing))
  window.addEventListener('resize', onResize)
  requestAnimationFrame(() => scene?.resize())
  emit('ready')
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  scene?.dispose()
  scene = null
})

function onResize() {
  scene?.resize()
}

watch(
  () => props.design,
  (design) => scene?.setDesign(design),
  { deep: true },
)
watch(
  () => props.progress,
  (progress) => {
    if (typeof progress === 'number') scene?.setFilmProgress(progress)
  },
)
watch(
  () => props.placing,
  (placing) => scene?.setPlacing(Boolean(placing)),
)

defineExpose({
  setCameraPreset(preset: CameraPreset) {
    scene?.setCameraPreset(preset)
  },
  exportPng() {
    return scene?.exportPng() ?? ''
  },
  deleteSelectedPlant() {
    scene?.deleteSelectedPlant()
  },
  rotateSelectedPlant() {
    scene?.rotateSelectedPlant()
  },
  wallCount() {
    return scene?.wallCount() ?? 4
  },
})
</script>

<template>
  <div v-if="fallback" class="webgl-fallback">
    <div>
      <h1>See the backyard in 3D</h1>
      <p>This browser cannot start WebGL. You can still request an estimate and we will build the rendering with you.</p>
      <router-link class="btn" to="/estimate">Get an estimate</router-link>
    </div>
  </div>
  <canvas v-else ref="canvas" :class="mode === 'film' ? 'yard-canvas' : 'builder-canvas'" />
</template>
