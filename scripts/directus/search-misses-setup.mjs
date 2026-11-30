#!/usr/bin/env node
// Directus collection for the search miss log: search_misses.
// See docs/plans/interaction-nav-css-modernization.md, Part 4, item 6.
//
//   node --env-file=.env scripts/directus/search-misses-setup.mjs                    # dry run
//   node --env-file=.env scripts/directus/search-misses-setup.mjs --apply            # make the change
//   node --env-file=.env scripts/directus/search-misses-setup.mjs --remove           # dry run of the undo
//   node --env-file=.env scripts/directus/search-misses-setup.mjs --remove --apply   # undo
//
// Every mode is a dry run until --apply is given. A dry run only reads from Directus.
//
// Adds one collection, search_misses (query, date_created), written by server/api/search/miss.post.ts when a search
// finds nothing. It holds the query text and the date only: no address, no user. The public role may create rows
// (the query field only) and may not read them; staff may read and delete. Safe to re-run. --apply first saves a
// schema snapshot to scripts/directus/backups/ (gitignored). --remove deletes the collection and every logged query.
//
// Needs DIRECTUS_URL, DIRECTUS_TOKEN (admin static token) and DIRECTUS_STAFF_ROLE. Plain fetch.

import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const argv = process.argv.slice(2)
const APPLY = argv.includes('--apply')
const REMOVE = argv.includes('--remove')
const unknown = argv.filter((a) => !['--apply', '--remove'].includes(a))
if (unknown.length) fail('Unknown argument: ' + unknown.join(' '))

const BASE = (process.env.DIRECTUS_URL || '').replace(/\/$/, '')
const TOKEN = process.env.DIRECTUS_TOKEN
const STAFF_ROLE = process.env.DIRECTUS_STAFF_ROLE
if (!BASE || !TOKEN || !STAFF_ROLE) {
  fail('Set DIRECTUS_URL, DIRECTUS_TOKEN and DIRECTUS_STAFF_ROLE (run with node --env-file=.env).')
}

const HERE = dirname(fileURLToPath(import.meta.url))
const PUBLIC_POLICY = 'abf8a154-5b1c-4a46-ac9c-7300570f4f17'
const GROUP = 'website'
const NAME = 'search_misses'

// --- Directus API -------------------------------------------------------------------------------

async function api(method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      Authorization: 'Bearer ' + TOKEN,
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (res.status === 204) return null
  const text = await res.text()
  let json = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {}
  if (!res.ok) {
    const err = new Error(
      `${method} ${path} → ${res.status}: ` +
        (json?.errors?.map((e) => e.message).join('; ') || text.slice(0, 200))
    )
    err.status = res.status
    throw err
  }
  return json?.data ?? null
}

// Directus answers 403 rather than 404 for a collection that does not exist, so both mean "absent".
async function find(path) {
  try {
    return await api('GET', path)
  } catch (e) {
    if (e.status === 403 || e.status === 404) return null
    throw e
  }
}

function fail(message) {
  console.error('Error: ' + message)
  process.exit(1)
}

// --- Definition ---------------------------------------------------------------------------------

const label = (t) => [{ language: 'en-US', translation: t }]

function f(name, type, meta = {}, schema = {}) {
  return {
    field: name,
    type,
    meta: { hidden: false, required: false, readonly: false, width: 'full', ...meta },
    schema,
  }
}

const COLLECTION = {
  name: NAME,
  meta: {
    icon: 'search_off',
    note: 'Searches that found nothing, logged by the site (query and date only). Add search phrases where visitors\' words differ from ours, then delete the rows you have dealt with.',
    display_template: '{{query}}',
    sort_field: null,
    group: GROUP,
  },
  fields: [
    f('query', 'string', {
      interface: 'input',
      readonly: true,
      note: 'What the visitor typed.',
    }, { max_length: 255 }),
    f('date_created', 'timestamp', {
      interface: 'datetime',
      special: ['date-created'],
      readonly: true,
      width: 'half',
      display: 'datetime',
      display_options: { relative: true },
    }),
  ],
}

// --- Plan ---------------------------------------------------------------------------------------

const changes = []
const notes = []
const change = (symbol, text, run) => changes.push({ symbol, text, run })

async function staffPolicy() {
  const roles = await api(
    'GET',
    '/roles?filter[name][_eq]=' + encodeURIComponent(STAFF_ROLE) + '&fields=id,policies.policy.id,policies.policy.name,policies.policy.admin_access'
  )
  if (!roles?.length) fail(`No role named "${STAFF_ROLE}".`)
  const policies = roles[0].policies.map((p) => p.policy).filter((p) => p && !p.admin_access)
  if (policies.length !== 1) fail(`Expected role "${STAFF_ROLE}" to have one non-admin policy, found ${policies.length}.`)
  return policies[0]
}

async function plan() {
  const exists = await find('/collections/' + NAME)
  if (exists) {
    notes.push(`collection ${NAME} already exists; fields and permissions are checked below`)
  } else {
    change('+', `create collection ${NAME} (${COLLECTION.fields.length + 1} fields: id, ${COLLECTION.fields.map((x) => x.field).join(', ')})`, () =>
      api('POST', '/collections', {
        collection: NAME,
        meta: { ...COLLECTION.meta, sort: 50, collapse: 'open' },
        schema: {},
        fields: [
          { field: 'id', type: 'integer', meta: { hidden: true, interface: 'input', readonly: true }, schema: { is_primary_key: true, has_auto_increment: true } },
          ...COLLECTION.fields,
        ],
      })
    )
  }

  const staff = await staffPolicy()
  console.log(`Staff policy:  ${staff.name} (${staff.id})`)
  console.log(`Public policy: ${PUBLIC_POLICY}`)

  const have = (await api('GET', `/permissions?filter[collection][_eq]=${NAME}&fields=id,policy,action&limit=-1`)) || []
  const want = [
    { collection: NAME, policy: PUBLIC_POLICY, action: 'create', permissions: {}, fields: ['query'], who: 'public (create, query field only; no read)' },
    ...['read', 'delete'].map((action) => ({ collection: NAME, policy: staff.id, action, permissions: {}, fields: ['*'], who: 'staff' })),
  ]
  for (const w of want) {
    if (have.some((h) => h.policy === w.policy && h.action === w.action)) continue
    const { who, ...body } = w
    change('+', `permission: ${who} may ${w.action} ${NAME}`, () => api('POST', '/permissions', { ...body, validation: {} }))
  }
}

async function planRemove() {
  if (await find('/collections/' + NAME)) {
    change('-', `delete collection ${NAME} and all its rows`, () => api('DELETE', '/collections/' + NAME))
  } else {
    notes.push(`collection ${NAME} is not there; nothing to remove`)
  }
}

// --- Run ----------------------------------------------------------------------------------------

async function backup() {
  const dir = join(HERE, 'backups')
  await mkdir(dir, { recursive: true })
  const snap = await api('GET', '/schema/snapshot')
  const file = join(dir, `search-misses-${new Date().toISOString().replace(/[:.]/g, '-')}-schema.json`)
  await writeFile(file, JSON.stringify(snap, null, 2))
  console.log('Saved schema snapshot to ' + file)
}

async function main() {
  console.log(`Search misses schema ${REMOVE ? 'REMOVE' : 'SETUP'} — ${APPLY ? 'APPLYING to' : 'DRY RUN against'} ${BASE}`)
  if (!APPLY) console.log('(read-only; add --apply to make these changes)')
  console.log('')

  if (REMOVE) await planRemove()
  else await plan()

  console.log('')
  console.log(changes.length ? `${changes.length} change(s)${APPLY ? '' : ' to make'}:` : 'No changes: Directus already matches.')
  for (const c of changes) console.log(`  ${c.symbol} ${c.text}`)
  if (notes.length) {
    console.log('')
    console.log('Notes:')
    for (const n of notes) console.log('  · ' + n)
  }
  if (!APPLY || !changes.length) return

  console.log('')
  await backup()
  let done = 0
  try {
    for (const c of changes) {
      await c.run()
      done++
      console.log(`  ✓ ${c.text}`)
    }
  } catch (e) {
    console.error(`\nStopped after ${done} of ${changes.length}: ${e.message}`)
    console.error('Re-run to continue (finished steps are skipped), or run with --remove to undo.')
    process.exit(1)
  }
  console.log(`\nDone: ${done} change(s) made.`)
}

main().catch((e) => fail(e.message))
