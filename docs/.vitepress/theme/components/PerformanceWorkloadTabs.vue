<script setup>
import { computed } from 'vue'
import PerformanceChart from './PerformanceChart.vue'

const props = defineProps({
  group: { type: Object, required: true },
  selected: { type: String, required: true },
  source: { type: String, required: true },
  reproduce: { type: String, required: true },
})
const emit = defineEmits(['select'])
const chart = computed(() => props.group.charts.find(chart => chart.id === props.selected))
const panelId = computed(() => `${props.group.id}-results`)

function onTabKeydown(event, index) {
  const length = props.group.charts.length
  const targets = {
    ArrowRight: (index + 1) % length,
    ArrowLeft: (index + length - 1) % length,
    Home: 0,
    End: length - 1,
  }
  if (!Object.hasOwn(targets, event.key)) return
  event.preventDefault()
  const nextIndex = targets[event.key]
  emit('select', props.group.charts[nextIndex].id)
  event.currentTarget.parentElement.querySelectorAll('[role="tab"]')[nextIndex].focus()
}
</script>

<template>
  <section :id="`bench-${group.id}`" class="bench-workloads">
    <div class="bench-workload-heading">
      <h2>
        <a class="bench-section-link" :href="`#bench-${group.id}`">{{ group.heading }}<span aria-hidden="true">#</span></a>
      </h2>
      <p>{{ group.description }}</p>
    </div>
    <div class="bench-workload-card">
      <span
        v-for="item in group.charts"
        :id="`bench-${item.id}`"
        :key="item.id"
        class="bench-workload-anchor"
        aria-hidden="true"
      ></span>
      <div class="bench-workload-tabs" role="tablist" :aria-label="`${group.label} workloads`">
        <button
          v-for="(item, index) in group.charts"
          :id="`bench-tab-${item.id}`"
          :key="item.id"
          type="button"
          role="tab"
          :aria-controls="`bench-${panelId}`"
          :aria-selected="selected === item.id"
          :tabindex="selected === item.id ? 0 : -1"
          @click="emit('select', item.id)"
          @keydown="onTabKeydown($event, index)"
        >{{ item.tab }}</button>
      </div>
      <PerformanceChart
        :id="panelId"
        role="tabpanel"
        :aria-labelledby="`bench-tab-${selected}`"
        tabindex="0"
        :title="chart.title"
        :operation="chart.operation"
        :rows="chart.rows"
        :note="chart.note"
        :environment="group.environment"
        :logo="group.logo"
        :source="source"
        :reproduce="reproduce"
        :http="group.id === 'http'"
        embedded
      />
    </div>
  </section>
</template>

<style scoped>
.bench-workloads,
.bench-workload-anchor {
  scroll-margin-top: 90px;
}
.bench-workload-heading {
  margin-bottom: 14px;
}
.bench-workload-heading > p {
  font-size: 12px;
  line-height: 1.6;
  color: var(--gf-ink-2);
  margin: 8px 0 0;
}
.bench-workload-heading h2 {
  font: 500 27px var(--gf-font-display);
  letter-spacing: -0.04em;
  margin: 0;
  color: var(--gf-ink);
  padding: 0;
  border: 0;
}
.bench-section-link { color: inherit; text-decoration: none; }
.bench-section-link > span { margin-left: 10px; font-size: .6em; color: var(--gf-ink-3); }
.bench-section-link:hover > span { color: var(--gf-nav); }
.bench-workload-card {
  position: relative;
  border: 1px solid var(--gf-line);
  background: var(--gf-ground);
}
.bench-workload-card :deep(.bench-chart) { border: 0; }
.bench-workload-anchor {
  position: absolute;
  top: 0;
}
.bench-workload-tabs {
  display: flex;
  flex-wrap: wrap;
  padding-inline: 22px;
  border-bottom: 1px solid var(--gf-line);
}
.bench-workload-tabs button {
  padding: 9px 14px;
  border-bottom: 2px solid transparent;
  color: var(--gf-ink-2);
  font-size: 12px;
  font-weight: 600;
}
.bench-workload-tabs button:hover { background: var(--gf-code-chrome); }
.bench-workload-tabs button[aria-selected='true'] {
  border-bottom-color: var(--gf-accent);
  background: var(--gf-accent-soft);
  color: var(--gf-accent-hi);
}
.bench-workload-tabs button:focus-visible {
  outline: 2px solid var(--gf-nav);
  outline-offset: -2px;
}
@media (max-width: 800px) {
  .bench-workload-heading h2 { font-size: 24px; }
}
@media (max-width: 520px) {
  .bench-workload-tabs { padding-inline: 12px; }
  .bench-workload-tabs button { padding-inline: 10px; }
}
@media (max-width: 360px) {
  .bench-workload-tabs {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    padding-inline: 0;
  }
  .bench-workload-tabs button { padding-inline: 4px; }
}
</style>
