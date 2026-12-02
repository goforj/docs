<script setup>
import { computed, ref } from 'vue'
import { lucideIconBodies, simpleIconBodies } from 'virtual:goforj-icons'

const props = defineProps({ badge: { type: Object, required: true } })
const imageFailed = ref(false)
const icon = computed(() => {
  if (props.badge.kind === 'go') return simpleIconBodies.go
  if (props.badge.kind === 'release_count') return lucideIconBodies['rows-3']
  if (props.badge.kind === 'latest_release') return lucideIconBodies['package-2']
  if (props.badge.kind === 'coverage') return lucideIconBodies['shield-check']
  if (props.badge.kind.endsWith('integration_tests')) return lucideIconBodies['git-branch']
  return lucideIconBodies.activity
})
</script>

<template>
  <li class="gf-library-proof-badge" :class="{ 'has-image': badge.image }" :data-kind="badge.kind" :style="badge.image ? { '--proof-image-width': badge.imageWidth + 'px' } : undefined">
    <a v-if="badge.href" class="gf-library-proof-badge__link" :href="badge.href">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" v-html="icon" />
      <span>{{ badge.label }}</span>
    </a>
    <img
      v-else-if="badge.image && !imageFailed"
      :src="badge.image"
      :alt="badge.label"
      :width="badge.imageWidth"
      height="20"
      loading="lazy"
      decoding="async"
      @error="imageFailed = true"
    />
    <template v-else>
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        focusable="false"
        :fill="badge.kind === 'go' ? 'currentColor' : 'none'"
        :stroke="badge.kind === 'go' ? 'none' : 'currentColor'"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        v-html="icon"
      />
      <span>{{ badge.label }}</span>
    </template>
  </li>
</template>
