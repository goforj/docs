<script setup>
import { computed } from 'vue'
import PerformanceChart from './PerformanceChart.vue'
import { databaseSelection, databaseWorkloads } from '../../../../benchmarks/models/charts.mjs'

const props = defineProps({
  group: { type: Object, required: true },
  selected: { type: String, required: true },
  source: { type: String, required: true },
  reproduce: { type: String, required: true },
})
const emit = defineEmits(['select'])
const chart = computed(() => props.group.charts.find(chart => chart.id === props.selected))
const tabs = computed(() => databaseWorkloads(props.group, chart.value))
const panelId = computed(() => `${props.group.id}-results`)

function onTabKeydown(event, index) {
  const length = tabs.value.length
  const targets = {
    ArrowRight: (index + 1) % length,
    ArrowLeft: (index + length - 1) % length,
    Home: 0,
    End: length - 1,
  }
  if (!Object.hasOwn(targets, event.key)) return
  event.preventDefault()
  const nextIndex = targets[event.key]
  emit('select', tabs.value[nextIndex].id)
  event.currentTarget.parentElement.querySelectorAll('[role="tab"]')[nextIndex].focus()
}
</script>

<template>
  <section :id="`bench-${group.id}`" class="bench-workloads">
    <div class="bench-workload-card">
      <!-- VitePress tries to focus hash targets after history navigation. Keep focus on the controls. -->
      <span
        v-for="item in group.charts"
        :id="`bench-${item.id}`"
        :key="item.id"
        class="bench-workload-anchor"
        inert
        aria-hidden="true"
      ></span>
      <div v-if="group.databases" class="bench-workload-tabs bench-databases" role="group" aria-label="Database">
        <button
          v-for="(label, database) in group.databases"
          :key="database"
          type="button"
          :aria-pressed="chart.database === database"
          @click="emit('select', databaseSelection(group, chart, database))"
        >{{ label }}</button>
      </div>
      <div v-if="group.sqliteDrivers && chart.database === 'sqlite'" class="bench-sqlite-drivers" role="group" aria-label="SQLite driver">
        <span class="bench-driver-label">SQLite driver</span>
        <div class="bench-driver-options">
          <button
            v-for="(label, driver) in group.sqliteDrivers"
            :key="driver"
            type="button"
            :aria-pressed="chart.sqliteDriver === driver"
            @click="emit('select', databaseSelection(group, chart, 'sqlite', driver))"
          >{{ label }}</button>
        </div>
        <span class="bench-driver-scope">Same driver for all six clients</span>
      </div>
      <div class="bench-workload-tabs" role="tablist" :aria-label="`${group.label} workloads`">
        <button
          v-for="(item, index) in tabs"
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
        :comparison="group.id === 'database'"
        :workload="chart.key"
        :iterations="chart.iterations"
        :boolean-count="chart.booleanCount"
        :row-label="group.rowLabel"
        :columns="chart.columns"
        :note="`${group.description} ${chart.note}`"
        :environment="chart.environment ?? group.environment"
        :logo="group.logo"
        :source="chart.source ?? source"
        :reproduce="chart.reproduce ?? reproduce"
        :reproduce-command="chart.reproduceCommand ?? group.reproduceCommand"
        :revision="chart.revision ?? group.revision"
        :http="group.id === 'http'"
        embedded
      >
        <slot />
      </PerformanceChart>
    </div>
  </section>
</template>

<style scoped>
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
.bench-workload-tabs button:is([aria-selected='true'], [aria-pressed='true']) {
  border-bottom-color: var(--gf-accent);
  background: var(--gf-accent-soft);
  color: var(--gf-accent-hi);
}
.bench-workload-tabs button:focus-visible {
  outline: 2px solid var(--gf-nav);
  outline-offset: -2px;
}
.bench-sqlite-drivers {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px 14px;
  padding: 12px 22px;
  border-bottom: 1px solid var(--gf-line);
  background: var(--gf-code-chrome);
  font-size: 11px;
}
.bench-driver-label { color: var(--gf-ink); font-weight: 600; }
.bench-driver-options { display: flex; padding: 3px; border: 1px solid var(--gf-line); background: var(--gf-ground); }
.bench-driver-options button { padding: 6px 12px; color: var(--gf-ink-2); font-size: 12px; font-weight: 600; }
.bench-driver-options button:hover { background: var(--gf-code-chrome); }
.bench-driver-options button[aria-pressed='true'] { background: var(--gf-accent-soft); color: var(--gf-accent-hi); box-shadow: inset 0 -2px var(--gf-accent); }
.bench-driver-options button:focus-visible { outline: 2px solid var(--gf-nav); outline-offset: -2px; }
.bench-driver-scope { color: var(--gf-ink-2); }
@media (max-width: 520px) {
  .bench-sqlite-drivers { padding: 10px 12px; gap: 8px 12px; }
  .bench-driver-scope { flex-basis: 100%; }
  .bench-workload-tabs { padding-inline: 12px; }
  .bench-databases { padding-inline: 0; }
  .bench-databases button { flex: 1; padding-inline: 4px; }
  .bench-workload-tabs:not(.bench-databases) button { padding-inline: 10px; }
}
@media (max-width: 360px) {
  .bench-workload-tabs:not(:has(button:nth-child(5))) {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    padding-inline: 0;
  }
  .bench-workload-tabs button { padding-inline: 4px; }
}
</style>
