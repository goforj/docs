<script setup>
import { simpleIconBodies } from 'virtual:goforj-icons'

defineProps({ kit: { type: String, required: true } })
</script>

<template>
  <span class="gf-kit-logos" :class="`gf-kit-logos--${kit}`" aria-hidden="true">
    <template v-if="kit === 'templ_htmx'">
      <img src="/assets/frontend/templ.svg" alt="" width="600" height="83" loading="lazy" />
      <svg viewBox="0 0 24 24" v-html="simpleIconBodies.htmx" />
    </template>
    <svg v-else viewBox="0 0 24 24" v-html="simpleIconBodies[kit === 'vue' ? 'vuedotjs' : 'react']" />
  </span>
</template>

<style scoped>
.gf-kit-logos {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 48px;
}

.gf-kit-logos svg {
  flex: none;
  width: 44px;
  height: 44px;
  fill: currentColor;
}

.gf-kit-logos img {
  display: block;
  width: 156px;
  max-width: calc(100% - 48px);
  height: auto;
}

.gf-kit-logos--vue { color: #42b883; }
.gf-kit-logos--react { color: #149eca; }
.dark .gf-kit-logos--react { color: #61dafb; }
.gf-kit-logos--templ_htmx { color: #365eac; }
.dark .gf-kit-logos--templ_htmx { color: #87a9ef; }
.gf-kit-logos--templ_htmx svg { width: 36px; height: 36px; }
</style>
