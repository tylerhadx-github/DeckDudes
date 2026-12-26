<script setup lang="ts">
import { PRICING } from '../data/site'
</script>

<template>
  <main class="page">
    <p class="muted">Custom deck pricing</p>
    <h1>Build your vision</h1>
    <p class="lede">Most projects land in one of these ranges. Finishes, stairs, and site conditions move the number. See the deck in 3D first, then we will give you a firm price.</p>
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
