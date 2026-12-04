<script setup>
import { computed } from 'vue'
import { VPImage } from 'vitepress/theme'
import overviewDark from '../../../assets/lighthouse/overview.png'
import overviewLight from '../../../assets/lighthouse/overview-light.png'
import requestsDark from '../../../assets/lighthouse/request-inspect.png'
import requestsLight from '../../../assets/lighthouse/request-inspect-light.png'

const props = defineProps({ name: { type: String, required: true } })
const images = {
  overview: {
    dark: overviewDark,
    light: overviewLight,
    alt: 'Lighthouse dashboard showing connected agents and the sample App’s database, cache, storage, queues, and other resources',
    height: 1696
  },
  requests: {
    dark: requestsDark,
    light: requestsLight,
    alt: 'Lighthouse Requests view showing a successful session request with cache calls, a SQLite query, and the HTTP exchange in its timeline',
    height: 1600
  }
}

const image = computed(() => images[props.name])
</script>

<template>
  <VPImage
    class="gf-lighthouse-screenshot"
    :image="image"
    :alt="image.alt"
    width="2560"
    :height="image.height"
    loading="lazy"
    decoding="async"
  />
</template>

<style>
.vp-doc .gf-lighthouse-screenshot {
  border-radius: 0;
}
</style>
