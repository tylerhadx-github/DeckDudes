<script setup lang="ts">
import { JOURNAL } from '../data/journal'
</script>

<template>
  <main class="page">
    <p class="muted">Journal</p>
    <h1>Notes from the jobsite</h1>
    <div class="card-grid">
      <article v-for="post in JOURNAL" :key="post.slug" class="card">
        <p class="muted">{{ post.author }} · {{ post.date }}</p>
        <h2>{{ post.title }}</h2>
        <p>{{ post.excerpt }}</p>
        <router-link :to="`/journal/${post.slug}`">Read more</router-link>
      </article>
    </div>
  </main>
</template>
