/**
 * GET /api/search/prompts
 *
 * The example prompts for the empty search panel, in this order: the staff-written ones from search_prompts (kind
 * "saved"), then the five core services' "need" lines (kind "core", with their section link). The panel shows the first
 * six; the no-match tiles use only the core ones. Core lines come from the search index, so they cost no extra CMS
 * request and change when staff edit them in Directus.
 */
import type { SearchPrompt } from '#shared/utils/search'

export default defineEventHandler(async (): Promise<SearchPrompt[]> => {
  const [saved, entries] = await Promise.all([getSavedPrompts(), getSearchIndex()])
  const core: SearchPrompt[] = entries
    .filter(e => e.kind === 'core_service' && e.need)
    .map(e => ({ title: e.title, need: e.need!, url: e.url, kind: 'core' as const }))
  return [...saved, ...core]
})
