<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import YardCanvas from '../components/YardCanvas.vue'
import { defaultDesign } from '../data/defaults'
import { CHAPTERS, PROCESS, SITE, STATS } from '../data/site'

const design = defaultDesign()
const progress = ref(0)
const chapter = ref(0)
const playing = ref(false)
let playTimer = 0

const current = computed(() => CHAPTERS[chapter.value])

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
  }, 3200)
}

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  window.clearInterval(playTimer)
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
            {{ item.num }} {{ item.label }}
          </button>
        </div>
        <div class="film-copy">
          <div class="film-kicker">{{ SITE.area }}</div>
          <h1 class="film-title">{{ current.title }}</h1>
          <p v-if="chapter === 0" class="film-body">Custom decks for Bismarck, Mandan, and Lincoln. {{ STATS[0].value }} projects, a {{ STATS[1].value }}-year workmanship guarantee, and a {{ STATS[2].value }}-day average install.</p>
          <p v-else-if="chapter === 1" class="film-body">{{ PROCESS[0].body }} Open the live builder, pick a house or address, and watch the backyard update.</p>
          <p v-else-if="chapter === 2" class="film-body">Flooring, railing, stairs, and the patio door, previewed in daylight before a single board is ordered.</p>
          <p v-else-if="chapter === 3" class="film-body">Footings, a 5-year workmanship guarantee, and Trex Pro 25-year product coverage against stains and fading.</p>
          <p v-else class="film-body">Love your deck before you spend a dime. Send the design, call {{ SITE.phone }}, or write {{ SITE.email }}.</p>
          <div class="row" style="margin-top: 1rem">
            <router-link v-if="chapter === 1" class="btn" to="/builder">Open the live builder</router-link>
            <router-link v-else-if="chapter === 4" class="btn" to="/estimate">Get an estimate</router-link>
            <router-link v-else class="btn" to="/builder">See it live in 3D</router-link>
            <router-link class="btn secondary" to="/pricing">Pricing</router-link>
          </div>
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
