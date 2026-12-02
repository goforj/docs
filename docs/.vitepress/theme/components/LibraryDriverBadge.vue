<script setup>
import { computed } from 'vue'
import { lucideIconBodies, simpleIconBodies } from 'virtual:goforj-icons'

const props = defineProps({
  name: { type: String, required: true },
  matched: { type: Boolean, default: false }
})

const brands = {
  redis: ['redis', '#e84e45'],
  redissearch: ['redis', '#e84e45'],
  postgres: ['postgresql', '#669bd4'],
  postgresql: ['postgresql', '#669bd4'],
  postgresqlfts: ['postgresql', '#669bd4'],
  sqlite: ['sqlite', '#55a8dd'],
  sqlitefts5: ['sqlite', '#55a8dd'],
  mysql: ['mysql', '#5a9ecb'],
  dynamodb: ['amazondynamodb', '#ad84de'],
  nats: ['natsdotio', '#48b691'],
  natsjetstream: ['natsdotio', '#48b691'],
  kafka: ['apachekafka', '#a4a5b8'],
  rabbitmq: ['rabbitmq', '#f68c49'],
  sqs: ['amazonsqs', '#df7298'],
  sns: ['amazonwebservices', '#df7298'],
  amazonsns: ['amazonwebservices', '#df7298'],
  awssecretsmanager: ['amazonwebservices', '#f2a74a'],
  s3: ['amazons3', '#74af57'],
  gcs: ['googlecloudstorage', '#629df4'],
  googlepubsub: ['googlepubsub', '#629df4'],
  googlesecretmanager: ['googlecloud', '#629df4'],
  dropbox: ['dropbox', '#5d8dfc'],
  rclone: ['rclone', '#66bcd7'],
  vaultkvv2: ['vault', '#dbad53'],
  temporal: ['temporal', '#9ca2df'],
  meilisearch: ['meilisearch', '#ed76b3'],
  opensearch: ['opensearch', '#68aaf2'],
  elasticsearch: ['elasticsearch', '#56bcb0'],
  resend: ['resend', '#b5afdb'],
  mailgun: ['mailgun', '#e76c70'],
  sendgrid: ['sendgrid', '#64b4e4'],
  amazonses: ['amazonsimpleemailservice', '#ed8d52'],
  appleapns: ['apple', '#a6aebc'],
  discord: ['discord', '#8991f9'],
  slack: ['slack', '#ce83c8'],
  telegram: ['telegram', '#60bbec'],
  twilio: ['twilio', '#ef677b'],
  homeassistant: ['homeassistant', '#62c4e5'],
  pagerduty: ['pagerduty', '#5bc992'],
  firebasecloudmessaging: ['firebase', '#f4aa4e'],
  rocketchat: ['rocketdotchat', '#e77879'],
  signalrelay: ['signal', '#669af9'],
  nextcloudtalk: ['nextcloud', '#63b6ed'],
  jiraservicemanagement: ['jira', '#619aff'],
  wecom: ['wechat', '#67c38e'],
  waha: ['whatsapp', '#67c38e'],
  whatsappcloud: ['whatsapp', '#67c38e']
}

const icons = {
  null: 'circle-off',
  sync: 'zap',
  workerpool: 'rows-3',
  memory: 'cpu',
  memcached: 'cpu',
  file: 'file',
  local: 'hard-drive',
  localfiles: 'hard-drive',
  ftp: 'hard-drive',
  sftp: 'hard-drive',
  echo: 'route',
  smtp: 'mail',
  postmark: 'mail',
  mail: 'mail',
  fake: 'mail',
  log: 'terminal',
  webhook: 'git-branch',
  webpush: 'radio',
  azurekeyvault: 'key-round',
  bleve: 'database',
  typesense: 'database'
}

const key = computed(() => props.name.toLowerCase().replace(/[^a-z0-9]/g, ''))
const appearance = computed(() => {
  const [brand, tint = '#8e9bc9'] = brands[key.value] || [key.value]
  if (simpleIconBodies[brand]) return { body: simpleIconBodies[brand], tint, solid: true }
  return { body: lucideIconBodies[icons[key.value] || 'radio'], tint, solid: false }
})
</script>

<template>
  <li class="gf-library-driver-badge" :class="{ 'is-matched': matched }" :style="{ '--driver-tint': appearance.tint }">
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      :fill="appearance.solid ? 'currentColor' : 'none'"
      :stroke="appearance.solid ? 'none' : 'currentColor'"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      v-html="appearance.body"
    />
    <span>{{ name }}</span>
  </li>
</template>
