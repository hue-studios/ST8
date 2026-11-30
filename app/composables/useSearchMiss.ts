/**
 * Reports a search that found nothing to /api/search/miss, for the miss log staff read in Directus. The panel and the
 * home field call it once a no-match result has stood for a moment, so a query still being typed is not sent; /search
 * calls it for its query. Each query is reported once per page load, and a failure is ignored.
 */
const reported = new Set<string>()

export function reportSearchMiss(query: string) {
  if (!import.meta.client) return
  const q = query.replace(/\s+/g, ' ').trim()
  const key = q.toLowerCase()
  if (q.length < 2 || reported.has(key)) return
  reported.add(key)
  $fetch('/api/search/miss', { method: 'POST', body: { query: q } }).catch(() => {})
}
