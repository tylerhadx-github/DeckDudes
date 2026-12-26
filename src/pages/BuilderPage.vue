<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import YardCanvas from '../components/YardCanvas.vue'
import { FASCIA, FLOORING, FLOORING_FAMILIES, defaultDesign } from '../data/defaults'
import { HOUSE_PACKS, housePack } from '../data/houses'
import { geocodeAddress, lookupFootprint, ringToLonLat } from '../lib/lookup'
import { saveDesign, savePreview } from '../lib/storage'
import { footprintAreaSqFt, footprintWallLengthFt, pickBackyardEdge } from '../three/footprint'
import type { CameraPreset, SiteDesign } from '../types'

const router = useRouter()
const design = reactive<SiteDesign>(defaultDesign())
const canvas = ref<InstanceType<typeof YardCanvas> | null>(null)
const placing = ref(false)
const lookupStatus = ref('Enter a Bismarck, Mandan, or Lincoln address, or pick a house type.')
const looking = ref(false)
const flooring = computed(() => FLOORING.find((item) => item.id === design.deck.flooring) ?? FLOORING[3])
const STEPS = [
  { id: 'house', label: 'House' },
  { id: 'deck', label: 'Deck' },
  { id: 'decking', label: 'Decking' },
  { id: 'rails', label: 'Rail & stairs' },
  { id: 'yard', label: 'Yard' },
  { id: 'send', label: 'Send' },
] as const
const step = ref(0)
const isMobile = ref(typeof window !== 'undefined' && window.matchMedia('(max-width: 900px)').matches)
const panel = ref<HTMLElement | null>(null)
const packWalls = ['Backyard', 'Right side', 'Street side', 'Left side']
const currentStep = computed(() => STEPS[step.value])

function showStep(index: number) {
  return !isMobile.value || step.value === index
}

function syncMobile() {
  isMobile.value = window.matchMedia('(max-width: 900px)').matches
}

function goStep(next: number) {
  step.value = Math.max(0, Math.min(STEPS.length - 1, next))
}

watch(step, () => {
  panel.value?.scrollTo({ top: 0 })
  requestAnimationFrame(() => window.dispatchEvent(new Event('resize')))
})

onMounted(() => {
  syncMobile()
  window.addEventListener('resize', syncMobile)
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', syncMobile)
})
const wallLabel = computed(() => {
  const count = design.useFootprint && design.footprint?.length ? design.footprint.length : 4
  const wall = ((design.attachEdge % count) + count) % count
  if (design.useFootprint && design.footprint) {
    return `Move deck · wall ${wall + 1} of ${count} · ${Math.round(footprintWallLengthFt(design.footprint, wall))} ft`
  }
  return `Move deck · ${packWalls[wall]}`
})
const shapeNote = computed(() => {
  if (design.deck.shape === 'L') return 'L shape adds a deeper leg on the right of the main deck.'
  if (design.deck.shape === 'wrap') return 'Wrap adds a shorter wing on both sides of the main deck.'
  return 'Rectangle is one deck pad against the house.'
})

function applyHouseDefaults() {
  const pack = housePack(design.houseType)
  design.deck.heightFt = pack.walkout ? 8 : Math.max(2, Math.round(pack.firstFloorM / 0.3048) + 1)
}

async function findAddress() {
  looking.value = true
  lookupStatus.value = 'Looking up that address…'
  try {
    const typedAddress = design.address
    const geo = await geocodeAddress(typedAddress)
    if (!geo.ok || geo.lat == null || geo.lon == null) {
      lookupStatus.value = geo.error || 'No match. Pick a house type to continue.'
      design.useFootprint = false
      return
    }
    if (geo.inServiceArea === false) {
      lookupStatus.value = 'That match is outside Bismarck, Mandan, and Lincoln. Add the city and try again, or pick a house type.'
      design.useFootprint = false
      return
    }
    design.lat = geo.lat
    design.lon = geo.lon
    design.address = geo.label && /bismarck|mandan|lincoln|\bND\b/i.test(geo.label) ? geo.label : typedAddress
    const footprint = await lookupFootprint(geo.lat, geo.lon)
    if (footprint.ok && footprint.ring?.length) {
      design.footprint = ringToLonLat(footprint.ring)
      design.footprintHeightM = footprint.heightM ?? null
      design.useFootprint = true
      design.attachEdge = pickBackyardEdge(design.footprint, { lon: geo.lon, lat: geo.lat })
      if (footprint.suggestedHouseType) {
        design.houseType = footprint.suggestedHouseType
        applyHouseDefaults()
      }
      const area = footprintAreaSqFt(design.footprint).toLocaleString()
      const wall = Math.round(footprintWallLengthFt(design.footprint, design.attachEdge))
      const style = footprint.suggestedHouseType ? housePack(footprint.suggestedHouseType).name : 'the selected house type'
      const confidence = footprint.houseTypeConfidence ? ` (${footprint.houseTypeConfidence} confidence)` : ''
      const reason = footprint.houseTypeReason ? ` ${footprint.houseTypeReason}` : ' Confirm the house style.'
      lookupStatus.value = `Matched ${design.address}. This is the real building outline, about ${area} sq ft. The deck starts on the wall facing away from the street, about ${wall} ft long. Suggested house type: ${style}${confidence}.${reason} Use Move deck if the deck is on the wrong side.`
    } else {
      design.useFootprint = false
      design.footprint = null
      lookupStatus.value = footprint.error || 'Address found, but no outline. Using the selected house type.'
    }
  } catch {
    lookupStatus.value = 'Lookup failed. Pick a house type and keep designing.'
    design.useFootprint = false
  } finally {
    looking.value = false
  }
}

function cycleWall() {
  const count = canvas.value?.wallCount() ?? 4
  design.attachEdge = (design.attachEdge + 1) % count
}

function onPlants(plants: SiteDesign['plants']) {
  design.plants = plants
}

function preset(name: CameraPreset) {
  canvas.value?.setCameraPreset(name)
}

function downloadPng() {
  const data = canvas.value?.exportPng()
  if (!data) return
  const link = document.createElement('a')
  link.href = data
  link.download = 'deck-dudes-preview.png'
  link.click()
}

function sendDesign() {
  saveDesign(design)
  const data = canvas.value?.exportPng()
  if (data) savePreview(data)
  router.push('/estimate')
}
</script>

<template>
  <div class="builder-page">
    <div class="builder-stage">
      <YardCanvas ref="canvas" mode="builder" :design="design" :placing="placing" @plants="onPlants" />
      <div class="builder-toolbar">
        <button class="chip" type="button" @click="preset('backyard')">Backyard</button>
        <button class="chip" type="button" @click="preset('street')">Street</button>
        <button class="chip" type="button" @click="preset('top')">Top</button>
        <button class="chip" type="button" @click="preset('deck')">Decking</button>
        <button class="chip" type="button" @click="preset('orbit')">Orbit</button>
        <button class="chip" type="button" @click="downloadPng">Download PNG</button>
      </div>
    </div>
    <aside class="builder-panel">
      <h1>Live builder</h1>
      <p v-show="!isMobile || step === 0" class="status builder-status">{{ lookupStatus }}</p>

      <nav class="builder-steps" aria-label="Builder steps">
        <button
          v-for="(item, index) in STEPS"
          :key="item.id"
          class="chip"
          :class="{ active: step === index }"
          type="button"
          @click="goStep(index)"
        >
          {{ item.label }}
        </button>
      </nav>
      <p class="builder-step-label">Step {{ step + 1 }} of {{ STEPS.length }} · {{ currentStep.label }}</p>

      <div ref="panel" class="builder-step-body">
      <div v-show="showStep(0)" class="builder-step">
        <div class="field">
          <label>Address</label>
          <input v-model="design.address" placeholder="123 Main St, Bismarck, ND" />
        </div>
        <button class="btn" type="button" :disabled="looking" @click="findAddress">Look up house</button>

        <div class="field">
          <label>House type</label>
          <select v-model="design.houseType" @change="applyHouseDefaults">
            <option v-for="pack in HOUSE_PACKS" :key="pack.id" :value="pack.id">{{ pack.name }}</option>
          </select>
        </div>
        <p class="status">{{ design.useFootprint ? `${housePack(design.houseType).summary} Confirm the style if the suggestion does not match the house.` : housePack(design.houseType).summary }}</p>
        <div class="row">
          <button class="chip" :class="{ active: !design.useFootprint }" type="button" @click="design.useFootprint = false">Use house pack</button>
          <button class="chip" :class="{ active: design.useFootprint }" type="button" :disabled="!design.footprint" @click="design.useFootprint = true">Use footprint</button>
          <button class="chip" type="button" @click="cycleWall">{{ wallLabel }}</button>
        </div>
        <p class="status">This moves the deck to the next wall of the house. Use it when the deck is on the wrong side.</p>
        <div class="field">
          <label>Garage side</label>
          <select v-model="design.garageSide">
            <option value="left">Left</option>
            <option value="right">Right</option>
          </select>
        </div>
      </div>

      <div v-show="showStep(1)" class="builder-step">
        <div class="field">
          <label>Deck shape</label>
          <select v-model="design.deck.shape">
            <option value="rect">Rectangle</option>
            <option value="L">L shape</option>
            <option value="wrap">Wrap</option>
          </select>
          <p class="status">{{ shapeNote }}</p>
        </div>
        <div class="field"><label>Width {{ design.deck.widthFt }} ft</label><input v-model.number="design.deck.widthFt" type="range" min="8" max="28" /></div>
        <div class="field"><label>Depth {{ design.deck.depthFt }} ft</label><input v-model.number="design.deck.depthFt" type="range" min="8" max="20" /></div>
        <div class="field"><label>Height {{ design.deck.heightFt }} ft</label><input v-model.number="design.deck.heightFt" type="range" min="1" max="12" /></div>
        <div class="row">
          <button class="chip" :class="{ active: design.deck.covered }" type="button" @click="design.deck.covered = !design.deck.covered">{{ design.deck.covered ? 'Covered' : 'Open deck' }}</button>
        </div>
        <div class="field"><label>Patio door</label><input v-model.number="design.deck.doorOffset" type="range" min="0.15" max="0.85" step="0.01" /></div>
      </div>

      <div v-show="showStep(2)" class="builder-step">
        <div class="field">
          <label>Decking</label>
          <div v-for="family in FLOORING_FAMILIES" :key="family" class="material-group">
            <span class="status">{{ family }}</span>
            <div class="row">
              <button
                v-for="item in FLOORING.filter((entry) => entry.family === family)"
                :key="item.id"
                class="chip"
                :class="{ active: design.deck.flooring === item.id }"
                type="button"
                @click="design.deck.flooring = item.id; preset('deck')"
              >
                {{ item.name }}
              </button>
            </div>
          </div>
          <p class="status">{{ flooring.note }}</p>
        </div>
        <div class="field">
          <label>Board direction</label>
          <select v-model="design.deck.boardDir">
            <option value="width">Across the deck</option>
            <option value="length">Out from the house</option>
          </select>
        </div>
        <div class="field">
          <label>Fascia</label>
          <div class="row">
            <button v-for="item in FASCIA" :key="item.id" class="chip" :class="{ active: design.deck.fascia === item.color }" type="button" @click="design.deck.fascia = item.color">{{ item.name }}</button>
          </div>
        </div>
      </div>

      <div v-show="showStep(3)" class="builder-step">
        <div class="field">
          <label>Railing</label>
          <select v-model="design.deck.railing">
            <option value="none">None</option>
            <option value="wood">Wood</option>
            <option value="metal">Metal</option>
            <option value="cable">Cable</option>
          </select>
        </div>
        <template v-if="design.deck.railing !== 'none'">
          <div class="field">
            <label>Post style</label>
            <select v-model="design.deck.postStyle">
              <option value="square">Square</option>
              <option value="turned">Turned</option>
            </select>
          </div>
          <div class="field"><label>Rail height {{ design.deck.railHeightFt }} ft</label><input v-model.number="design.deck.railHeightFt" type="range" min="3" max="4" step="0.5" /></div>
        </template>

        <div class="field">
          <label>Stairs</label>
          <select v-model="design.deck.stairs">
            <option value="none">None</option>
            <option value="short">Short run</option>
            <option value="long">Long run</option>
          </select>
        </div>
        <template v-if="design.deck.stairs !== 'none'">
          <div class="field">
            <label>Stair layout</label>
            <select v-model="design.deck.stairTurn">
              <option value="straight">Straight</option>
              <option value="corner">Turns a corner</option>
            </select>
          </div>
          <div class="field">
            <label>Stair side</label>
            <select v-model="design.deck.stairSide">
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </select>
          </div>
        </template>
      </div>

      <div v-show="showStep(4)" class="builder-step">
        <div class="row">
          <button class="chip" :class="{ active: design.vegetation }" type="button" @click="design.vegetation = !design.vegetation">Vegetation {{ design.vegetation ? 'on' : 'off' }}</button>
          <button class="chip" :class="{ active: placing }" type="button" @click="placing = !placing">{{ placing ? 'Placing trees' : 'Place trees' }}</button>
          <button class="chip" type="button" @click="canvas?.rotateSelectedPlant()">Rotate tree</button>
          <button class="chip" type="button" @click="canvas?.deleteSelectedPlant()">Delete tree</button>
        </div>
        <p class="status">Click a tree to select it, then drag to move. Shift-click while placing adds a shrub. Grass and sky stay on when vegetation is off.</p>
      </div>

      <div v-show="showStep(5)" class="builder-step">
        <p class="status builder-send-note">Send this backyard design and we will follow up with a real estimate.</p>
        <div class="row" style="margin-top: 1rem">
          <button class="btn builder-send-actions" type="button" @click="sendDesign">Send this design</button>
          <router-link class="btn secondary" to="/estimate">Estimate</router-link>
        </div>
      </div>
      </div>

      <div class="builder-wizard-nav">
        <button class="btn secondary" type="button" :disabled="step === 0" @click="goStep(step - 1)">Back</button>
        <button v-if="step < STEPS.length - 1" class="btn" type="button" @click="goStep(step + 1)">Next: {{ STEPS[step + 1].label }}</button>
        <button v-else class="btn" type="button" @click="sendDesign">Send this design</button>
      </div>
    </aside>
  </div>
</template>
