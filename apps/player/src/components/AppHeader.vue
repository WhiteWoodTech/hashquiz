<template>
  <header class="app-header">
    <a class="app-header__home" :href="MENU_PATH" aria-label="HashQuiz, accueil" @click="followLink">
      <BrandLogo inline />
    </a>
  </header>
</template>

<script setup lang="ts">
import { BrandLogo } from '@hashquiz/ui'
import { followLink, MENU_PATH } from '../solo/route'
</script>

<style scoped>
/* Centered logo in the page flow: it scrolls away, leaving the whole screen to the question on phones. */
.app-header { display: flex; justify-content: center; margin: 0 0 1rem; }
.app-header__home { display: block; height: 1.75rem; border-radius: var(--hq-radius-sm); }
.app-header__home:focus-visible { outline: 2px solid var(--hq-accent); outline-offset: 4px; }
</style>
