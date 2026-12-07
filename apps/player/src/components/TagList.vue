<template>
  <ul class="tags">
    <li v-for="t in shown" :key="t.tag">
      <a class="tags__tag" :href="tagPath(t.tag)" @click="followLink">
        {{ t.tag }} <span class="tags__count">{{ t.count }}</span>
      </a>
    </li>
    <li v-if="hidden > 0">
      <a class="tags__tag tags__tag--more" :href="TAGS_PATH" :aria-label="`Voir les ${tags.length} tags`" @click="followLink">
        + {{ hidden }}
      </a>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { TagCount } from '@hashquiz/core/decks'
import { followLink, tagPath, TAGS_PATH } from '../route'

/** Tag links, host style (`/host` deck list); with `limit`, the most used ones and a « + N » link to `/tags`. */
const props = defineProps<{ tags: TagCount[]; limit?: number }>()
const shown = computed(() => (props.limit !== undefined ? props.tags.slice(0, props.limit) : props.tags))
const hidden = computed(() => props.tags.length - shown.value.length)
</script>

<style scoped>
.tags { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.5rem; }
.tags__tag {
  display: inline-flex; align-items: center; gap: 0.5rem;
  padding: 0.35rem 0.8rem;
  background: color-mix(in srgb, var(--hq-surface) 82%, transparent);
  border: 1px solid var(--hq-border);
  border-radius: var(--hq-radius-sm);
  color: var(--hq-text);
  text-decoration: none;
  font-size: 0.9rem;
}
.tags__tag:hover { border-color: var(--hq-accent); }
.tags__tag:focus-visible { outline: 2px solid var(--hq-accent); outline-offset: 2px; }
.tags__tag--more { color: var(--hq-accent); font-weight: 700; }
.tags__count { color: var(--hq-text-muted); font-size: 0.85em; }
</style>
