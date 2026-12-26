<script setup lang="ts">
import { computed, reactive } from 'vue'
import { FLOORING } from '../data/defaults'
import { SITE } from '../data/site'
import { PAGES } from '../lib/content'
import { loadDesign, loadPreview } from '../lib/storage'

const design = loadDesign()
const preview = loadPreview()
const form = reactive({
  name: '',
  email: '',
  phone: '',
  address: design.address,
  city: 'Bismarck',
  notes: '',
})

const summary = computed(() => {
  const deck = design.deck
  const flooring = FLOORING.find((item) => item.id === deck.flooring)?.name ?? deck.flooring
  const cover = deck.covered ? 'covered' : 'open'
  const turn = deck.stairTurn === 'corner' ? 'corner stairs' : 'straight stairs'
  return `${design.houseType.replaceAll('_', ' ')} · ${deck.widthFt}×${deck.depthFt} ft · ${flooring} · ${deck.railing} rail · ${cover} · ${turn}`
})

function submit() {
  const body = [
    `Name: ${form.name}`,
    `Email: ${form.email}`,
    `Phone: ${form.phone}`,
    `Address: ${form.address}, ${form.city}`,
    `Design: ${summary.value}`,
    `Notes: ${form.notes}`,
    'Please contact me within 24 hours.',
  ].join('\n')
  window.location.href = `${SITE.emailHref}?subject=${encodeURIComponent('Deck estimate request')}&body=${encodeURIComponent(body)}`
}
</script>

<template>
  <main class="page">
    <p class="muted">{{ PAGES.estimateEyebrow }}</p>
    <h1>{{ PAGES.estimateTitle }}</h1>
    <p class="lede">{{ PAGES.estimateLede }}</p>
    <img v-if="preview" class="preview-shot" :src="preview" alt="Current 3D deck preview" />
    <p v-if="preview" class="muted">{{ summary }}</p>
    <form class="form-grid" @submit.prevent="submit">
      <div class="field"><label>Name</label><input v-model="form.name" required /></div>
      <div class="field"><label>Email</label><input v-model="form.email" type="email" required /></div>
      <div class="field"><label>Phone</label><input v-model="form.phone" /></div>
      <div class="field"><label>Address</label><input v-model="form.address" /></div>
      <div class="field">
        <label>City</label>
        <select v-model="form.city">
          <option>Bismarck</option>
          <option>Mandan</option>
          <option>Lincoln</option>
        </select>
      </div>
      <div class="field"><label>Project notes</label><textarea v-model="form.notes" rows="5" placeholder="Walkout, existing deck, photos, timing…" /></div>
      <button class="btn" type="submit">Send estimate request</button>
    </form>
    <p class="muted">Or call <a :href="SITE.phoneHref">{{ SITE.phone }}</a> / email <a :href="SITE.emailHref">{{ SITE.email }}</a>.</p>
  </main>
</template>
