<template>
  <div class="modes" role="group" aria-label="Mode de jeu">
    <template v-for="o in options" :key="o.key">
      <a
        v-if="o.href"
        class="modes__mode"
        :class="{ 'modes__mode--on': modelValue === o.key }"
        :href="o.href"
        :aria-current="modelValue === o.key ? 'page' : undefined"
        @click="followLink"
      >{{ o.label }}</a>
      <button
        v-else
        type="button"
        class="modes__mode"
        :class="{ 'modes__mode--on': modelValue === o.key }"
        :aria-pressed="modelValue === o.key"
        @click="emit('update:modelValue', o.key)"
      >{{ o.label }}</button>
    </template>
  </div>
</template>

<script setup lang="ts" generic="K extends string">
import { followLink } from '../route'

/** Solo / room switch: buttons on the home, links (one URL per mode) on a quiz page. */
defineProps<{ modelValue: K; options: { key: K; label: string; href?: string }[] }>()
const emit = defineEmits<{ 'update:modelValue': [key: K] }>()
</script>

<style scoped>
.modes {
  display: flex; width: 100%; margin-bottom: 1.75rem; padding: 0.25rem;
  background: var(--hq-surface); border: 1px solid var(--hq-border); border-radius: var(--hq-radius);
}
.modes__mode {
  flex: 1 1 0; padding: 0.6rem 0.5rem; font: inherit; font-size: 0.95rem; font-weight: 600; cursor: pointer;
  color: var(--hq-text-muted); background: transparent; border: none; border-radius: var(--hq-radius-sm);
  text-align: center; text-decoration: none;
}
.modes__mode:hover { color: var(--hq-text); }
.modes__mode--on { background: var(--hq-accent); color: var(--hq-text); }
.modes__mode:focus-visible { outline: 2px solid var(--hq-accent-2); outline-offset: 2px; }
</style>
