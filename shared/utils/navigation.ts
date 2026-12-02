/**
 * The site's main navigation, in one place: the desktop menu (st8/St8NavMenu via layout/PageHeader), the phone menu
 * (layout/MobileNav) and the home hero's Active / Regional / Now panels all read from here. The descriptions are the
 * one-line "what is there" under each link in the desktop panels; they are short fixed copy, not CMS.
 */
export interface NavLink {
  to: string
  label: string
  description: string
  /** Shown only when the organization has a podcast (useHasPodcast). */
  podcast?: boolean
}

export interface NavGroup {
  key: 'active' | 'regional' | 'now' | 'organization'
  label: string
  links: NavLink[]
}

export const NAV_GROUPS: NavGroup[] = [
  {
    key: 'active',
    label: 'Active',
    links: [
      { to: '/economic-development-initiatives', label: 'Initiatives', description: 'Long-term priorities we lead with partners across the region' },
      { to: '/economic-development-programs', label: 'Programs', description: 'Funded work under way in the eight counties' },
      { to: '/economic-development-services', label: 'Services', description: 'Planning, funding and project help, and how to start' },
    ],
  },
  {
    key: 'regional',
    label: 'Regional',
    links: [
      { to: '/regional-partnerships', label: 'Partnerships', description: 'The agencies and organizations we work with' },
      { to: '/regional-profile', label: 'Profile', description: 'The region’s people, industries and economy in numbers' },
      { to: '/economic-development-programs/housing', label: 'Housing', description: 'Housing needs, the forecast and county programs' },
    ],
  },
  {
    key: 'now',
    label: 'Now',
    links: [
      { to: '/regional-news', label: 'News', description: 'Announcements and stories from the Southern Tier' },
      { to: '/regional-news/resources', label: 'Resources', description: 'Reports, plans and guides to read or download' },
      { to: '/regional-events', label: 'Events', description: 'Meetings, workshops and deadlines coming up' },
    ],
  },
  {
    key: 'organization',
    label: 'Organization',
    links: [
      { to: '/regional-organization', label: 'About the organization', description: 'Our mission, history and the counties we serve' },
      { to: '/regional-organization/#podcast', label: 'Podcast', description: 'Conversations about the region’s economy', podcast: true },
      { to: '/regional-organization/#staff-section', label: 'Team', description: 'Our staff and how to reach them' },
      { to: '/regional-organization/#board-section', label: 'Board', description: 'The regional board’s members' },
      { to: '/regional-organization/#roi-section', label: 'ROI', description: 'What the region gets back from our work' },
    ],
  },
]

/** In the phone menu only, after the groups. */
export const NAV_EXTRA_LINKS: NavLink[] = [
  { to: '/how-to-apply', label: 'ARC Opportunities', description: 'Appalachian Regional Commission funding and how to apply' },
]

const ALL_LINKS = [...NAV_GROUPS.flatMap(g => g.links), ...NAV_EXTRA_LINKS]
const linkFor = (to: string): NavLink => ALL_LINKS.find(l => l.to === to)!

/** The three links under each of the home hero's panels (Regional leads to Organization there, not Housing). */
export const HOME_HERO_LINKS: Record<'active' | 'regional' | 'now', NavLink[]> = {
  active: NAV_GROUPS[0]!.links,
  regional: [linkFor('/regional-partnerships'), linkFor('/regional-profile'), { ...linkFor('/regional-organization'), label: 'Organization' }],
  now: [linkFor('/regional-news'), linkFor('/regional-events'), linkFor('/regional-news/resources')],
}

/** The links a visitor sees, given whether there is a podcast. */
export const visibleLinks = (links: NavLink[], hasPodcast: boolean) => links.filter(l => !l.podcast || hasPodcast)

/**
 * The group the current page belongs to: the one with the longest link path that the route path starts with, so
 * /economic-development-programs/housing is Regional (Housing), not Active (Programs).
 */
export function activeNavGroup(path: string): NavGroup['key'] | null {
  const clean = (p: string) => p.split('#')[0]!.replace(/\/+$/, '') || '/'
  const here = clean(path)
  let best: { key: NavGroup['key'], length: number } | null = null
  for (const group of NAV_GROUPS) {
    for (const link of group.links) {
      const base = clean(link.to)
      if ((here === base || here.startsWith(base + '/')) && base.length > (best?.length ?? 0)) {
        best = { key: group.key, length: base.length }
      }
    }
  }
  return best?.key ?? null
}

/**
 * Where a page sits in the navigation's order: 0 for the home page, then each link in turn (Initiatives, Programs,
 * Services, Partnerships, …, the phone menu's extras last). A page under a link takes its rank, by the longest matching
 * path as in activeNavGroup. Null for a page the navigation does not list (search, the catch-all). Page transitions
 * slide forward to a higher rank and back to a lower one (plugins/page-slide.client.ts); the phone toolbar keeps the
 * same order.
 */
export function navRank(path: string): number | null {
  const clean = (p: string) => p.split('#')[0]!.replace(/\/+$/, '') || '/'
  const here = clean(path)
  if (here === '/') return 0
  let best: { rank: number, length: number } | null = null
  for (const [i, link] of ALL_LINKS.entries()) {
    const base = clean(link.to)
    if ((here === base || here.startsWith(base + '/')) && base.length > (best?.length ?? 0)) {
      best = { rank: i + 1, length: base.length }
    }
  }
  return best?.rank ?? null
}
