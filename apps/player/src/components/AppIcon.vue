<template>
  <svg class="app-icon" :viewBox="ICONS[name].box" aria-hidden="true" focusable="false">
    <path
      v-for="(d, i) in ICONS[name].paths"
      :key="i"
      :d="d"
      :class="ICONS[name].fill ? 'app-icon__fill' : 'app-icon__stroke'"
    />
  </svg>
</template>

<script setup lang="ts">
/** Small decorative icons; the button or link around one carries its accessible name. */
export type IconName = 'replay' | 'home' | 'share' | 'github' | 'star'

defineProps<{ name: IconName }>()

const ICONS: Record<IconName, { box: string; fill?: boolean; paths: string[] }> = {
  replay: { box: '0 0 24 24', paths: ['M4.5 12a7.5 7.5 0 1 0 2.2-5.3', 'M4 3v5h5'] },
  home: { box: '0 0 24 24', paths: ['M3 11.5 12 4l9 7.5', 'M5.5 10v10h5v-6h3v6h5V10'] },
  share: { box: '0 0 24 24', paths: ['M12 3v12', 'M7.5 7.5 12 3l4.5 4.5', 'M5 11v9h14v-9'] },
  // Octicons mark-github and star-fill (MIT, GitHub).
  github: {
    box: '0 0 16 16',
    fill: true,
    paths: ['M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z'],
  },
  star: {
    box: '0 0 16 16',
    fill: true,
    paths: ['M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z'],
  },
}
</script>

<style scoped>
.app-icon { width: 1.25em; height: 1.25em; flex-shrink: 0; display: block; }
.app-icon__stroke { fill: none; stroke: currentColor; stroke-width: 2.25; stroke-linecap: square; stroke-linejoin: miter; }
.app-icon__fill { fill: currentColor; }
</style>
