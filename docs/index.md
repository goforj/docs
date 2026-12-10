---
layout: home
title: GoForj - The composable stack for building with Go
titleTemplate: false
ogImage: /assets/goforj-og-20261204-light.png
ogImageAlt: GoForj, the composable stack for building with Go
ogImageWidth: 2400
ogImageHeight: 1260
description: Build APIs, workers, CLIs, and full web products in Go. Explicit wiring, interchangeable drivers, and the tools to run it all.
---

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { VPImage } from 'vitepress/theme'
import openapiDark from './assets/openapi/openapi-dark.png'
import openapiLight from './assets/openapi/openapi-light.png'
import { lucideIconBodies } from 'virtual:goforj-icons'
import HomeExamplePanel from './.vitepress/theme/components/HomeExamplePanel.vue'
import StarterKitLogos from './.vitepress/theme/components/StarterKitLogos.vue'
import LighthouseImage from './.vitepress/theme/components/LighthouseImage.vue'
import RuntimeTopology from './.vitepress/theme/components/RuntimeTopology.vue'
import ProjectAppsDiagram from './.vitepress/theme/components/ProjectAppsDiagram.vue'
import DevTerminalPreview from './.vitepress/theme/components/DevTerminalPreview.vue'
import proofStats from './.vitepress/data/proof-stats.json'

// Proof band numbers are generated, not written. See bin/collect-proof-stats.mjs
// for methodology.
const PROOF = [
  { count: Math.floor(proofStats.totals.testFunctions / 100) * 100, suffix: '+', label: 'test functions in first-party libraries' },
  { count: Math.floor(proofStats.totals.integrationTests / 10) * 10, suffix: '+', label: 'integration test runs against real backends' },
  { count: proofStats.totals.drivers, suffix: '', label: 'drivers across six infrastructure libraries' },
  { count: proofStats.totals.libraries, suffix: '', label: 'libraries you can use independently' }
]
const fmt = (n) => n.toLocaleString('en-US')

const swapMode = ref('local')

// The Environment Reference lists supported drivers and required settings.
const SWAP_DRIVERS = [
  { key: 'DB_DRIVER', local: 'sqlite', production: 'postgres', options: ['sqlite', 'mysql', 'postgres'] },
  { key: 'CACHE_DRIVER', local: 'memory', production: 'redis', options: ['memory', 'file', 'null', 'redis', 'memcached', 'dynamodb', 'sqlite', 'postgres', 'mysql', 'nats'] },
  { key: 'STORAGE_PHOTOS_DRIVER', local: 'local', production: 's3', options: ['local', 'memory', 'redis', 'ftp', 'sftp', 's3', 'gcs', 'dropbox', 'rclone'] },
  { key: 'QUEUE_DRIVER', local: 'workerpool', production: 'redis', options: ['null', 'sync', 'workerpool', 'redis', 'nats', 'sqs', 'rabbitmq', 'sqlite', 'postgres', 'mysql'] },
  { key: 'EVENTS_DRIVER', local: 'inproc', production: 'nats', options: ['inproc', 'null', 'redis', 'nats', 'natsjetstream', 'kafka', 'gcppubsub', 'sns'] },
  { key: 'FEATURE_DRIVER', local: 'memory', production: 'file', options: ['memory', 'file'] },
  { key: 'SEARCH_DRIVER', local: 'bleve', production: 'meilisearch', options: ['bleve', 'meilisearch'] },
  { key: 'MAIL_DRIVER', local: 'log', production: 'smtp', options: ['log', 'smtp', 'resend', 'postmark', 'mailgun', 'sendgrid', 'ses'] },
  { key: 'NOTIFICATION_DRIVER', local: 'log', production: 'webhook', options: ['log', 'webhook'], providers: '/notification#drivers' }
]

// GA4 helper: silent unless gtag is loaded (production only).
function track(eventName, params) {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return
  window.gtag('event', eventName, params)
}

function setSwapMode(mode) {
  if (swapMode.value !== mode) track('swap_toggle', { mode })
  swapMode.value = mode
}

const SWAP_TABS = [
  { id: 'http', icon: 'globe', label: 'HTTP', href: '/applications/controllers', guide: 'Write a controller' },
  { id: 'database', icon: 'database', label: 'Database', file: 'internal/photos/service.go', env: 'DB_DRIVER', href: '/data/repositories', guide: 'Use a repository' },
  { id: 'cache', icon: 'zap', label: 'Cache', file: 'internal/photos/feed.go', env: 'CACHE_DRIVER', href: '/data/cache-patterns', guide: 'Cache a result' },
  { id: 'storage', icon: 'hard-drive', label: 'Storage', file: 'internal/photos/service.go', env: 'STORAGE_PHOTOS_DRIVER', href: '/data/storage-patterns', guide: 'Store a file' },
  { id: 'queue', icon: 'rows-3', label: 'Jobs', file: 'internal/photos/thumbnail_job.go', env: 'QUEUE_DRIVER', href: '/async/jobs', guide: 'Write a queue job' },
  { id: 'events', icon: 'radio', label: 'Events', env: 'EVENTS_DRIVER', href: '/async/events', guide: 'Handle an event' },
  { id: 'schedule', icon: 'clock', label: 'Schedules', file: 'internal/photos/cleanup_schedule.go', href: '/async/scheduler', guide: 'Schedule recurring work' },
  { id: 'command', icon: 'terminal', label: 'Commands', file: 'internal/photos/show_cmd.go', href: '/applications/commands', guide: 'Write an app command' },
  { id: 'feature', icon: 'flag', label: 'Feature Flags', file: 'internal/photos/gallery.go', env: 'FEATURE_DRIVER', href: '/applications/feature-flags', guide: 'Roll out a feature' },
  { id: 'search', icon: 'search', label: 'Search', file: 'internal/photos/catalog.go', env: 'SEARCH_DRIVER', href: '/applications/search', guide: 'Set up a search index' },
  { id: 'mail', icon: 'mail', label: 'Mail', file: 'internal/photos/welcome.go', env: 'MAIL_DRIVER', href: '/applications/mail', guide: 'Send a message' },
  { id: 'notification', icon: 'bell', label: 'Notifications', file: 'internal/photos/ready_alert.go', env: 'NOTIFICATION_DRIVER', href: '/applications/notifications', guide: 'Send a notification' }
]

const EXAMPLE_FILES = {
  http: [
    { id: 'controller', name: 'controller.go' },
    { id: 'test', name: 'controller_test.go', details: 'testing' }
  ],
  events: [
    { id: 'event', name: 'uploaded_event.go' },
    { id: 'subscriber', name: 'uploaded_subscriber.go' }
  ]
}

const EXAMPLE_DETAILS = {
  http: {
    lead: 'Serve photos through a small controller and your Go service.',
    points: ['Routes and handlers in one controller', 'Constructor injection for your business logic'],
    label: 'Create the controller',
    commands: ['forj make:controller photos'],
    note: 'Inject the photo service and register Show on GET /photos/:id in the controller.'
  },
  database: {
    lead: 'Look up a photo by ID with the repository GoForj generates from your photos table.',
    points: ['Context-aware queries', 'SQLite, MySQL, or Postgres'],
    label: 'Generate the model and repository',
    commands: ['forj make:model photos --package photos'],
    note: 'The service receives the generated *PhotoRepo.'
  },
  cache: {
    lead: 'Cache typed results and query the database on a miss.',
    points: ['Typed values and explicit expiration', 'Change the driver through configuration'],
    label: 'Configure your cache',
    commands: ['CACHE_DRIVER=memory'],
    note: 'Set in your .env file.'
  },
  queue: {
    lead: 'Move thumbnail processing into the background. Dispatch and handle a typed payload in the same job.',
    points: ['Queue and handler registered by make:job', 'Run workers together with HTTP or separately'],
    label: 'Create the job',
    commands: ['forj make:job photos:thumbnail --queue media'],
    note: 'Add Path to the generated payload and configure a worker for the media queue.'
  },
  events: {
    lead: 'Connect photo uploads to thumbnail processing with typed events.',
    points: ['Typed events with stable topics', 'Subscriber registration handled by make:subscriber'],
    label: 'Create the event and subscriber',
    commands: ['forj make:event photos:uploaded', 'forj make:subscriber photos:uploaded']
  },
  schedule: {
    lead: 'Run photo cleanup every day through your Go service.',
    points: ['A named schedule with an explicit interval', 'Registered with the scheduler by make:schedule'],
    label: 'Create the schedule',
    commands: ['forj make:schedule photos:cleanup --every 24h']
  },
  command: {
    lead: 'Bring your app to the command line. Parse arguments and call the same service used by your HTTP controller.',
    points: ['Arguments, flags, and help with Kong', 'Dependencies supplied through your constructor'],
    label: 'Create it, then run your implementation',
    commands: ['forj make:command photos:show', 'forj photos:show 42']
  },
  testing: {
    lead: 'Test the behavior that matters. Call your controller directly with your photo service and test data.',
    points: ['No HTTP listener required', 'Standard Go tests with webtest request helpers'],
    label: 'Run the photo package tests',
    commands: ['go test ./internal/photos'],
    href: '/testing/http-tests',
    guide: 'Test a controller'
  },
  storage: {
    lead: 'Store photos through a named disk with a configurable driver.',
    points: ['A storage dependency you can see', 'Local files today, object storage when you need it'],
    label: 'Declare the photos disk in .env',
    commands: ['STORAGE_PHOTOS_DRIVER=local'],
    note: 'Run forj build to generate the Photos disk accessor.'
  },
  mail: {
    lead: 'Compose welcome mail in Go and deliver it through your configured driver.',
    points: ['Fluent message composition', 'Log mail locally, configure delivery for production'],
    label: 'Configure local mail',
    commands: ['MAIL_DRIVER=log'],
    note: 'Set in your .env file.'
  },
  feature: {
    lead: 'Switch the photo gallery to a grid layout with a flag loaded from a JSON file.',
    label: 'Select a flag source in .env',
    commands: ['FEATURE_DRIVER=file', 'FEATURE_PATH=storage/flags/photos.json'],
    note: 'Define the photo-grid flag in that JSON file.'
  },
  search: {
    lead: 'Find photos by title in a named search index and decode the results into Go structs.',
    label: 'Select the local search driver in .env',
    commands: ['SEARCH_DRIVER=bleve', 'SEARCH_PHOTOS_PATH=storage/search/photos'],
    note: 'Define the photos index in app/search.go and provision it before searching.'
  },
  notification: {
    lead: 'Send a photo-ready alert through local log capture, a webhook, or a native Notification library sender such as Discord or Twilio.',
    label: 'Capture notifications locally in .env',
    commands: ['NOTIFICATION_DRIVER=log']
  }
}
const selectedFiles = ref({ http: 'controller', events: 'event' })
const copiedMakeCommand = ref('')

// copyMakeCommand confirms only successful clipboard writes.
async function copyMakeCommand(command) {
  try {
    await navigator.clipboard.writeText(command)
    copiedMakeCommand.value = command
  } catch {
    copiedMakeCommand.value = ''
  }
}

const swapTab = ref('http')
const activeSwapTab = computed(() => SWAP_TABS.find((tab) => tab.id === swapTab.value))
const exampleFiles = computed(() => EXAMPLE_FILES[swapTab.value])
const activeFileId = computed(() => selectedFiles.value[swapTab.value])
const detailId = computed(() => exampleFiles.value?.find((file) => file.id === activeFileId.value)?.details ?? swapTab.value)
const activeSwapDetails = computed(() => EXAMPLE_DETAILS[detailId.value])
const compactSwapExample = computed(() => !['queue', 'command', 'testing'].includes(detailId.value))
const activeSwapDriver = computed(() => SWAP_DRIVERS.find((driver) => driver.key === activeSwapTab.value.env))

// setSwapTab keeps example selection and its analytics event together.
function setSwapTab(id) {
  if (swapTab.value !== id) track('swap_primitive', { primitive: id })
  swapTab.value = id
  resetExamplePanel()
}

function setExampleFile(file) {
  selectedFiles.value[swapTab.value] = file
  resetExamplePanel()
}

function resetExamplePanel() {
  copiedMakeCommand.value = ''
  nextTick(() => {
    const panels = document.querySelector('.gf-home-swap__panels')
    if (panels) panels.scrollTop = 0
  })
}

// onExampleTabKeydown follows the keyboard convention for a horizontal tab list.
function onExampleTabKeydown(event) {
  const tabs = Array.from(event.currentTarget.querySelectorAll('[role=tab]'))
  const index = tabs.indexOf(event.target.closest('[role=tab]'))
  if (index < 0) return
  const targets = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 }
  if (!Object.hasOwn(targets, event.key)) return
  event.preventDefault()
  const tab = tabs[targets[event.key]]
  tab.focus()
  tab.click()
}

const STARTER_VIEWS = [
  { id: 'signin', name: 'account-login', alt: 'Vue starter kit sign-in page with email and password fields', width: 1148, height: 1492 },
  { id: 'dashboard', name: 'app-dashboard-shell', alt: 'Vue starter kit dashboard with navigation and application components', width: 2992, height: 1876 },
  { id: 'settings', name: 'account-profile-settings', alt: 'Vue starter kit profile settings with name and email fields', width: 1248, height: 1000 }
]

const CAPABILITIES = [
  { title: 'HTTP services', icon: 'globe', copy: 'Controllers, middleware, health checks, and OpenAPI', href: '/operations/runtime-processes#http' },
  { title: 'Commands', icon: 'terminal', copy: 'CLI commands with injected app services', href: '/applications/commands' },
  { title: 'Queues and jobs', icon: 'rows-3', copy: 'Typed jobs with durable queues and retries', href: '/async/queues' },
  { title: 'Scheduler', icon: 'clock', copy: 'Recurring tasks with overlap control', href: '/async/scheduler' },
  { title: 'Database', icon: 'database', copy: 'Named connections, migrations, and a database shell', href: '/data/database-strategy' },
  { title: 'Cache', icon: 'database-zap', copy: 'Expiration, counters, locks, and rate limits', href: '/data/cache-patterns' },
  { title: 'Storage', icon: 'hard-drive', copy: 'Named disks for local files and object storage', href: '/data/storage-patterns' },
  { title: 'Search', icon: 'search', copy: 'Typed queries with Bleve or Meilisearch', href: '/applications/search' },
  { title: 'Events', icon: 'radio', copy: 'Typed events with in-process or broker delivery', href: '/async/events' },
  { title: 'Mail', icon: 'mail', copy: 'Email composition and configurable delivery', href: '/applications/mail' },
  { title: 'Notifications', icon: 'bell', copy: 'Webhook delivery and native provider wiring', href: '/applications/notifications#use-a-native-provider' },
  { title: 'Feature flags', icon: 'flag', copy: 'Live rollouts with file-backed flags', href: '/applications/feature-flags' },
  { title: 'HTTP client', icon: 'route', copy: 'Typed outbound requests with retries and diagnostics', href: '/applications/http-clients' },
  { title: 'Auth', icon: 'shield-check', copy: 'Server-side sessions and account recovery', href: '/security/auth' },
  { title: 'Metrics and inspects', icon: 'activity', copy: 'Prometheus metrics and execution records', href: '/operations/metrics' },
  { title: 'Lighthouse', icon: 'radar', copy: 'Inspect requests, jobs, logs, and connected resources', href: '/operations/lighthouse' }
]

function iconBody(name) {
  return lucideIconBodies[name] || ''
}

function motionAllowed() {
  if (typeof window === 'undefined') return false
  const override = document.documentElement.dataset.gfMotion
  if (override === 'on') return true
  if (override === 'reduced') return false
  return !(typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
}

const observers = []

onMounted(() => {
  const root = document.querySelector('.gf-home')
  if (!root || typeof IntersectionObserver === 'undefined') return

  // Analytics: one section_view per section per pageload, fired once a
  // section is meaningfully on screen (35% of it, or 60% of the viewport
  // for sections taller than the screen). Runs regardless of motion mode.
  const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return
      const deepEnough = entry.intersectionRatio >= 0.35
        || entry.intersectionRect.height >= window.innerHeight * 0.6
      if (!deepEnough) return
      const cls = [...entry.target.classList].find((c) => c.startsWith('gf-home-') && c !== 'gf-home-section')
      track('section_view', { section_id: cls ? cls.replace('gf-home-', '') : 'unknown' })
      sectionObserver.unobserve(entry.target)
    })
  }, { threshold: [0.15, 0.25, 0.35, 0.5] })
  root.querySelectorAll('.gf-home-section').forEach((el) => sectionObserver.observe(el))
  observers.push(sectionObserver)

  if (!motionAllowed()) return

  root.classList.add('gf-reveal-ready')

  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return
      entry.target.classList.add('is-inview')
      revealObserver.unobserve(entry.target)
    })
  }, { rootMargin: '0px 0px 0px 0px', threshold: 0.05 })
  root.querySelectorAll('[data-reveal]').forEach((el) => revealObserver.observe(el))
  observers.push(revealObserver)

  root.querySelectorAll('[data-count]').forEach((el) => {
    const target = Number(el.dataset.count)
    if (!Number.isFinite(target) || target <= 0) return
    const suffix = el.dataset.suffix || ''
    const countObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        countObserver.disconnect()
        const start = performance.now()
        const duration = 1400
        const step = (now) => {
          const progress = Math.min(1, (now - start) / duration)
          const eased = 1 - Math.pow(1 - progress, 3)
          el.textContent = Math.round(target * eased).toLocaleString('en-US') + suffix
          if (progress < 1) requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
      })
    }, { threshold: 0.5 })
    countObserver.observe(el)
    observers.push(countObserver)
  })
})

onBeforeUnmount(() => {
  observers.forEach((observer) => observer.disconnect())
  observers.length = 0
})
</script>

<section class="gf-home">

<!-- ============ SWAP DRIVERS ============ -->

<section class="gf-home-section gf-home-swap">
<div class="gf-home-section__inner">
<div class="gf-home-swap__grid">
<div class="gf-home-demo__copy" :data-compact="compactSwapExample">
<p class="gf-home-eyebrow">The code</p>
<h2 class="gf-home-h2">Build more.<br><em>Wire less</em></h2>
<p class="gf-home-lead">{{ activeSwapDetails.lead }}</p>
<ul v-if="!compactSwapExample" class="gf-home-points">
<li v-for="point in activeSwapDetails.points" :key="point">{{ point }}</li>
</ul>
<div class="gf-home-make">
<p class="gf-home-make__label">{{ activeSwapDetails.label }}</p>
<div v-for="command in activeSwapDetails.commands" :key="command" class="gf-home-make__row" :data-shell="command.startsWith('forj ') || command.startsWith('go ')">
<code>{{ command }}</code>
<button type="button" @click="copyMakeCommand(command)" :aria-label="`Copy ${command}`">{{ copiedMakeCommand === command ? 'Copied' : 'Copy' }}</button>
</div>
<p v-if="activeSwapDetails.note" class="gf-home-make__note">{{ activeSwapDetails.note }}</p>
<p v-if="activeSwapDriver" class="gf-home-make__drivers">
<strong>.env driver options</strong> {{ activeSwapDriver.options.join(', ') }}
<a v-if="activeSwapDriver.providers" :href="activeSwapDriver.providers">Native providers →</a>
</p>
<span class="gf-home-make__status" role="status">{{ copiedMakeCommand ? 'Command copied to clipboard.' : '' }}</span>
</div>
<a class="gf-home-demo__guide" :href="activeSwapDetails.href ?? activeSwapTab.href">{{ activeSwapDetails.guide ?? activeSwapTab.guide }} <span aria-hidden="true">→</span></a>
</div>
<div class="gf-home-swap__code">
<div class="gf-home-swap__tabs" role="tablist" aria-label="Explore GoForj code examples" @keydown="onExampleTabKeydown">
<button
  v-for="tab in SWAP_TABS"
  :key="tab.id"
  :id="`home-example-tab-${tab.id}`"
  type="button"
  role="tab"
  :aria-controls="`home-example-panel-${tab.id}`"
  :tabindex="swapTab === tab.id ? 0 : -1"
  :aria-selected="swapTab === tab.id"
  :class="{ 'is-active': swapTab === tab.id }"
  @click="setSwapTab(tab.id)"
><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" v-html="iconBody(tab.icon)"></svg><span>{{ tab.label }}</span></button>
</div>
<div class="gf-home-demo__window">
<div v-if="exampleFiles" class="gf-home-code-header gf-home-code-header--files" role="tablist" :aria-label="`${activeSwapTab.label} example files`" @keydown="onExampleTabKeydown">
<button v-for="file in exampleFiles" :key="file.id" :id="`home-${swapTab}-file-${file.id}`" type="button" role="tab" class="gf-home-code-file" :class="{ 'is-active': activeFileId === file.id }" :title="`internal/photos/${file.name}`" :aria-selected="activeFileId === file.id" :aria-controls="`home-${swapTab}-code-${file.id}`" :tabindex="activeFileId === file.id ? 0 : -1" @click="setExampleFile(file.id)">
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg><span class="gf-home-code-file__name">{{ file.name }}</span>
</button>
</div>
<div v-else class="gf-home-code-header"><span class="gf-home-code-file" :title="activeSwapTab.file"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg><span class="gf-home-code-file__name">{{ activeSwapTab.file }}</span></span></div>

<div class="gf-home-swap__panels">

<div id="home-example-panel-http" v-show="swapTab === 'http'" :aria-hidden="swapTab !== 'http'" role="tabpanel" aria-labelledby="home-example-tab-http" tabindex="0">
<HomeExamplePanel :active="selectedFiles.http === 'controller'" id="home-http-code-controller" role="tabpanel" aria-labelledby="home-http-file-controller" tabindex="0">

<!-- go-example: illustrative-fragment -->
```go
// Show delegates lookup to the injected service.
func (c *Controller) Show(ctx web.Context) error {
	photo, err := c.service.Find(ctx.Context(), ctx.Param("id"))
	if err != nil {
		return err
	}
	return ctx.JSON(http.StatusOK, photo)
}
```

</HomeExamplePanel>
<HomeExamplePanel :active="selectedFiles.http === 'test'" id="home-http-code-test" role="tabpanel" aria-labelledby="home-http-file-test" tabindex="0">

<!-- go-example: illustrative-fragment -->
```go
// TestControllerShow checks the status without a running server.
func TestControllerShow(t *testing.T) {
	service := newTestPhotoService(t) // Seeds photo 42 for this test.
	controller := NewController(service)

	req := httptest.NewRequest(http.MethodGet, "/photos/42", nil)
	rec := httptest.NewRecorder()
	params := webtest.PathParams{"id": "42"}
	ctx := webtest.NewContext(req, rec, "/photos/:id", params)

	if err := controller.Show(ctx); err != nil {
		t.Fatal(err)
	}

	if rec.Code != http.StatusOK {
		t.Fatalf("status: got %d, want %d", rec.Code, http.StatusOK)
	}
}
```

</HomeExamplePanel>
</div>


<div id="home-example-panel-storage" v-show="swapTab === 'storage'" :aria-hidden="swapTab !== 'storage'" role="tabpanel" aria-labelledby="home-example-tab-storage" tabindex="0">

<!-- go-example: illustrative-fragment -->
```go
// Store writes photo bytes to an application-owned path.
func (s *Service) Store(ctx context.Context, path string, body []byte) error {
	return s.disk.Put(ctx, path, body)
}
```

</div>

<div id="home-example-panel-database" v-show="swapTab === 'database'" :aria-hidden="swapTab !== 'database'" role="tabpanel" aria-labelledby="home-example-tab-database" tabindex="0">

<!-- go-example: illustrative-fragment -->
```go
// Find looks up the photo requested by the controller or CLI.
func (s *Service) Find(ctx context.Context, id string) (*Photo, error) {
	return s.photos.ByID(ctx, id)
}
```

</div>

<div id="home-example-panel-cache" v-show="swapTab === 'cache'" :aria-hidden="swapTab !== 'cache'" role="tabpanel" aria-labelledby="home-example-tab-cache" tabindex="0">

<!-- go-example: illustrative-fragment -->
```go
// Find caches each photo by ID for five minutes.
func (f *Feed) Find(ctx context.Context, id string) (*Photo, error) {
	return f.cache.Remember(ctx, "photos:"+id, 5*time.Minute, func() (*Photo, error) {
		return f.photos.ByID(ctx, id)
	})
}
```

</div>

<div id="home-example-panel-queue" v-show="swapTab === 'queue'" :aria-hidden="swapTab !== 'queue'" role="tabpanel" aria-labelledby="home-example-tab-queue" tabindex="0">

<!-- go-example: illustrative-fragment -->
```go
// Queue dispatches the payload to the media queue.
func (t *ThumbnailJob) Queue(ctx context.Context, p ThumbnailJobPayload) error {
	_, err := t.queues.Dispatch(ctx,
		queue.NewJob(ThumbnailJobTypeName).Payload(p).OnQueue("media"),
	)
	return err
}

// HandleTask decodes the payload before processing it.
func (t *ThumbnailJob) HandleTask(ctx context.Context, msg queue.Message) error {
	var p ThumbnailJobPayload
	if err := msg.Bind(&p); err != nil {
		return fmt.Errorf("decode thumbnail payload: %w", err)
	}
	return createThumbnail(ctx, p.Path)
}
```

</div>

<div id="home-example-panel-events" v-show="swapTab === 'events'" :aria-hidden="swapTab !== 'events'" role="tabpanel" aria-labelledby="home-example-tab-events" tabindex="0">
<HomeExamplePanel :active="selectedFiles.events === 'event'" id="home-events-code-event" role="tabpanel" aria-labelledby="home-events-file-event" tabindex="0">

<!-- go-example: illustrative-fragment -->
```go
// UploadedEventTopic is the stable routing key for uploads.
const UploadedEventTopic = "photos.uploaded"

// UploadedEvent carries the uploaded photo's path.
type UploadedEvent struct {
	Path string `json:"path"`
}

// Topic routes uploads to their subscribers.
func (UploadedEvent) Topic() string {
	return UploadedEventTopic
}
```

</HomeExamplePanel>
<HomeExamplePanel :active="selectedFiles.events === 'subscriber'" id="home-events-code-subscriber" role="tabpanel" aria-labelledby="home-events-file-subscriber" tabindex="0">

<!-- go-example: illustrative-fragment -->
```go
// Handle queues a thumbnail when a photo is uploaded.
func (s *UploadedSubscriber) Handle(ctx context.Context, event UploadedEvent) error {
	return s.thumbnails.Queue(ctx, ThumbnailJobPayload{Path: event.Path})
}
```

</HomeExamplePanel>
</div>

<div id="home-example-panel-schedule" v-show="swapTab === 'schedule'" :aria-hidden="swapTab !== 'schedule'" role="tabpanel" aria-labelledby="home-example-tab-schedule" tabindex="0">

<!-- go-example: illustrative-fragment -->
```go
// Interval sets the time between runs.
func (s *CleanupSchedule) Interval() (time.Duration, error) {
	return time.ParseDuration("24h")
}

// Handle delegates cleanup to the photo service.
func (s *CleanupSchedule) Handle(ctx context.Context) error {
	return s.service.Cleanup(ctx)
}
```

</div>

<div id="home-example-panel-command" v-show="swapTab === 'command'" :aria-hidden="swapTab !== 'command'" role="tabpanel" aria-labelledby="home-example-tab-command" tabindex="0">

<!-- go-example: illustrative-fragment -->
```go
// ShowCmd handles the photos:show app command.
type ShowCmd struct {
	ID string `arg:"" help:"Photo ID"`
	service *Service
}

// Signature defines the public command and its help text.
func (*ShowCmd) Signature() string {
	return `name:"photos:show" help:"Show a photo"`
}

// Run looks up the photo after Kong parses the arguments.
func (c *ShowCmd) Run(ctx context.Context) error {
	photo, err := c.service.Find(ctx, c.ID)
	if err != nil {
		return err
	}
	fmt.Println(photo.Path)
	// photos/42.jpg
	return nil
}
```

</div>

<div id="home-example-panel-feature" v-show="swapTab === 'feature'" :aria-hidden="swapTab !== 'feature'" role="tabpanel" aria-labelledby="home-example-tab-feature" tabindex="0">

<!-- go-example: illustrative-fragment -->
```go
// Layout selects the gallery layout from the configured evaluator.
func (g *Gallery) Layout(ctx context.Context) string {
	if g.flags.Enabled(ctx, "photo-grid") {
		return "grid"
	}
	return "list"
}
```

</div>

<div id="home-example-panel-search" v-show="swapTab === 'search'" :aria-hidden="swapTab !== 'search'" role="tabpanel" aria-labelledby="home-example-tab-search" tabindex="0">

<!-- go-example: illustrative-fragment -->
```go
// Find searches the photo catalog for matching titles.
func (c *Catalog) Find(ctx context.Context, q string) (search.Page[Photo], error) {
	return search.SearchAs[Photo](ctx, c.index, search.Query{
		Text: q,
	})
}
```

</div>

<div id="home-example-panel-mail" v-show="swapTab === 'mail'" :aria-hidden="swapTab !== 'mail'" role="tabpanel" aria-labelledby="home-example-tab-mail" tabindex="0">

<!-- go-example: illustrative-fragment -->
```go
// Greet sends a welcome message in the caller's context.
func (w *Welcome) Greet(ctx context.Context, user User) error {
	return w.mailer.Message().
		To(user.Email, user.Name).
		Subject("Welcome to photodrop").
		Text("Your photos have a home now.").
		Send(ctx)
}
```

</div>

<div id="home-example-panel-notification" v-show="swapTab === 'notification'" :aria-hidden="swapTab !== 'notification'" role="tabpanel" aria-labelledby="home-example-tab-notification" tabindex="0">

<!-- go-example: illustrative-fragment -->
```go
// Send alerts the configured destination when a photo is ready.
func (a *ReadyAlert) Send(ctx context.Context, id string) error {
	return a.sender.Send(ctx, notification.Message{
		Title: "Photo ready",
		Body:  fmt.Sprintf("Photo %s is ready to view.", id),
	})
}
```

</div>

</div>

</div>
</div>
</div>
<div class="gf-home-swap__env-col" data-reveal>
<div class="gf-home-demo__environment">
<p class="gf-home-eyebrow">Local → production</p>
<h3>Switch drivers in .env</h3>
<p class="gf-home-demo__driver-note">Choose local backends for development, then configure the drivers your deployment needs.</p>
<div class="gf-home-swap__toggle" role="group" aria-label="Choose environment">
<button type="button" :aria-pressed="swapMode === 'local'" :class="{ 'is-active': swapMode === 'local' }" @click="setSwapMode('local')">Local</button>
<button type="button" :aria-pressed="swapMode === 'production'" :class="{ 'is-active': swapMode === 'production' }" @click="setSwapMode('production')">Production</button>
</div>
<p class="gf-home-demo__driver-note">The app selects a compiled-in driver at startup. <a href="/reference/env-vars#driver-options">Driver and connection settings →</a></p>
</div>
<div class="gf-home-env" :data-mode="swapMode">
<div class="gf-home-code-header"><span class="gf-home-code-file"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" v-html="iconBody('file')"></svg>.env</span></div>
<div class="gf-home-env__body">
<div class="gf-home-env__comment"># {{ swapMode === 'production' ? 'Example production drivers and supported values' : 'Example local drivers' }}</div>
<div v-for="driver in SWAP_DRIVERS" :key="driver.key" class="gf-home-env__setting">
<div class="gf-home-env__line" :class="{ 'is-spotlit': driver === activeSwapDriver }">
<span class="gf-home-env__key">{{ driver.key }}</span><span class="gf-home-env__eq">=</span><span class="gf-home-env__value" :key="driver[swapMode]">{{ driver[swapMode] }}</span>
</div>
<div v-if="swapMode === 'production'" class="gf-home-env__options">
<span># {{ driver.options.join(' | ') }}</span>
<a v-if="driver.providers" :href="driver.providers">Native providers →</a>
</div>
</div>
</div>
</div>
</div>
</div>
</section>

<!-- ============ STARTER KITS ============ -->

<section class="gf-home-section gf-home-frontend">
<div class="gf-home-section__inner">
<div class="gf-home-frontend__grid">
<div class="gf-home-frontend__copy" data-reveal>
<p class="gf-home-eyebrow">Starter kits</p>
<h2 class="gf-home-h2">Choose your frontend</h2>
<p class="gf-home-lead">Start with sign-in, account settings, and a dashboard. Each starter kit includes the frontend source in your Go project.</p>
<div class="gf-home-links"><a href="/starter-kits">Explore starter kits →</a></div>
</div>
<div class="gf-home-gallery" data-reveal>
<figure v-for="view in STARTER_VIEWS" :key="view.id" class="gf-home-frontend__preview" :class="`gf-home-gallery__${view.id}`">
<StarterKitImage :name="view.name" :alt="view.alt" loading="lazy" decoding="async" :width="view.width" :height="view.height" />
</figure>
</div>
</div>
<nav class="gf-home-frontend__choices" aria-label="Frontend starter kits">
<a href="/frontend/vue-starter-kit">
<StarterKitLogos class="gf-home-frontend__brand" kit="vue" />
<strong>Vue</strong>
<span class="gf-home-frontend__stack">Vue 3 + shadcn-vue</span>
<span class="gf-home-frontend__arrow" aria-hidden="true">↗</span>
</a>
<a href="/frontend/react-starter-kit">
<StarterKitLogos class="gf-home-frontend__brand" kit="react" />
<strong>React</strong>
<span class="gf-home-frontend__stack">React + shadcn/ui</span>
<span class="gf-home-frontend__arrow" aria-hidden="true">↗</span>
</a>
<a href="/frontend/templ-htmx-starter-kit">
<StarterKitLogos class="gf-home-frontend__brand" kit="templ_htmx" />
<strong>templ + htmx</strong>
<span class="gf-home-frontend__stack">HTML rendered in Go</span>
<span class="gf-home-frontend__arrow" aria-hidden="true">↗</span>
</a>
</nav>
</div>
</section>

<!-- ============ DEVELOP AND OPERATE ============ -->

<section class="gf-home-section gf-home-workflow gf-home-development">
<div class="gf-home-section__inner">
<div class="gf-home-workflow__start">
<div data-reveal>
<p class="gf-home-eyebrow">Your development loop</p>
<h2 class="gf-home-h2">One command.<br><em>Everything running.</em></h2>
<p class="gf-home-lead"><code>forj dev</code> builds your App and starts its runtimes. It rebuilds when your code changes and runs pending migrations when auto-migrate is enabled.</p>
<div class="gf-home-development__steps">
<div><span>01</span><strong>Choose your stack</strong><code>forj new</code></div>
<div><span>02</span><strong>Start building</strong><code>forj dev</code></div>
</div>
<div class="gf-home-links"><a href="/getting-started/quickstart">Get started →</a><a href="/reference/make-commands">Make commands →</a></div>
<a class="gf-home-workflow__atlas" href="/developer-tools/atlas"><strong>Atlas</strong> Project guidance and tools for your coding agent <span aria-hidden="true">→</span></a>
</div>
<div data-reveal><DevTerminalPreview /></div>
</div>
</div>
</section>

<section class="gf-home-section gf-home-workflow gf-home-lighthouse">
<div class="gf-home-section__inner">
<div class="gf-home-workflow__showcase">
<div class="gf-home-workflow__lighthouse-copy" data-reveal>
<p class="gf-home-eyebrow">Lighthouse</p>
<h3>See what your app is doing</h3>
<p>Check live logs, queues, schedules, and connected resources in one dashboard. Trace slow requests down to individual queries and cache calls, retry failed jobs, or trigger a scheduled task.</p>
<div class="gf-home-links"><a href="/operations/lighthouse">Explore Lighthouse →</a><a href="/observability">See Grafana dashboards →</a></div>
</div>
<div class="gf-home-workflow__screen" data-reveal>
<LighthouseImage name="requests" />
</div>
</div>
</div>
</section>

<section id="openapi" class="gf-home-section gf-home-workflow" aria-labelledby="openapi-heading">
<div class="gf-home-section__inner">
<div class="gf-home-workflow__showcase">
<div data-reveal>
<h2 id="openapi-heading" class="gf-home-h2">OpenAPI out of the box</h2>
<p><code>forj build</code> generates an OpenAPI document from your Go routes and handlers and embeds it with the viewer in your binary. Browse the reference offline at <code>/openapi</code>. Run <code>forj openapi:validate</code> to check the document locally or in CI.</p>
<div class="gf-home-links"><a href="/applications/api-index#serve-openapi">Read the OpenAPI guide →</a></div>
</div>
<div class="gf-home-workflow__screen" data-reveal>
<VPImage :image="{ light: openapiLight, dark: openapiDark }" alt="The Get a project endpoint with its required project ID, response codes, and example JSON response" width="1440" height="920" loading="lazy" decoding="async" />
</div>
</div>
</div>
</section>

<section class="gf-home-section gf-home-workflow gf-home-deployment">
<div class="gf-home-section__inner">
<div class="gf-home-workflow__deploy">
<div data-reveal>
<p class="gf-home-eyebrow">Run it your way</p>
<h2 class="gf-home-h2">One CLI.<br><em>Every app</em></h2>
<p class="gf-home-lead">Start together. Scale independently.</p>
<p>Run HTTP, workers, schedules, and your own custom runtimes together, or give each its own process.</p>
<p>Add an app with <code>forj make:app admin</code>. Share your Go code, with separate wiring and a binary for each app.</p>
<div class="gf-home-links"><a href="/operations/runtime-processes">Runtime guide →</a><a href="/apps/">Multi-app Projects →</a></div>
</div>
<div data-reveal><RuntimeTopology /></div>
</div>
<div data-reveal><ProjectAppsDiagram /></div>
</div>
</section>

<!-- ============ CAPABILITIES AND EVIDENCE ============ -->

<section id="capabilities" class="gf-home-section gf-home-stack">
<div class="gf-home-section__inner">
<div class="gf-home-section__header" data-reveal>
<p class="gf-home-eyebrow">The foundation</p>
<h2 class="gf-home-h2">What you can build with GoForj</h2>
<p class="gf-home-lead">Choose the components you need and connect them through configuration and Go constructors.</p>
</div>
<div class="gf-home-grid">
<a v-for="(cap, i) in CAPABILITIES" :key="cap.title" :href="cap.href" class="gf-home-card" data-reveal :style="{ '--reveal-delay': `${(i % 4) * 0.06}s` }">
<span v-if="iconBody(cap.icon)" class="gf-home-card__icon" aria-hidden="true"><svg viewBox="0 0 24 24" v-html="iconBody(cap.icon)"></svg></span>
<h3>{{ cap.title }}</h3><p>{{ cap.copy }}</p>
<span class="gf-home-card__more" aria-hidden="true">→</span>
</a>
</div>
<a class="gf-home-demo__guide" href="/libraries/">Browse the Library Catalog <span aria-hidden="true">→</span></a>
</div>
</section>

<section class="gf-home-section gf-home-proof">
<div class="gf-home-section__inner">
<div class="gf-home-evidence" data-reveal>
<div class="gf-home-evidence__intro"><h3>Tested against real backends</h3><p>First-party libraries are exercised against real services, testcontainers, and emulators.</p></div>
<div class="gf-home-proof__stats">
<div v-for="stat in PROOF" :key="stat.label" class="gf-home-proof__stat"><strong :data-count="stat.count" :data-suffix="stat.suffix">{{ fmt(stat.count) }}{{ stat.suffix }}</strong><span>{{ stat.label }}</span></div>
</div>
<a class="gf-home-text-link" href="/performance">Explore the benchmarks →</a>
<a class="gf-home-text-link" href="https://github.com/goforj/docs/blob/main/bin/collect-proof-stats.mjs" target="_blank" rel="noreferrer noopener">How these numbers are counted →</a>
</div>
</div>
</section>

<!-- ============ START BUILDING ============ -->

<section class="gf-home-section gf-home-close">
<div class="gf-home-section__inner">
<div class="gf-home-close__layout">
<div data-reveal>
<p class="gf-home-eyebrow">Your next application</p>
<h2 class="gf-home-h2">From an idea.<br><em>To your first feature</em></h2>
<p class="gf-home-lead">Start with an HTTP API or <a href="/getting-started/starter-kits">choose a starter kit</a> for a web frontend.</p>
<pre class="gf-home-close__cmd"><code><span class="t-prompt">$</span> go install goforj.dev/forj@latest
<span class="t-prompt">$</span> forj new</code></pre>
<p class="gf-home-close__version"><a href="/versions/#public-beta">Public beta</a><span aria-hidden="true"> · </span><code>@latest</code> installs the latest tagged release.</p>
<p class="gf-home-close__version">Building something with GoForj? <a href="mailto:chris@milestech.co?subject=GoForj%20early%20adopter">Work with the maintainer</a> and help shape the framework before 1.0.</p>
<div class="gf-home-close__actions"><a class="gf-home-btn gf-home-btn--primary" href="/getting-started/quickstart">Create your app →</a><a class="gf-home-close__github" href="https://github.com/goforj" target="_blank" rel="noreferrer noopener">Explore on GitHub ↗</a></div>
</div>
<nav class="gf-home-close__next" aria-label="Start building with GoForj" data-reveal>
<a class="gf-home-close__step" href="/getting-started/quickstart">
<span class="gf-home-close__number" aria-hidden="true">01</span><span><strong>Run an app locally</strong><span>Install GoForj and start the development server.</span></span><span class="gf-home-close__arrow" aria-hidden="true">↗</span>
</a>
<a class="gf-home-close__step" href="/getting-started/first-route">
<span class="gf-home-close__number" aria-hidden="true">02</span><span><strong>Build your first feature</strong><span>Add a controller, service, and test.</span></span><span class="gf-home-close__arrow" aria-hidden="true">↗</span>
</a>
<a class="gf-home-close__step" href="/apps/">
<span class="gf-home-close__number" aria-hidden="true">03</span><span><strong>Understand how it works</strong><span>See how GoForj wires dependencies and starts your app.</span></span><span class="gf-home-close__arrow" aria-hidden="true">↗</span>
</a>
</nav>
</div>
</div>
</section>

</section>
