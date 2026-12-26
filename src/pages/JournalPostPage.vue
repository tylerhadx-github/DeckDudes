<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { formatJournalDate, journalPost, renderMarkdown } from '../lib/content'

const route = useRoute()
const post = computed(() => journalPost(String(route.params.slug)))
const html = computed(() => (post.value ? renderMarkdown(post.value.body) : ''))
</script>

<template>
  <main class="page">
    <p v-if="!post"><router-link to="/journal">Back to the journal</router-link></p>
    <article v-else>
      <p class="muted">{{ post.author }} · {{ formatJournalDate(post.date) }}</p>
      <h1>{{ post.title }}</h1>
      <img v-if="post.cover" class="journal-hero" :src="post.cover" :alt="post.title" />
      <div class="journal-body" v-html="html"></div>
      <p><router-link to="/journal">All journal posts</router-link></p>
    </article>
  </main>
</template>
