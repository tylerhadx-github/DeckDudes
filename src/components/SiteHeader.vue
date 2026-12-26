<script setup lang="ts">
import { SITE } from '../data/site'
</script>

<template>
  <header class="site-header">
    <router-link class="brand" to="/">{{ SITE.name }}</router-link>
    <nav class="nav-links">
      <router-link to="/">Home</router-link>
      <router-link to="/builder">Builder</router-link>
      <router-link to="/pricing">Pricing</router-link>
      <router-link to="/projects">Projects</router-link>
      <router-link to="/journal">Journal</router-link>
      <router-link to="/estimate">Estimate</router-link>
    </nav>
    <a class="header-cta" :href="SITE.phoneHref">{{ SITE.phone }}</a>
  </header>
</template>
