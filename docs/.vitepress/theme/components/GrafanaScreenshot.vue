<script setup>
import { computed } from 'vue'
import { useData } from 'vitepress'

const props = defineProps({
  name: { type: String, required: true },
  alt: { type: String, required: true },
  height: { type: Number, default: 1290 },
  eager: { type: Boolean, default: false },
})

const captures = import.meta.glob('../../../assets/grafana/*.webp', {
  eager: true,
  import: 'default',
  query: '?url',
})
const { isDark } = useData()
const src = computed(() => {
  const theme = isDark.value ? 'dark' : 'light'
  return captures[`../../../assets/grafana/${props.name}-${theme}.webp`]
})
</script>

<template>
  <figure class="gf-kits-panel grafana-screenshot">
    <img
      :src="src"
      :alt="alt"
      :aria-label="'Enlarge image. ' + alt"
      class="gf-lightboxable"
      role="button"
      tabindex="0"
      width="2160"
      :height="height"
      :loading="eager ? 'eager' : 'lazy'"
      :fetchpriority="eager ? 'high' : undefined"
      decoding="async"
    >
  </figure>
</template>

<style scoped>
.gf-kits .grafana-screenshot {
  border-radius: 14px;
  background: var(--gf-surface);
}

.gf-kits .grafana-screenshot:focus-within {
  outline: 2px solid var(--gf-accent);
  outline-offset: 4px;
}

.gf-kits p + .grafana-screenshot {
  margin-top: 24px;
}
</style>
