<script setup lang="ts">
import { PRICING } from '../data/site'
import { PAGES } from '../lib/content'
</script>

<template>
  <main class="page">
    <p class="muted">{{ PAGES.pricingEyebrow }}</p>
    <h1>{{ PAGES.pricingTitle }}</h1>
    <p class="lede">{{ PAGES.pricingLede }}</p>
    <div class="card-grid">
      <article v-for="item in PRICING" :key="item.name" class="card">
        <h2>{{ item.name }}</h2>
        <p><strong>{{ item.range }}</strong></p>
        <p class="muted">{{ item.body }}</p>
      </article>
    </div>
    <p style="margin-top: 1.5rem">
      <router-link class="btn" to="/builder">Preview a deck</router-link>
      <router-link class="btn secondary" to="/estimate" style="margin-left: 0.5rem">Get an estimate</router-link>
    </p>
  </main>
</template>
