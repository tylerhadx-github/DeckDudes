<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { SITE } from '../data/site'

const NAV = [
  { to: '/', label: 'Home' },
  { to: '/builder', label: 'Builder' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/projects', label: 'Projects' },
  { to: '/journal', label: 'Journal' },
  { to: '/estimate', label: 'Estimate' },
] as const

const route = useRoute()
const menuOpen = ref(false)

function closeMenu() {
  menuOpen.value = false
}

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') closeMenu()
}

function onResize() {
  if (window.innerWidth > 900) closeMenu()
}

watch(() => route.fullPath, closeMenu)
watch(menuOpen, (open) => {
  document.body.style.overflow = open ? 'hidden' : ''
})

onMounted(() => {
  window.addEventListener('keydown', onKey)
  window.addEventListener('resize', onResize)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('resize', onResize)
  document.body.style.overflow = ''
})
</script>

<template>
  <header class="site-header">
    <router-link class="brand" to="/">{{ SITE.name }}</router-link>
    <nav class="nav-links" aria-label="Primary">
      <router-link v-for="item in NAV" :key="item.to" :to="item.to">{{ item.label }}</router-link>
    </nav>
    <div class="header-end">
      <button
        class="nav-toggle"
        type="button"
        :aria-expanded="menuOpen"
        aria-controls="mobile-nav"
        @click="menuOpen = !menuOpen"
      >
        {{ menuOpen ? 'Close' : 'Menu' }}
      </button>
      <a class="header-cta" :href="SITE.phoneHref">{{ SITE.phone }}</a>
    </div>
    <button
      v-if="menuOpen"
      class="nav-backdrop"
      type="button"
      aria-label="Close menu"
      @click="closeMenu"
    />
    <nav
      v-if="menuOpen"
      id="mobile-nav"
      class="nav-mobile"
      aria-label="Mobile"
    >
      <router-link
        v-for="item in NAV"
        :key="item.to"
        :to="item.to"
        @click="closeMenu"
      >
        {{ item.label }}
      </router-link>
    </nav>
  </header>
</template>
