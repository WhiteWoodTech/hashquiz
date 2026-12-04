<template>
  <canvas ref="canvas" class="fx-fireworks" aria-hidden="true" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { mountScene } from './fx/loop'
import { fireworksScene } from './fx/scenes/fireworks'

/**
 * Fireworks over the whole viewport, behind the page content of the enclosing stacking context
 * (z-index -1: the player's `.app`), for the solo end screen. Stops starting new ones after `duration` s.
 */
const props = withDefaults(defineProps<{ duration?: number }>(), { duration: 10 })

const canvas = ref<HTMLCanvasElement | null>(null)
let handle: ReturnType<typeof mountScene> | null = null

onMounted(() => {
  if (canvas.value) handle = mountScene(canvas.value, fireworksScene, () => ({ duration: props.duration }))
})
onBeforeUnmount(() => handle?.destroy())
</script>

<style scoped>
.fx-fireworks {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  z-index: -1;
  display: block;
  pointer-events: none;
}
</style>
