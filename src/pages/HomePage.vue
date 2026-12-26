<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import YardCanvas from '../components/YardCanvas.vue'
import { FLOORING, defaultDesign } from '../data/defaults'
import { CHAPTERS, SITE } from '../data/site'
import type { FlooringId, RailingId, StairTurn } from '../types'

const design = reactive(defaultDesign())
const progress = ref(0)
const chapter = ref(0)
const playing = ref(false)
const showcase = ref('')
let playTimer = 0
let showTimer = 0
let showIndex = 0

const MATERIALS: FlooringId[] = ['pt_pine', 'cedar', 'saddle', 'spiced_rum', 'havana_gold', 'island_mist', 'lava_rock', 'pvc_slate']
const RAILS: RailingId[] = ['wood', 'metal', 'cable']
const LAYOUTS: { covered: boolean; stairTurn: StairTurn; label: string }[] = [
  { covered: false, stairTurn: 'straight', label: 'Open deck with straight stairs' },
  { covered: false, stairTurn: 'corner', label: 'Open deck with stairs that turn a corner' },
  { covered: true, stairTurn: 'straight', label: 'Covered deck with straight stairs' },
  { covered: true, stairTurn: 'corner', label: 'Covered deck with stairs that turn a corner' },
]

const current = computed(() => CHAPTERS[chapter.value])

function materialName(id: FlooringId) {
  return FLOORING.find((item) => item.id === id)?.name ?? id
}

function applyShowcase() {
  design.deck.stairs = 'long'
  design.deck.stairSide = 'center'
  if (chapter.value === 0) {
    const id = MATERIALS[showIndex % MATERIALS.length]
    design.deck.flooring = id
    design.deck.railing = 'metal'
    design.deck.covered = false
    design.deck.stairTurn = 'straight'
    showcase.value = materialName(id)
    return
  }
  if (chapter.value === 1) {
    const rail = RAILS[showIndex % RAILS.length]
    design.deck.flooring = 'saddle'
    design.deck.railing = rail
    design.deck.covered = false
    design.deck.stairTurn = 'straight'
    showcase.value = rail === 'wood' ? 'Wood railing' : rail === 'metal' ? 'Metal railing' : 'Cable railing'
    return
  }
  if (chapter.value === 2) {
    const layout = LAYOUTS[showIndex % LAYOUTS.length]
    design.deck.flooring = 'spiced_rum'
    design.deck.railing = 'metal'
    design.deck.covered = layout.covered
    design.deck.stairTurn = layout.stairTurn
    showcase.value = layout.label
    return
  }
  design.deck.flooring = 'saddle'
  design.deck.railing = 'metal'
  design.deck.covered = chapter.value === 4
  design.deck.stairTurn = 'straight'
  showcase.value = chapter.value === 3 ? 'Posts, footings, and the finished deck' : 'A finished backyard deck'
}

function startShowcase() {
  window.clearInterval(showTimer)
  showIndex = 0
  applyShowcase()
  if (chapter.value > 2) return
  showTimer = window.setInterval(() => {
    showIndex += 1
    applyShowcase()
  }, 1800)
}

function onScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight
  progress.value = max > 0 ? window.scrollY / max : 0
  chapter.value = Math.min(CHAPTERS.length - 1, Math.round(progress.value * (CHAPTERS.length - 1)))
}

function goChapter(index: number) {
  const max = document.documentElement.scrollHeight - window.innerHeight
  window.scrollTo({ top: (index / (CHAPTERS.length - 1)) * max, behavior: 'smooth' })
}

function playTour() {
  playing.value = !playing.value
  window.clearInterval(playTimer)
  if (!playing.value) return
  playTimer = window.setInterval(() => {
    const next = chapter.value + 1
    if (next >= CHAPTERS.length) {
      playing.value = false
      window.clearInterval(playTimer)
      return
    }
    goChapter(next)
  }, 6400)
}

watch(chapter, () => startShowcase())

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()
  startShowcase()
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  window.clearInterval(playTimer)
  window.clearInterval(showTimer)
})
</script>

<template>
  <div class="film">
    <div class="film-stage">
      <YardCanvas mode="film" :design="design" :progress="progress" />
      <div class="film-overlay">
        <div class="chapter-nav">
          <button
            v-for="(item, index) in CHAPTERS"
            :key="item.id"
            :class="{ active: chapter === index }"
            type="button"
            @click="goChapter(index)"
          >
            <span class="chapter-num">{{ item.num }}</span>
            <span class="chapter-label">{{ item.label }}</span>
          </button>
        </div>
        <div class="film-copy">
          <div class="film-kicker">{{ SITE.area }}</div>
          <h1 class="film-title">{{ current.title }}</h1>
          <p class="film-now">{{ showcase }}</p>
          <p v-if="chapter === 0" class="film-body">Real wood, Trex composite, and PVC, shown on the deck itself so the grain and board lines are the thing you judge.</p>
          <p v-else-if="chapter === 1" class="film-body">Wood, metal, and cable railing, changed on the same deck so the view and the enclosure are easy to compare.</p>
          <p v-else-if="chapter === 2" class="film-body">An open deck or a covered one, with stairs that run straight out or turn a corner into the yard.</p>
          <p v-else-if="chapter === 3" class="film-body">Footings, a 5-year workmanship guarantee, and Trex Pro 25-year product coverage against stains and fading.</p>
          <p v-else class="film-body">Love your deck before you spend a dime. Send the design, call {{ SITE.phone }}, or write {{ SITE.email }}.</p>
          <div class="row film-actions">
            <router-link v-if="chapter === 4" class="btn" to="/estimate">Get an estimate</router-link>
            <router-link v-else class="btn" to="/builder">See it live in 3D</router-link>
            <router-link class="btn secondary" to="/pricing">Pricing</router-link>
          </div>
        </div>
        <div class="film-mobile-cta">
          <router-link class="btn" to="/builder">Builder · See it live in 3D</router-link>
        </div>
        <div class="film-controls">
          <div class="counter">{{ current.num }} / 05</div>
          <div class="row">
            <button class="btn ghost" type="button" @click="goChapter(Math.max(0, chapter - 1))">Previous</button>
            <button class="btn ghost" type="button" @click="playTour">{{ playing ? 'Pause tour' : 'Play tour' }}</button>
            <button class="btn ghost" type="button" @click="goChapter(Math.min(CHAPTERS.length - 1, chapter + 1))">Next</button>
          </div>
          <div class="scroll-hint">Scroll</div>
        </div>
      </div>
    </div>
  </div>
</template>
