<script setup lang="ts">
import { PROJECTS } from '../data/site'
</script>

<template>
  <main class="page">
    <p class="muted">Completed projects</p>
    <h1>70+ Dreams Built</h1>
    <p class="lede">Turn your vision into reality. Experience your home in a new way. Guaranteed. Everything from initial design to the final punch list is done with 5 star service.</p>
    <div class="gallery" style="margin-top: 1.5rem">
      <img v-for="project in PROJECTS" :key="project.src" :src="project.src" :alt="project.alt" />
    </div>
  </main>
</template>
