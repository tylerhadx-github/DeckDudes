<script setup lang="ts">
import { PAGES, PROJECTS } from '../lib/content'
</script>

<template>
  <main class="page">
    <p class="muted">{{ PAGES.projectsEyebrow }}</p>
    <h1>{{ PAGES.projectsTitle }}</h1>
    <p class="lede">{{ PAGES.projectsLede }}</p>
    <div class="gallery" style="margin-top: 1.5rem">
      <img v-for="project in PROJECTS" :key="project.image" :src="project.image" :alt="project.alt" />
    </div>
  </main>
</template>
