<script setup>
import { computed } from 'vue'
import { VPImage } from 'vitepress/theme'

const props = defineProps({
  name: { type: String, required: true },
  alt: { type: String, required: true },
  height: { type: Number, default: 1290 },
  priority: { type: Boolean, default: false },
})

const captures = import.meta.glob('../../../assets/grafana/*.webp', {
  eager: true,
  import: 'default',
  query: '?url',
})
const image = computed(() => ({
  light: captures[`../../../assets/grafana/${props.name}-light.webp`],
  dark: captures[`../../../assets/grafana/${props.name}-dark.webp`],
}))
</script>

<template>
  <figure class="gf-kits-panel grafana-screenshot">
    <VPImage
      :image="image"
      :alt="alt"
      :aria-label="'Enlarge image. ' + alt"
      class="gf-lightboxable"
      role="button"
      tabindex="0"
      width="2160"
      :height="height"
      loading="lazy"
      :fetchpriority="priority ? 'high' : undefined"
      decoding="async"
    />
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
