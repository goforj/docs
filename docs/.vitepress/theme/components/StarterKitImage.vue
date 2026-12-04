<script setup>
import { computed } from 'vue'
import { VPImage } from 'vitepress/theme'

const props = defineProps({ name: { type: String, required: true } })
const images = import.meta.glob('../../../assets/starter-kits/*.png', {
  eager: true,
  query: '?url',
  import: 'default'
})
const image = computed(() => ({
  light: images[`../../../assets/starter-kits/${props.name}-light.png`],
  dark: images[`../../../assets/starter-kits/${props.name}.png`],
}))
</script>

<template>
  <VPImage :image="image" loading="lazy" />
</template>
