<script setup lang="ts">
import { JOURNAL, PAGES, formatJournalDate } from '../lib/content'
</script>

<template>
  <main class="page">
    <p class="muted">{{ PAGES.journalEyebrow }}</p>
    <h1>{{ PAGES.journalTitle }}</h1>
    <div class="card-grid">
      <article v-for="post in JOURNAL" :key="post.slug" class="card">
        <img v-if="post.cover" class="journal-cover" :src="post.cover" :alt="post.title" />
        <p class="muted">{{ post.author }} · {{ formatJournalDate(post.date) }}</p>
        <h2>{{ post.title }}</h2>
        <p>{{ post.excerpt }}</p>
        <router-link :to="`/journal/${post.slug}`">Read more</router-link>
      </article>
    </div>
  </main>
</template>
