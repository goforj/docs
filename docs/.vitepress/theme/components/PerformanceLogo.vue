<script setup>
import { computed } from 'vue'
import { simpleIconBodies, lucideIconBodies } from 'virtual:goforj-icons'
import chi from '../../../assets/performance/chi.png'
import echo from '../../../assets/performance/echo.png'
import gorilla from '../../../assets/performance/gorilla.png'
import goravel from '../../../assets/performance/goravel.png'
import memcachedBanner from '../../../assets/performance/memcached-banner.jpg'
import cache from '../../../assets/performance/cache-logo.webp'
import events from '../../../assets/performance/events-logo.webp'
import mail from '../../../assets/performance/mail-logo.webp'
import orm from '../../../assets/performance/orm-logo.webp'
import queue from '../../../assets/performance/queue-logo.webp'
import scheduler from '../../../assets/performance/scheduler-logo.webp'
import storage from '../../../assets/performance/storage-logo.webp'
import web from '../../../assets/performance/web-logo.webp'
const props = defineProps({ id: { type: String, required: true } })
const images = {
  orm,
  chi, echo, gorilla_mux: gorilla, goravel, goforj: '/favicon.svg',
  goforj_cache: cache, goforj_events: events, goforj_mail: mail,
  goforj_queue: queue, goforj_scheduler: scheduler, goforj_storage: storage, goforj_web: web,
  goforj_feature: '/assets/library-marks/feature.webp',
}
const brands = {
  raw: 'go',
  gorm: 'go',
  bun: 'go',
  ent: 'go',
  laravel: 'laravel',
  redis: 'redis',
  nats: 'natsdotio',
  jetstream: 'natsdotio',
  natsjetstream: 'natsdotio',
  postgres: 'postgresql',
  mysql: 'mysql',
  sqlite: 'sqlite',
  meilisearch: 'meilisearch',
  opensearch: 'opensearch',
  elasticsearch: 'elasticsearch',
  kafka: 'apachekafka',
  rabbitmq: 'rabbitmq',
  sqs: 'amazonsqs',
  sns: 'amazonwebservices',
  s3: 'amazons3',
  gcs: 'googlecloudstorage',
  gcppubsub: 'googlepubsub',
  dynamodb: 'amazondynamodb',
  dropbox: 'dropbox',
  rclone: 'rclone',
  resend: 'resend',
  mailgun: 'mailgun',
  sendgrid: 'sendgrid',
  ses: 'amazonsimpleemailservice',
  net_http: 'go',
  gin: 'gin',
  laravel_go: 'laravel',
}
const generic = {
  auth: 'key-round',
  memory: 'cpu',
  file: 'file',
  local: 'hard-drive',
  workerpool: 'rows-3',
  sync: 'zap',
  null: 'circle-off',
  ftp: 'hard-drive',
  sftp: 'hard-drive',
  smtp: 'mail',
  log: 'terminal',
  fake: 'mail',
  postmark: 'mail',
  httprouter: 'route',
  bleve: 'search',
  typesense: 'search',
}
const brand = computed(() => simpleIconBodies[brands[props.id]])
const body = computed(() => brand.value || lucideIconBodies[generic[props.id] || 'database'])
</script>
<template>
  <span class="bench-logo" aria-hidden="true"
    ><svg v-if="id === 'memcached'" viewBox="30 22 62 58">
      <image :href="memcachedBanner" width="785" height="145" /></svg
    ><img v-else-if="images[id]" :src="images[id]" alt="" width="24" height="24" /><svg
      v-else
      viewBox="0 0 24 24"
      :class="{ 'bench-logo-line': !brand }"
      v-html="body"
    ></svg
  ></span>
</template>
<style scoped>
.bench-logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  color: var(--driver-color, var(--gf-accent-hi));
}
.bench-logo > img {
  display: block;
  object-fit: contain;
  width: 24px;
  height: 24px;
}
.bench-logo > svg {
  width: 21px;
  height: 21px;
  fill: currentColor;
}
.bench-logo > svg.bench-logo-line {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
