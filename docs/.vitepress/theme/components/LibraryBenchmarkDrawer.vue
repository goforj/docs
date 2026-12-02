<script setup>
import { nextTick, ref, shallowRef } from 'vue'
import { withBase } from 'vitepress'
import PerformanceChart from './PerformanceChart.vue'

const dialog = ref(null)
const selected = shallowRef(null)

async function open(library) {
  selected.value = library
  await nextTick()
  dialog.value.showModal()
  dialog.value.scrollTop = 0
}

function close() {
  dialog.value.close()
}

defineExpose({ open })
</script>

<template>
  <dialog ref="dialog" class="gf-library-benchmark-drawer" aria-labelledby="gf-library-benchmark-title" @click.self="close">
    <div class="gf-library-benchmark-drawer__body">
      <header class="gf-library-benchmark-drawer__header">
        <h2 id="gf-library-benchmark-title">{{ selected?.name }} benchmarks</h2>
        <button type="button" aria-label="Close benchmarks" autofocus @click="close">
          <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m5 5 10 10m0-10L5 15" /></svg>
        </button>
      </header>
      <div v-if="selected" class="gf-library-benchmark-drawer__content">
        <PerformanceChart
          :key="selected.repo"
          :id="`library-${selected.repo}`"
          :title="selected.name"
          :logo="withBase(`/assets/library-marks/${selected.repo}.webp`)"
          :operation="selected.benchmarkPreview.operation"
          :rows="selected.benchmarkPreview.rows"
          :source="selected.benchmarkPreview.source"
          :reproduce="selected.benchmarkPreview.reproduce"
          :note="selected.benchmarkPreview.conditions"
          :http="selected.benchmarkPreview.http"
          embedded
        />
        <p class="gf-library-benchmark-drawer__more"><a :href="withBase(selected.benchmarkPreview.href)">See the full comparison and source data →</a></p>
      </div>
    </div>
  </dialog>
</template>
