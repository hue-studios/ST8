/**
 * GET /api/search/related?url=/economic-development-programs/…
 *
 * "Related" for the foot of a program or initiative page: the three highest-scoring other rows in the search index for
 * that page's own title, need and search phrases (server/utils/searchIndex.ts `related`). Nothing for an address the
 * index does not hold, so the section simply does not show.
 */
import type { SearchResult } from '#shared/utils/search'

export default defineEventHandler(async (event): Promise<SearchResult[]> => {
  const { url } = getQuery(event)
  if (typeof url !== 'string' || !url.startsWith('/') || url.length > 300) return []
  try {
    return related(await getSearchIndex(), url, 3)
  }
  catch {
    return []
  }
})
