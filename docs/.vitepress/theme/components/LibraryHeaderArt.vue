<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { withBase } from 'vitepress'
import { lucideIconBodies } from 'virtual:goforj-icons'
import { data as libraries } from './library-metadata.data.js'

const logoLibraries = Object.keys(libraries).filter(slug => !libraries[slug].banner)
const opening = ['web', 'queue', 'process'].filter(slug => logoLibraries.includes(slug))
const packages = [...opening, ...logoLibraries.sort().filter(slug => !opening.includes(slug))]
const groupSize = 3
const groupCount = Math.ceil(packages.length / groupSize)
const group = ref(0)
const slide = ref('slide-next')
const ready = ref(false)
const reducedMotion = ref(false)
const paused = ref(false)
const hovered = ref(false)
const focused = ref(false)
const root = ref(null)
const featured = computed(() => Array.from({ length: groupSize }, (_, index) => {
  const slug = packages[(group.value * groupSize + index) % packages.length]
  return { slug, ...libraries[slug] }
}))
let timer
let motion

function move(direction) {
  slide.value = direction > 0 ? 'slide-next' : 'slide-previous'
  group.value = (group.value + direction + groupCount) % groupCount
}

function updateMotion() {
  reducedMotion.value = motion.matches
}

function hideOutgoingMarks(element) {
  element.inert = true
  element.setAttribute('aria-hidden', 'true')
}

onMounted(() => {
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  updateMotion()
  motion.addEventListener('change', updateMotion)
  ready.value = true
  timer = window.setInterval(() => {
    if (paused.value || hovered.value || focused.value || reducedMotion.value || document.hidden) return
    const bounds = root.value.getBoundingClientRect()
    if (bounds.bottom > 0 && bounds.top < window.innerHeight) move(1)
  }, 3200)
})

onBeforeUnmount(() => {
  window.clearInterval(timer)
  motion?.removeEventListener('change', updateMotion)
})
</script>

<template>
  <div
    ref="root"
    class="gf-library-header-art"
    @pointerenter="hovered = $event.pointerType === 'mouse'"
    @pointerleave="hovered = false"
    @focusin="focused = true"
    @focusout="focused = $event.currentTarget.contains($event.relatedTarget)"
  >
    <nav aria-label="Featured libraries">
      <Transition :name="slide" :css="!reducedMotion" @before-leave="hideOutgoingMarks">
        <div :key="group" class="gf-library-header-art__marks">
          <a v-for="item in featured" :key="item.slug" :href="withBase('/' + item.slug)" :aria-label="item.name + ' documentation'">
            <img :src="withBase(item.mark)" alt="" width="192" height="192" />
          </a>
        </div>
      </Transition>
    </nav>

    <div class="gf-library-header-art__controls" role="group" aria-label="Featured library controls">
      <button type="button" aria-label="Previous libraries" :disabled="!ready" @click="move(-1)">
        <svg viewBox="0 0 24 24" aria-hidden="true" v-html="lucideIconBodies['chevron-left']" />
      </button>
      <button
        v-if="!reducedMotion"
        type="button"
        :aria-label="paused ? 'Play library rotation' : 'Pause library rotation'"
        :disabled="!ready"
        @click="paused = !paused"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" v-html="lucideIconBodies[paused ? 'play' : 'pause']" />
      </button>
      <button type="button" aria-label="Next libraries" :disabled="!ready" @click="move(1)">
        <svg viewBox="0 0 24 24" aria-hidden="true" v-html="lucideIconBodies['chevron-right']" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.gf-library-header-art {
  position: relative;
  isolation: isolate;
  width: min(100%, 490px);
  justify-self: center;
  padding: 13px 2px 3px;
}
.dark .gf-library-header-art::before {
  position: absolute;
  z-index: -1;
  inset: 8% 0;
  background:
    linear-gradient(120deg, transparent 8%, color-mix(in srgb, var(--gf-accent) 22%, transparent) 49%, transparent 94%),
    repeating-linear-gradient(120deg, transparent 0 9px, var(--gf-line) 10px 11px);
  mask-image: radial-gradient(ellipse, #000 22%, transparent 72%);
  content: '';
}
.gf-library-header-art nav {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  aspect-ratio: 3 / 1;
  overflow: clip;
  overflow-clip-margin: 4px;
}
.dark .gf-library-header-art nav::after {
  position: absolute;
  z-index: -1;
  inset: auto 4% 2% 4%;
  height: 2px;
  background: linear-gradient(90deg, transparent, var(--gf-accent) 47%, transparent);
  content: '';
}
.gf-library-header-art__marks {
  grid-area: 1 / 1;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: center;
}
.slide-next-enter-active, .slide-next-leave-active,
.slide-previous-enter-active, .slide-previous-leave-active {
  transition: transform 440ms cubic-bezier(.2, .7, .25, 1), opacity 350ms ease;
}
.slide-next-enter-from, .slide-previous-leave-to {
  opacity: 0;
  transform: translateX(16%);
}
.slide-next-leave-to, .slide-previous-enter-from {
  opacity: 0;
  transform: translateX(-16%);
}
.gf-library-header-art a {
  display: grid;
  place-items: center;
  min-width: 0;
  min-height: 0;
  height: 100%;
  padding: 4px 6px;
}
.gf-library-header-art a:hover { transform: translateY(-3px); }
.gf-library-header-art a:focus-visible { outline: 2px solid var(--gf-accent); outline-offset: 2px; border-radius: 4px; }
.gf-library-header-art img {
  width: 100%;
  height: 100%;
  min-height: 0;
  margin: 0;
  object-fit: contain;
}
.dark .gf-library-header-art img {
  filter: drop-shadow(0 7px 10px color-mix(in srgb, var(--gf-ground-deep) 70%, transparent));
}

.gf-library-header-art__controls {
  display: flex;
  justify-content: flex-end;
  gap: 5px;
  margin-top: 6px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 160ms ease;
}
.gf-library-header-art:hover .gf-library-header-art__controls,
.gf-library-header-art:focus-within .gf-library-header-art__controls {
  opacity: 1;
  pointer-events: auto;
}
@media (hover: none) {
  .gf-library-header-art__controls { opacity: 1; pointer-events: auto; }
}
.gf-library-header-art__controls button {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 1px solid var(--gf-line);
  border-radius: 4px;
  background: var(--gf-ground-alt);
  color: var(--gf-ink-2);
}
.gf-library-header-art__controls button:not(:disabled):hover { color: var(--gf-accent-hi); border-color: var(--gf-accent); }
.gf-library-header-art__controls button:disabled { opacity: .45; }
.gf-library-header-art__controls svg { width: 15px; height: 15px; }
.gf-library-header-art__controls svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
@media (prefers-reduced-motion: reduce) {
  .gf-library-header-art__controls { transition: none; }
  .gf-library-header-art a:hover { transform: none; }
}
</style>
