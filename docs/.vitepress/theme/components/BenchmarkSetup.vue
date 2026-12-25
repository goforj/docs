<script setup>
const props = defineProps({ kind: { type: String, required: true } })

const setups = {
  process: { label: 'In process', title: 'Runs inside the application process.' },
  local: { label: 'Local disk', title: 'Uses local files or an embedded engine on disk.' },
  loopback: { label: 'Loopback', title: 'Connects to a service over the local loopback interface.' },
  service: { label: 'Service', title: 'Uses a backend service endpoint.' },
}
</script>

<template>
  <span v-if="setups[props.kind]" class="bench-setup" :data-setup="props.kind" :title="setups[props.kind].title">
    {{ setups[props.kind].label }}
  </span>
</template>

<style scoped>
.bench-setup {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  inline-size: 64px;
  border: 1px solid var(--gf-line-strong);
  border-radius: 4px;
  padding: 1px 5px;
  color: var(--gf-ink-2);
  font: 600 10px/1.35 var(--gf-font-body);
  white-space: nowrap;
}
.bench-setup:is([data-setup='process'], [data-setup='local']) {
  border-color: var(--gf-accent);
  background: var(--gf-accent-soft);
  color: var(--gf-accent-hi);
}
</style>
