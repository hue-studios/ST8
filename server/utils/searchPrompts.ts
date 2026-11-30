/**
 * The staff-written example prompts for the search panel, from the search_prompts collection (scripts/directus/
 * search-prompts-setup.mjs). Read as the public role, which sees published rows only.
 *
 * Cached for INDEX_TTL like the search index. A failed read (the collection missing on an older CMS, or Directus
 * down) returns no prompts, so the panel falls back to the core-service lines rather than failing.
 */
import { readItems } from '@directus/sdk'
import type { SearchPrompt } from '#shared/utils/search'

const INDEX_TTL = 5 * 60 * 1000

let cache: { at: number, prompts: SearchPrompt[] } | null = null

export async function getSavedPrompts(): Promise<SearchPrompt[]> {
  if (cache && Date.now() - cache.at < INDEX_TTL) return cache.prompts
  try {
    const rows = await getDirectus().request(readItems('search_prompts' as never, {
      fields: ['question', 'link', 'sort'] as never,
      filter: { status: { _eq: 'published' } } as never,
      sort: ['sort', 'id'] as never,
      limit: -1,
    })) as { question?: string | null, link?: string | null }[]
    const prompts = rows
      .filter(r => r.question?.trim())
      .map(r => ({ title: 'Suggested', need: r.question!.trim(), url: r.link?.trim() || undefined, kind: 'saved' as const }))
    cache = { at: Date.now(), prompts }
    return prompts
  }
  catch {
    return []
  }
}
