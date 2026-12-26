<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import YardCanvas from '../components/YardCanvas.vue'
import { FASCIA, FLOORING, defaultDesign } from '../data/defaults'
import { HOUSE_PACKS, housePack } from '../data/houses'
import { geocodeAddress, lookupFootprint, ringToLonLat } from '../lib/lookup'
import { saveDesign, savePreview } from '../lib/storage'
import type { CameraPreset, SiteDesign } from '../types'

const router = useRouter()
const design = reactive<SiteDesign>(defaultDesign())
const canvas = ref<InstanceType<typeof YardCanvas> | null>(null)
const placing = ref(false)
const lookupStatus = ref('Enter a Bismarck, Mandan, or Lincoln address, or pick a house type.')
const looking = ref(false)

function applyHouseDefaults() {
  const pack = housePack(design.houseType)
  design.deck.heightFt = pack.walkout ? 8 : Math.max(2, Math.round(pack.firstFloorM / 0.3048) + 1)
}

async function findAddress() {
  looking.value = true
  lookupStatus.value = 'Looking up that address…'
  try {
    const geo = await geocodeAddress(design.address)
    if (!geo.ok || geo.lat == null || geo.lon == null) {
      lookupStatus.value = geo.error || 'No match. Pick a house type to continue.'
      design.useFootprint = false
      return
    }
    design.lat = geo.lat
    design.lon = geo.lon
    design.address = geo.label || design.address
    const footprint = await lookupFootprint(geo.lat, geo.lon)
    if (footprint.ok && footprint.ring?.length) {
      design.footprint = ringToLonLat(footprint.ring)
      design.footprintHeightM = footprint.heightM ?? null
      design.useFootprint = true
      design.attachEdge = 0
      lookupStatus.value = `Found a house outline from ${footprint.source}. Choose the backyard wall, then set the deck.`
      requestAnimationFrame(() => canvas.value?.setCameraPreset('backyard'))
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
        <button class="chip" type="button" @click="preset('orbit')">Orbit</button>
        <button class="chip" type="button" @click="downloadPng">Download PNG</button>
      </div>
    </div>
    <aside class="builder-panel">
      <h1>Live builder</h1>
      <p class="status">{{ lookupStatus }}</p>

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
      <p class="status">{{ housePack(design.houseType).summary }}</p>
      <div class="row">
        <button class="chip" :class="{ active: !design.useFootprint }" type="button" @click="design.useFootprint = false">Use house pack</button>
        <button class="chip" :class="{ active: design.useFootprint }" type="button" :disabled="!design.footprint" @click="design.useFootprint = true">Use footprint</button>
        <button class="chip" type="button" @click="cycleWall">Backyard wall {{ design.attachEdge + 1 }}</button>
      </div>
      <div class="field">
        <label>Garage side</label>
        <select v-model="design.garageSide">
          <option value="left">Left</option>
          <option value="right">Right</option>
        </select>
      </div>

      <div class="field">
        <label>Deck shape</label>
        <select v-model="design.deck.shape">
          <option value="rect">Rectangle</option>
          <option value="L">L shape</option>
          <option value="wrap">Wrap</option>
        </select>
      </div>
      <div class="field"><label>Width {{ design.deck.widthFt }} ft</label><input v-model.number="design.deck.widthFt" type="range" min="8" max="28" /></div>
      <div class="field"><label>Depth {{ design.deck.depthFt }} ft</label><input v-model.number="design.deck.depthFt" type="range" min="8" max="20" /></div>
      <div class="field"><label>Height {{ design.deck.heightFt }} ft</label><input v-model.number="design.deck.heightFt" type="range" min="1" max="12" /></div>

      <div class="field">
        <label>Flooring</label>
        <div class="row">
          <button v-for="item in FLOORING" :key="item.id" class="chip" :class="{ active: design.deck.flooring === item.id }" type="button" @click="design.deck.flooring = item.id">{{ item.name }}</button>
        </div>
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

      <div class="field">
        <label>Railing</label>
        <select v-model="design.deck.railing">
          <option value="none">None</option>
          <option value="wood">Wood</option>
          <option value="metal">Metal</option>
          <option value="cable">Cable</option>
        </select>
      </div>
      <div class="field">
        <label>Post style</label>
        <select v-model="design.deck.postStyle">
          <option value="square">Square</option>
          <option value="turned">Turned</option>
        </select>
      </div>
      <div class="field"><label>Rail height {{ design.deck.railHeightFt }} ft</label><input v-model.number="design.deck.railHeightFt" type="range" min="3" max="4" step="0.5" /></div>

      <div class="field">
        <label>Stairs</label>
        <select v-model="design.deck.stairs">
          <option value="none">None</option>
          <option value="short">Short run</option>
          <option value="long">Long run</option>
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
      <div class="field"><label>Patio door</label><input v-model.number="design.deck.doorOffset" type="range" min="0.15" max="0.85" step="0.01" /></div>

      <div class="row">
        <button class="chip" :class="{ active: design.vegetation }" type="button" @click="design.vegetation = !design.vegetation">Vegetation {{ design.vegetation ? 'on' : 'off' }}</button>
        <button class="chip" :class="{ active: placing }" type="button" @click="placing = !placing">{{ placing ? 'Placing trees' : 'Place trees' }}</button>
        <button class="chip" type="button" @click="canvas?.rotateSelectedPlant()">Rotate tree</button>
        <button class="chip" type="button" @click="canvas?.deleteSelectedPlant()">Delete tree</button>
      </div>
      <p class="status">Click a tree to select it, then drag to move. Shift-click while placing adds a shrub. Grass and sky stay on when vegetation is off.</p>

      <div class="row" style="margin-top: 1rem">
        <button class="btn" type="button" @click="sendDesign">Send this design</button>
        <router-link class="btn secondary" to="/estimate">Estimate</router-link>
      </div>
    </aside>
  </div>
</template>
