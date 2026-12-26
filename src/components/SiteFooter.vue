<script setup lang="ts">
import { SITE } from '../data/site'
</script>

<template>
  <footer class="site-footer">
    <div>
      <strong>{{ SITE.name }}</strong>
      <p class="muted">{{ SITE.area }}</p>
    </div>
    <div>
      <a :href="SITE.phoneHref">{{ SITE.phone }}</a><br />
      <a :href="SITE.emailHref">{{ SITE.email }}</a>
    </div>
    <div class="row">
      <a v-for="item in SITE.social" :key="item.href" :href="item.href" target="_blank" rel="noreferrer">{{ item.label }}</a>
    </div>
  </footer>
</template>
