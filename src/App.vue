<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import SiteFooter from './components/SiteFooter.vue'
import SiteHeader from './components/SiteHeader.vue'

const route = useRoute()
const bare = computed(() => route.path === '/' || route.path === '/builder')
</script>

<template>
  <SiteHeader />
  <router-view />
  <SiteFooter v-if="!bare" />
</template>
