<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vitepress'
import periods from '../../data/library-periods.json'
import { data } from './releases.data.js'
import { changeTopics, compareVersion, inRange, matching, matchingLibraries, restoredLimit } from '../../releases.mjs'

const { releases, packages } = data
const route = useRoute()
const libraryAnchors = ['library-release-lines', 'reading-the-history', 'driver-and-test-hygiene', ...new Set(packages.map(item => item.name.toLowerCase()))]
const latest = releases[0]
const libraries = [...new Set([...releases.flatMap(r => r.libraries), ...packages.map(p => p.name)])].sort()
const topics = [...changeTopics, 'Breaking changes', 'Upgrade steps']
const compare = ref(false)
const from = ref(releases[1].version)
const to = ref(latest.version)
const topic = ref('')
const library = ref('')
const query = ref('')
const controls = ref(null)
const limit = ref(releases.length)
const filtered = computed(() => Boolean(topic.value || library.value || query.value.trim()))
const range = computed(() => compare.value ? inRange(releases, from.value, to.value) : releases)
const results = computed(() => matching(range.value, query.value, topic.value, library.value, libraries, packages))
const libraryResults = computed(() => {
  if (topic.value && !changeTopics.includes(topic.value)) return []
  const selected = new Set(range.value.map(r => r.version))
  return matchingLibraries(packages, query.value, library.value, libraries, topic.value)
    .filter(p => !compare.value || selected.has(p.period))
})
const initialPackages = 3
const packageLimit = ref(initialPackages)
watch([query, library, topic, from, to, compare], () => { packageLimit.value = initialPackages }, { flush: 'sync' })
const actions = computed(() => range.value.filter(r => r.hasSteps).reverse())
const display = computed(() => compare.value || filtered.value ? results.value : results.value.slice(0, limit.value))
const date = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', day: 'numeric', timeZone: 'UTC' })
const format = r => date.format(new Date(r.date))
const pageSize = 10
function clearFilters() {
  query.value = topic.value = library.value = ''
}
// Leave the input in view while the first result replaces a long checklist on phones.
watch(filtered, active => {
  if (active && controls.value && matchMedia('(max-width: 760px)').matches &&
      controls.value.getBoundingClientRect().top > 180) {
    controls.value.scrollIntoView({ block: 'start', behavior: 'instant' })
  }
}, { flush: 'post' })
function toggleCompare() {
  compare.value = !compare.value
  clearFilters()
}
function readLocation() {
  const params = new URLSearchParams(location.search)
  const start = params.get('from')
  const end = params.get('to')
  const valid = v => releases.some(r => r.version === v)
  compare.value = valid(start) && valid(end) && compareVersion(start, end) < 0
  if (compare.value) {
    from.value = start
    to.value = end
  }
  query.value = params.get('q') || ''
  topic.value = topics.includes(params.get('topic')) ? params.get('topic') : ''
  library.value = libraries.includes(params.get('library')) ? params.get('library') : ''
  limit.value = restoredLimit(params.get('shown'), pageSize, releases.length)
  packageLimit.value = restoredLimit(params.get('shownLibraries'), initialPackages, packages.length)
}
// Old links circulated before each tag had its own page.
function legacyAnchor() {
  const hash = location.hash.slice(1)
  if (!hash) return
  const target = releases.find(r => r.version.replaceAll('.', '-') === hash)
  if (target) location.replace(target.url)
  else if (hash === 'v0-1-x') location.replace('/versions/releases/v0.1.0')
  else if (hash === 'earlier-framework-releases') location.replace('/versions/releases/v0.20.0')
  else if (hash === 'first-party-library-ecosystem') location.replace('/versions/libraries')
  else {
    const page = releases.find(r => r.anchors.includes(hash))
    if (page) location.replace(page.url + '#' + hash)
    else if (libraryAnchors.includes(hash)) location.replace('/versions/libraries#' + hash)
  }
}
onMounted(() => {
  readLocation()
  legacyAnchor()
  window.addEventListener('popstate', readLocation)
  window.addEventListener('hashchange', legacyAnchor)
})
onUnmounted(() => {
  window.removeEventListener('popstate', readLocation)
  window.removeEventListener('hashchange', legacyAnchor)
})
watch([compare, from, to, query, topic, library, limit, packageLimit], () => {
  if (route.path !== '/versions/changelog') return
  const url = new URL(location.href)
  const state = { from: compare.value && from.value, to: compare.value && to.value,
    shownLibraries: packageLimit.value > initialPackages && packageLimit.value,
    shown: limit.value > pageSize && limit.value, q: query.value.trim(), topic: topic.value, library: library.value }
  for (const [key, value] of Object.entries(state)) {
    if (value) url.searchParams.set(key, value)
    else url.searchParams.delete(key)
  }
  history.replaceState(history.state, '', url)
})
</script>

<template>
  <main class="releases">
    <header>
      <h1>Release notes</h1>
      <nav aria-label="Release resources">
        <a href="/versions/libraries">Library releases ↗</a>
        <a href="/getting-started/upgrading">Upgrade guide ↗</a>
        <a href="/versions/releases.xml" aria-label="Subscribe to releases via RSS" target="_blank" rel="noopener">RSS ↗</a>
      </nav>
    </header>
    <a v-if="!compare && periods.sinceLatest" class="recent" href="/versions/libraries#since-latest">
      Since {{ latest.version }} · {{ Object.entries(periods.sinceLatest).map(([name, tags]) => name + ' ' + tags).join(', ') }} ↗
    </a>
    <div ref="controls" class="controls">
      <label class="search">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
        <input v-model="query" type="search" aria-label="Search releases" placeholder="Search versions, commands or changes">
      </label>
      <select v-model="library" aria-label="Filter by library">
        <option value="">All libraries</option>
        <option v-for="name in libraries" :key="name">{{ name }}</option>
      </select>
      <button class="compare" :aria-pressed="compare" @click="toggleCompare">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 7h16l-4-4M20 17H4l4 4"/></svg>
        {{ compare ? 'Exit comparison' : 'Compare versions' }}
      </button>
    </div>
    <section v-if="compare" class="range">
      <div class="pair">
        <label>From
          <select v-model="from">
            <option v-for="r in releases.slice(1)" :key="r.version" :disabled="compareVersion(r.version, to) >= 0">{{ r.version }}</option>
          </select>
        </label>
        <span>→</span>
        <label>To
          <select v-model="to">
            <option v-for="r in releases.slice(0,-1)" :key="r.version" :disabled="compareVersion(r.version, from) <= 0">{{ r.version }}</option>
          </select>
        </label>
        <span>{{ range.length }} {{ range.length === 1 ? 'release' : 'releases' }} after {{ from }}</span>
      </div>
      <details class="checklist" :open="!filtered">
        <summary>Upgrade steps <span>· {{ actions.length }} {{ actions.length === 1 ? 'release' : 'releases' }}</span></summary>
        <p>For the full range, in upgrade order. Check which steps apply to your Project.</p>
        <p v-if="!actions.length">No specific steps recorded. Review the release notes below.</p>
        <div v-for="r in actions" :key="r.version" class="step">
          <a :href="r.url">{{ r.version }}</a>
          <div>
            <div v-for="(action, kind) in r.upgrades" :key="kind"><b>{{ kind }}</b> {{ action }}</div>
          </div>
        </div>
      </details>
    </section>
    <div class="tabs">
      <button v-for="item in ['', ...topics]" :key="item" :aria-pressed="topic === item" @click="topic = item">{{ item || 'All changes' }}</button>
      <span aria-live="polite">{{ results.length }} framework {{ results.length === 1 ? 'release' : 'releases' }}<template v-if="libraryResults.length"> · {{ libraryResults.length }} library {{ libraryResults.length === 1 ? 'release' : 'releases' }}</template></span>
    </div>
    <section v-if="libraryResults.length" class="packages">
      <h2>Standalone library releases</h2>
      <div v-for="item in libraryResults.slice(0, packageLimit)" :key="item.name + item.version">
        <a :href="item.detail || item.url">{{ item.name }} {{ item.version }} ↗</a>
        <small>{{ format(item) }}{{ item.source ? ' · source date' : '' }}</small>
        <p>{{ item.summary }}</p>
      </div>
      <button v-if="packageLimit < libraryResults.length" @click="packageLimit += 10">Show more library releases ↓</button>
    </section>
    <div v-if="!display.length && !libraryResults.length" class="empty">No matching releases. <button @click="clearFilters">Clear filters</button></div>
    <article v-for="r in display" :key="r.version" :id="r.version.replaceAll('.', '-')">
      <div class="stamp">
        <a :href="r.url">{{ r.version }}</a>
        <time :datetime="r.date">{{ format(r) }}</time>
        <small v-if="r.provenance === 'source'">Source date</small>
      </div>
      <div class="body">
        <div class="meta">
          <b v-if="r.version === latest.version">Latest release</b>
          <b v-if="r.breaking">Breaking changes</b>
          <span>Go {{ r.go }}+</span>
          <span v-if="r.examples">{{ r.examples }} {{ r.examples === 1 ? 'example' : 'examples' }}</span>
        </div>
        <h2><a :href="r.url">{{ r.headline }} <span>↗</span></a></h2>
        <section v-for="(items, kind) in r.changes" :key="kind" class="changes" :data-kind="kind">
          <h3>{{ kind === 'Features' ? 'New features' : kind }}</h3>
          <ul>
            <li v-for="(text, area) in items" :key="area"><strong>{{ area }}</strong> · {{ text }}</li>
          </ul>
          <a v-if="kind === 'Features' && r.preview && items[r.previewArea]" :href="r.url" class="recording">
            <picture>
              <source media="(prefers-reduced-motion: reduce)" :srcset="'/assets/releases/' + r.preview + '.png'">
              <img :src="'/assets/releases/' + r.preview + '.gif'" :alt="r.previewAlt" loading="lazy">
            </picture>
          </a>
          <div v-if="kind === 'Performance' && r.measurement && items[r.metricArea]" class="metric"><strong>{{ r.measurement }}</strong>{{ r.metric }}</div>
        </section>
        <div v-if="r.sections.length && !changeTopics.includes(topic)" class="sections">
          <a v-for="section in r.sections" :key="section.id" :href="r.url + '#' + section.id">{{ section.title }}&nbsp;↗</a>
        </div>
        <div v-if="r.hasSteps && !changeTopics.includes(topic)" class="upgrades">
          <h3>Upgrade considerations</h3>
          <p v-for="(action, kind) in r.upgrades" :key="kind"><strong>{{ kind }}</strong> · {{ action }}</p>
        </div>
        <div v-if="r.libraries?.length" class="tags">
          <button v-for="name in r.libraries" :key="name" :aria-pressed="library === name" @click="library = library === name ? '' : name">{{ name }}</button>
        </div>
      </div>
    </article>
    <button v-if="!compare && !filtered && limit < releases.length" class="more" @click="limit += pageSize">Show older releases ↓</button>
    <footer>Release dates use UTC. Source dates identify the tagged commit when no release was published. <a href="/versions/">Version policy</a></footer>
  </main>
</template>

<style scoped>
.releases{max-width:1112px;margin:auto;padding:52px 36px 80px;color:var(--gf-ink);font:16px/1.6 var(--gf-font-body);--rule:1px solid var(--gf-line);--hot:var(--gf-accent-hi)}
header,nav,.controls,.search,.compare,.tabs,.pair,.pair label,.tags,.meta,.metric{display:flex;align-items:center;gap:12px}
header{justify-content:space-between;margin-bottom:26px}
h1,h2{font-family:var(--gf-font-display);font-weight:650;line-height:1.15}
h1{font-size:40px;letter-spacing:-1.7px}
nav{flex-wrap:wrap;gap:24px;font-size:14px}
a:hover,button:hover,.stamp a,footer a,.step a,.body h2 span{color:var(--hot)}
.meta,.stamp a,.step a,.metric strong{font-family:var(--gf-font-mono)}
.meta{font-size:12px;flex-wrap:wrap;row-gap:2px;color:var(--gf-ink-2)}
.meta b{text-transform:uppercase;letter-spacing:1px;color:var(--hot)}
.changes{margin-top:18px;--mark:var(--hot)}
.changes[data-kind="Features"]{--mark:light-dark(#08755b,#64d8ad)}
.changes[data-kind="Performance"]{--mark:light-dark(#7352be,#bfa5ff)}
.changes[data-kind="Maintenance"]{--mark:var(--gf-ink-2)}
h3{font-size:14px;font-weight:650;margin:0 0 6px}
.changes h3{color:var(--mark)}
.changes ul{list-style:disc;padding-left:18px;margin:0}
.changes li{color:var(--gf-ink-2);font-size:15px;overflow-wrap:anywhere}
.changes li+li{margin-top:5px}
.changes li::marker{color:var(--mark)}
.changes strong{color:var(--gf-ink);font-weight:600}
.recording{display:block;width:fit-content;max-width:100%;margin-top:14px}
.recording img{display:block;border-radius:9px;width:auto;max-width:100%;max-height:290px}
p,footer,.stamp time,.stamp small,.pair>span,.tabs span{color:var(--gf-ink-2)}
.controls{margin-bottom:18px;scroll-margin-top:124px}
.search,select,.compare,.more{border:var(--rule);border-radius:9px;padding:0 15px;height:44px;font-size:14px;background:var(--gf-ground-alt);color:var(--gf-ink)}
.search{flex:1;min-width:0}
input{flex:1;min-width:0;outline:none}
svg{width:18px;height:18px;flex-shrink:0}
.search:focus-within,:focus-visible{outline:2px solid var(--hot);outline-offset:3px}
input:focus-visible{outline:0}
select{appearance:auto;cursor:pointer}
.compare,.more{font-weight:600;justify-content:center}
.compare{background:var(--gf-ink);color:var(--gf-ground);border-color:transparent}
.compare:hover{background:var(--hot);color:var(--gf-ground)}
.tabs,.tags{flex-wrap:wrap}
.tabs{gap:20px;font-size:14px;border-bottom:var(--rule);color:var(--gf-ink-2)}
.tabs button{padding:8px 0;border-bottom:2px solid transparent}
.tabs button[aria-pressed=true]{color:var(--hot);border-color:currentColor}
.tabs span{margin-left:auto;font-size:13px}
article,.step{display:grid;grid-template-columns:174px 1fr;border-bottom:var(--rule)}
article{padding:30px 0}
.stamp{display:flex;flex-direction:column;align-items:flex-start}
.stamp a{font-size:18px;font-weight:600;color:var(--gf-ink)}
.stamp time,.stamp small,footer{font-size:13px}
.body{position:relative;padding-left:32px;border-left:var(--rule);min-width:0}
.body:before{content:"";position:absolute;left:-5px;top:6px;width:9px;height:9px;border-radius:100%;background:var(--gf-ground);border:2px solid var(--hot)}
.body h2{font-size:25px;letter-spacing:-.65px;margin:7px 0}
.body h2 span{font-size:17px}
.metric{margin-top:14px;font-size:14px}
.metric strong{color:var(--hot);font-size:16px}
.recent{display:block;width:fit-content;color:var(--hot);font-size:14px;margin:-10px 0 20px}
.sections{display:flex;flex-wrap:wrap;gap:4px 18px;margin-top:12px;font-size:14px}
.sections a{font-size:13px;color:var(--hot);overflow-wrap:anywhere}
.sections a:hover{text-decoration:underline}
.upgrades{margin-top:14px;padding-left:14px;border-left:2px solid var(--gf-accent-line);font-size:14px;overflow-wrap:anywhere}
.upgrades strong{color:var(--gf-ink)}
.upgrades p+p{margin-top:5px}
.upgrades h3{color:var(--gf-ink-2);font-size:13px}
.tags{gap:6px;margin-top:14px}
.tags button,.step b{background:var(--gf-ground-alt);border:var(--rule);border-radius:6px;font-size:12px;line-height:22px;padding:0 9px}
.tags button[aria-pressed=true]{color:var(--hot);border-color:currentColor}
.more{margin:26px auto;display:block}
footer,.empty{margin-top:30px}
.range{padding:24px;border:var(--rule);border-radius:14px;margin:24px 0}
.pair{flex-wrap:wrap;font-size:14px}
.checklist summary{cursor:pointer;margin:18px 0 4px;font-size:20px;font-weight:600}
.checklist summary span,.packages small{font-size:13px;color:var(--gf-ink-2);font-weight:400}
.step>div>div+div{margin-top:10px}
.packages{margin-top:20px;padding:18px;border:var(--rule);border-radius:12px}
.packages h2{font-size:17px}
.packages>div{margin-top:14px;font-size:15px}
.packages a,.packages button{font-weight:600;color:var(--hot)}
.packages button{margin-top:14px;font-size:14px}
.packages small{margin-left:10px}
.packages p{overflow-wrap:anywhere}
.range p{font-size:14px;margin-bottom:14px}
.step{grid-template-columns:110px 1fr;gap:12px;border-top:var(--rule);border-bottom:none;padding:14px 0;font-size:15px}
.step b{display:inline-block;margin-right:5px}
@media(max-width:760px){
.releases{padding:30px 20px 56px}
header,article,.step{display:block}
h1{font-size:34px}
nav{margin-top:12px;gap:15px}
.range{padding:20px}
.changes li{font-size:14px}
.controls{flex-wrap:wrap;gap:9px}
.search{flex-basis:100%}
.controls select,.compare{flex:1;padding:0 6px;font-size:13px;min-width:0;gap:5px}
.tabs{gap:5px 14px;font-size:13px}
.tabs span{margin-left:0}
.stamp{flex-direction:row;gap:12px;align-items:baseline;margin-bottom:12px}
.body{border:0;padding:0}
.body:before{display:none}
.body h2{font-size:22px}
.metric{flex-wrap:wrap;gap:5px 10px}
.pair label{gap:4px}
.pair select{padding:0 4px}
}
</style>
