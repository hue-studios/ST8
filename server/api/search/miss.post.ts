/**
 * POST /api/search/miss { query }
 *
 * Records a search that found nothing in the CMS's search_misses collection (scripts/directus/search-misses-setup.mjs),
 * so staff can add search phrases where visitors' words differ from ST8's. Only the query text is stored, with the
 * date Directus adds; no address or anything else about the visitor.
 *
 * The search panel and /search post here once a no-match result has stood. The query is searched again here and only
 * saved if it really finds nothing. Each query is saved once an hour per server instance, and each visitor address may
 * post a few a minute. The post carries no token: the public role may create rows there and nothing else. A failure is
 * swallowed: logging must never get in the way of searching.
 */
import { SEARCH_MIN_LENGTH } from '#shared/utils/search'

const PER_ADDRESS = { limit: 6, windowMs: 60_000 }
const SAVED_FOR_MS = 60 * 60_000
const recent = new Map<string, number>()

export default defineEventHandler(async (event) => {
  const body = await readBody<{ query?: unknown }>(event).catch(() => null)
  const query = typeof body?.query === 'string' ? body.query.replace(/\s+/g, ' ').trim().slice(0, 200) : ''
  if (query.length < SEARCH_MIN_LENGTH) return { ok: false }

  const address = clientAddress(event)
  if (address && overRateLimit(`search-miss:${address}`, PER_ADDRESS.limit, PER_ADDRESS.windowMs)) return { ok: false }

  const key = query.toLowerCase()
  const now = Date.now()
  if (now - (recent.get(key) ?? 0) < SAVED_FOR_MS) return { ok: true }

  // Only a real miss is saved, so the log cannot be filled with queries that do find something.
  const entries = await getSearchIndex().catch(() => null)
  if (!entries || rank(entries, query, 1).length) return { ok: false }

  if (recent.size > 5000) recent.clear()
  recent.set(key, now)
  const res = await fetchWithTimeout(`${useRuntimeConfig().public.directusUrl}/items/search_misses`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query }),
  }).catch(() => null)
  if (!res?.ok) {
    recent.delete(key)
    return { ok: false }
  }
  return { ok: true }
})
