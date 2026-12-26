<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { journalPost } from '../data/journal'

const route = useRoute()
const post = computed(() => journalPost(String(route.params.slug)))
</script>

<template>
  <main class="page">
    <p v-if="!post"><router-link to="/journal">Back to the journal</router-link></p>
    <article v-else>
      <p class="muted">{{ post.author }} · {{ post.date }}</p>
      <h1>{{ post.title }}</h1>
      <p v-for="paragraph in post.body" :key="paragraph" class="lede">{{ paragraph }}</p>
      <p><router-link to="/journal">All journal posts</router-link></p>
    </article>
  </main>
</template>
