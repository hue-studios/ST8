# Modernization: finding things, desktop navigation, buttons, and retiring Sass

Status: sessions 1 to 6 built 2026-11-30 (see Progress at the end); 7 not started. Written 2026-11-30 from Beth's reaction to the home page's
"How We Help" section ("Love this!", "Shouldn't this be on the top?", "Are you working on new
buttons?"), her note that the desktop dropdowns are hard to use, and Peter's question about
leaving SCSS. Follows `search-services-podcast-updates.md`, which built the search this plan
extends.

## Decisions in short

| Question | Recommendation |
|---|---|
| Where does "How We Help" go? | Directly under the home hero, joined to a visible search field. It is the best entry point on the site and it sits fourth today. |
| Can search and suggested searches be easier? | Yes. The engine from Greater Opportunities is already here; what is missing is visibility (no search field on any page, only an icon) and guidance after the first five prompts. |
| Desktop dropdowns | Replace the hover-and-reveal bar with a menu that opens instantly on hover (and on click, tap and keyboard), its panel straight below its heading. Today's version cannot be used by keyboard at all. |
| New buttons | Beth meant the desktop navigation buttons, so Part 2 is the answer. The wider button and link pass (Part 3) is our own cleanup and is optional. |
| Leave SCSS completely? | Yes, in two steps: a mechanical Sass-to-CSS conversion with identical output first, then cascade-layer cleanup page by page. Not a rewrite into Tailwind utilities. |

## What exists today

**Search.** Ported from Greater Opportunities in sessions 10 to 12: a cached in-memory index
(`server/utils/searchIndex.ts`) over ten content types, weighted so `need` and `search_phrases`
beat titles; a panel (`app/components/layout/SearchDialog.vue`) on the header button, Cmd/Ctrl+K
and `/`; the five core services' need lines as example prompts; `/search` as the linkable list;
Ask ST8 (`SearchAnswer.vue`) above the results when the key and switch are on.

What Greater Opportunities has that ST8 does not:

- A search field on the home page itself, under the hero, with the need lines as chips beside
  it. On ST8 search is only an icon (phones) or a small "Search" label (desktop, hidden between
  1200 and 1279px). Nothing invites a first-time visitor to type.
- Results that drop inline under that field while typing.

Gaps in both:

- No arrow-key movement through results or prompts; Tab only.
- Example prompts are fixed at five and disappear once typing starts. A no-match shows one
  generic line.
- `/search` has no filter by type, though every result already carries its `kind`.
- Nobody sees what visitors searched for and did not find.

**Home page order** (`app/pages/index.vue`): hero with the Active / Regional / Now panels,
housing banner, mission statement, then How We Help (`HomeCoreServices`), then featured
resource, news, funding, partners, programs, data.

**Desktop navigation** (`PageHeader.vue`, `_pageNav.scss`): four `<div>`s with `mouseover` /
`mouseleave`. The heading is an `<h3>`, the links sit to the right of it along a drawn line, hidden
with `visibility: hidden` and faded in on a 0.2 to 0.35s stagger. Problems, in order of harm:

1. Keyboard: the headings are not focusable and the links are `visibility: hidden` until hover,
   so Initiatives, Programs, Services, Partnerships, Profile, Housing, News, Resources and Events
   cannot be reached from the keyboard on desktop. This is an accessibility failure, not a taste
   question.
2. Touch: a landscape iPad is over 1024px and gets this bar. It opens only through the browser's
   emulated hover on tap, and there is no way to close it.
3. Pointer: the links appear beside the heading, not under it, and after a delay. Moving from the
   heading toward them leaves the container and closes the menu. This is what Beth is describing.
4. Three headings (Active, Regional, Now) are not links; Organization is. Same look, different
   behaviour.
5. The phone menu (`MobileNav.vue`) is a flat list of ten with no grouping, no Housing and no
   Search, so the two navigations disagree.

**Buttons.** Three idioms: `UniversalPulseIcon` (8 files), the green circle arrow
`UniversalLinkIcon` after uppercase text (17 files, including "View All Services" in the
screenshot), and `St8Button` (4 files). The first two are links with small hit areas and no
visible focus style.

**Styles.** 8,370 lines of Sass in 41 partials, used by 39 components, loaded after Tailwind 4.
`main.css` imports Tailwind's utilities unlayered and before the Sass so the Sass wins ties as it
did on the Nuxt 2 site. Brand colours exist twice (`$navy` / `--color-navy`, `$green` /
`--color-brand`). What the Sass uses that plain CSS lacked a few years ago:

| Feature | Count | Plain CSS today |
|---|---|---|
| Nesting | everywhere | Native, and Tailwind 4's build already flattens it for older browsers |
| `$breakpoint-*` in media queries | about 640 | `@media (width >= theme(--breakpoint-lg))` in any stylesheet Tailwind processes |
| `rgba($navy, 0.5)` | 160 | `rgb(from var(--color-navy) r g b / 0.5)` or `color-mix()` |
| Colour, font and easing variables | about 600 | Custom properties, most already in `@theme` |
| `$breakpoint - 1px` | 5 | `width < theme(--breakpoint-lg)` |
| `#{}` interpolation, `@for`, `&-suffix` | 7 in total | Written out by hand |
| Mixins, functions, `@extend` | 0 real uses | n/a |

So the site uses Sass as variables plus nesting. Nothing holds it there.

## Part 1: Home page, "How We Help" at the top with search

Confirmed 2026-11-30: "on the top" means the top of the home page.

1. Move `<HomeCoreServices>` to directly after the hero, above the housing banner and mission.
   Point the hero's scroll arrow at it instead of `#home__mission`.
2. Put a search field at the head of the section, under the "How We Help" title: the same input
   and placeholder as the panel ("Tell us what you need…"). Extract the field, debounce and
   results from `SearchDialog.vue` into one `SearchBar` component with an `inline` prop, as
   Greater Opportunities has, and use it in the dialog, on `/search` and here. One behaviour,
   three places. Do not autofocus it on the home page (it would scroll the hero away).
3. Keep the five tiles as they are, under the field. They already read as "start with the one
   that sounds like you"; with the field above them the section becomes "type it, or pick one".
4. On phones the tiles stack to five rows, which pushes everything else down. Make them a
   two-column grid of title-only chips under 640px, with the need line shown from 640px up.

Done when: the section is the first thing after the hero at 375, 768, 1024 and 1440px; typing in
the home field shows the same results as the panel; Enter goes to `/search?q=`.

## Part 2: Desktop navigation

Replace the hover bar with shadcn-vue's Navigation Menu (Reka UI, already a dependency), wrapped
as `St8NavMenu` per the house rule that pages never import `ui/` directly.

- Decided 2026-11-30: try instant hover first. Hovering a heading opens its panel at once (open
  delay 0, no stagger), and the panel touches the heading so there is no gap to cross. Moving
  between headings swaps panels without a close in between. A short close delay (about 150ms)
  forgives a pointer that slips off the edge.
- Each heading is still a real `<button>`, because hover alone leaves keyboard and touch out:
  click, tap, Enter or Space opens it; Esc and click-outside close it; arrow keys move between
  headings and into the panel. If instant hover feels jumpy on the preview, the fallback is
  click-only, which is one prop on the same component.
- These headings are the "new buttons" Beth asked about. Give them a visible button shape on
  hover, focus and open (a soft pill behind the label and a small chevron that turns), so they
  read as things to press and not as plain text.
- The panel drops directly under its heading, left-aligned to it, as a small white card. Each
  link is a row with the page name and one line saying what is there ("Programs: funded work
  under way in the eight counties"). The lines are short fixed copy in the component, not CMS.
- Organization becomes the same as the others: a button, with "About the organization" as the
  first row in its panel. Podcast stays conditional on `useHasPodcast()`.
- The current page's group shows as active (green heading), which the bar cannot do today for
  Active, Regional and Now.
- Keep the look: 12px uppercase, 0.3em tracking, navy on the frosted bar, green on active. The
  drawn green line can stay as a short underline on the open heading. The compact (scrolled)
  bar uses the same component.
- Move the link list into one shared constant (`shared/utils/navigation.ts`) used by the
  desktop menu, the phone menu and the home hero's panels, which each hard-code their own today.
- Phone menu: group the same links under Active, Regional, Now and Organization, add Housing,
  and put a Search row at the top.

Delete `_pageNav.scss` and the dropdown stagger rules in `_pageHeader.scss` once the new menu is
in. That is about 250 lines of Sass gone before Part 5 starts.

Done when: every page is reachable from the desktop bar by keyboard alone; a tap opens and a
second tap closes a menu on a landscape iPad; moving the pointer from heading to any link never
closes the panel; a screen reader announces each heading as a button with expanded state.

## Part 3: Buttons and links

Beth's "new buttons" question was about the desktop navigation (Part 2), not these. This part
is our own cleanup: optional, and after the menu.

- `St8Button` stays the one button. Add two variants: `outline` in navy for secondary actions and
  a `cta` size for section-ending actions (44px tall, the touch minimum).
- Add `St8LinkArrow`: the text and the green circle arrow as one link, with the whole thing as
  the hit area, a visible focus ring, and the arrow nudging right on hover. Replace the 17
  `UniversalLinkIcon` and 8 `UniversalPulseIcon` call sites with it. The pulse animation goes;
  it signals "live" on a site where nothing is.
- The five tiles get the same treatment as cards: a small arrow at the bottom right and the
  same focus ring, so they read as clickable (today only the lift on hover says so).

Done when: no template uses `UniversalPulseIcon` or `UniversalLinkIcon`, and every link and
button shows a focus ring when tabbed to.

## Part 4: Search and suggestions

In order of value for effort:

1. **Arrow keys in the panel.** Up and Down move through prompts or results, Enter opens the
   highlighted one, Enter with nothing highlighted goes to `/search`. Standard combobox roles
   (`aria-activedescendant`), so screen readers announce the count and the current row.
2. **More and better prompts.** A `search_prompts` list in Directus (question, optional link)
   beside the five need lines, so staff can add seasonal ones ("When is the next ARC deadline?").
   Show six at a time. Keep the need lines as the default when the list is empty.
3. **Useful no-match.** When nothing matches, show the five core services as tiles and the
   nearest prompts instead of one line of text.
4. **Type filters on `/search`.** Chips above the results (All, Services, Programs, News, Events,
   People, Resources) with counts, filtered in the browser from the results already returned.
5. **Suggestions while typing.** Under two characters of a word, match the query against titles
   and `search_phrases` in the index and offer up to three completions above the results. No new
   service; it is a prefix match over the index already in memory.
6. **A log of misses.** Record queries that returned nothing (query text and date only, no IP)
   to a Directus collection, so staff can add `search_phrases` where visitors' words differ from
   ST8's. This is what keeps the search improving after launch. Mention it in the editing guide.
7. **Related links on content pages.** At the foot of a program, service or initiative page,
   "Related" from the index: the three highest-scoring other rows for that page's own title and
   phrases. Uses what exists; makes the content connect without staff curating it.

Items 1 to 4 are one session. Items 5 to 7 are a second, and each is optional.

## Part 5: Retiring Sass

Recommendation: yes, move everything to `.css`, and do it as a conversion, not a redesign.
Rewriting 8,000 lines into utilities would be weeks of visual regressions for no visitor benefit.

**Step A, mechanical conversion (one session, verifiable).**

1. Record the baseline: `pnpm build`, keep the emitted CSS.
2. Move the remaining Sass variables into `main.css` (`--color-grey`, `--ease-curve`,
   `--ease-bounce`, `--font-thin`, `--font-bold`, and so on) and delete the duplicates of navy
   and brand.
3. Convert each partial with a script, not by hand: `$var` to `var(--…)`, `rgba($x, a)` to
   `rgb(from var(--x) r g b / a)`, breakpoint media queries to
   `@media (width >= theme(--breakpoint-lg))`, `@use` to `@import`. Fix the dozen leftovers
   (`#{}`, the one `@for`, the one `&-suffix`, the five `- 1px`) by hand.
4. Rename to `.css`, move to `app/assets/css/`, change the 39 `<style lang="scss">` blocks to
   plain `<style>`, drop `sass` from `package.json` and the `preprocessorOptions` from
   `nuxt.config.ts`.
5. Build again and compare the emitted CSS with the baseline after normalising colour syntax.
   Then screenshot each page type at 375 and 1440px against production.

Delete rather than convert: `tailwind.scss` (Tailwind 3 imports, unused), `layout/_layout.scss`
(empty), the `#loading` spinner in `main.scss` if nothing renders it, and `uikit/animation.scss`
down to the five animations the templates use.

**Step B, layering (gradual, as pages are touched).** Put the converted legacy CSS in
`@layer legacy` below utilities and restore the standard `@import 'tailwindcss'`. This is the
real prize: utilities reliably win, the ordering workaround in `main.css` goes away, and a dark
pass becomes possible. It also changes which rule wins wherever a template carries both a
utility and a legacy rule for the same property, so it goes one page file at a time with
screenshots, never all at once.

**Step C, attrition.** New and rebuilt components (Parts 1 to 3) are written in utilities with
the St8 wrappers. Legacy files shrink as their pages are next worked on. No deadline.

Browser floor after Step A: `rgb(from …)` needs Safari 16.4, Chrome 119, Firefox 128. If GA4
shows meaningful traffic below that, use `color-mix(in srgb, var(--x) 50%, transparent)` instead
(Safari 16.2, Chrome 111, Firefox 113). Check before the conversion script is written.

## Order and sessions

| # | Session | Depends on | Size |
|---|---|---|---|
| 1 | Home: How We Help to the top, shared `SearchBar`, home search field | none | small |
| 2 | Desktop menu, shared nav list, grouped phone menu | none | medium |
| 3 | Buttons and link arrows | 1 | small, optional |
| 4 | Search: arrow keys, prompts list, no-match, filters | 1 | medium |
| 5 | Sass to CSS, Step A | 2 and 3 landed, so less to convert | medium |
| 6 | Search: suggestions, miss log, related links | 4 | medium, optional |
| 7 | Layering, Step B | 5 | ongoing |
| 8 | Step B check: hover, focus and in-between widths | 7 | small |

Sessions 1 and 2 answer both things Beth raised and can go to her as one preview.

## Confirmed 2026-11-30

1. "On the top" is the top of the home page.
2. "New buttons" are the desktop navigation buttons.
3. Menus: try instant hover first, with click, tap and keyboard also working.

## Progress

- **Session 1, built (`c683557`).** How We Help is first after the hero, with the shared `SearchBar` (panel,
  `/search`, home). Checked at 375, 768, 1024 and 1440px: home field results match the panel's, Enter goes to
  `/search?q=`.
- **Session 2, built (`06b4005`).** `St8NavMenu` on the desktop bar, `shared/utils/navigation.ts`, grouped phone menu.
  Checked: keyboard reaches every link, pointer path holds, headings announce as buttons with expanded state. The
  landscape-iPad tap test used simulated touch events only.
- **Extras the same day.** Phone menu above the header with one working close button (`118697a`), its logo inset
  (`6e265e6`), no sideways scroll at 768px from the hero row or footer email (`db49c31`), and the phone toolbar
  rebuilt as a floating glass pill (Home, News, Initiatives, Search, Menu) with a sliding active puck, search moved
  off the phone header (`3699adc`, `2e6851d`).
- **Next session (Haiku 5.5):** once `2e6851d` is live on southerntier8.org, check on a real iPhone and a landscape
  iPad that the glass toolbar clears the home bar, the puck slides on navigation, a toast appears above the pill,
  and a tap opens and a second tap closes a desktop-menu heading, then log pass or fail here.
- **Phone menu check (Haiku 5.5, browser only, not a real iPhone): pass.** At 375x812 in the built-in browser on
  localhost:3001, the Menu pill button opens the sheet with the grouped links, Search first. The sheet's close button
  stays at the top right (325, 6) after scrolling the nav, but at this size the nav only scrolls 15px, so that is a
  weak test. The close button closes the sheet and unmounts it. The logo wave runs on all 12 blue paths, with delays
  of 0 to 0.33s. No sideways scroll.
  **Not done:** the real iPhone check. Still to check on a device: the close button stays put while a long link list
  scrolls, and the wave starts quickly on open.
- **Next session (Claude Haiku 5.5):** on a real iPhone, open the phone menu on a short and a tall screen. Confirm the
  close button stays put while the links scroll and the logo wave starts quickly on open, then log pass or fail here.
- **Phone menu on a device check (Haiku 5.5, iOS 27.2 simulator, not a physical iPhone): pass, with limits.** Tall: iPhone 17
  in portrait (402x874). The sheet opens, and the close button sits at the top right. The nav only overflows by about 15px,
  so the scroll test is weak there. Short: the same iPhone 17 rotated to landscape (874x402), where the links do overflow.
  Swiping the links moved them up while the close button stayed at the top right. Logo wave: two frames captured about 0.4s
  apart after the tap. The first shows the sheet still sliding in and the wave not yet complete. By the second, the logo is
  fully drawn and every link is in. **Not done:** a real iPhone, and a true short-height device (no SE-class simulator is
  installed; the simulator was only allowed for iPhone 17 and 18 Pro).
- **Glass toolbar check (Haiku 5.5, iPhone 17 simulator, portrait): partial.** Tapping News moved the page to News and put the
  active pill on News. The frame was caught mid-slide, so the puck was still settling. **Not checked:** the pill clears the
  home bar (Safari's own bottom bar covers that area in the simulator, so it can't be judged here), a toast above the pill
  (no toast trigger was tried), and the desktop-menu tap-open and tap-close (needs a width over 1024px; a landscape iPad is
  not available to the simulator here).
- **Next session (Haiku 5.5):** on a real iPhone, confirm the glass toolbar clears the home bar, the puck settles on the
  active link after a tap, and a toast appears above the pill; then log pass or fail here.
- **Real iPhone check (Haiku 5.5 next-session items): all pass.** Phone menu close button stays put while the links scroll,
  logo wave starts quickly on open, and the glass toolbar checks all pass on the real iPhone.
- **Follow-up:** the logo wave in the phone menu was too fast, so it is slowed there only: a 3s pulse and a 0.09s stagger
  between paths (set at the end of `app/assets/scss/layout/_mobileNav.scss`). The header and other logos are unchanged.
- **Next session (Haiku 5.5):** build session 3 from the order table, buttons and link arrows: add the `outline` and `cta` variants to `St8Button`, add `St8LinkArrow`, and replace every `UniversalLinkIcon` and `UniversalPulseIcon` use, so no template uses either and every link and button shows a focus ring when tabbed to.
- **Session 3 done (Claude Haiku 5.5):** `St8Button` has `outline` and `cta` variants, `St8LinkArrow` replaces every `UniversalLinkIcon` and `UniversalPulseIcon` use (both components removed), and every link and button shows a focus ring when tabbed to. Commit `4c36d47` on `buttons-and-link-arrows`.
- **Next session (Haiku 5.5):** build session 4 from the order table, search: arrow keys in the panel, the prompts list, the no-match tiles and the type filters on `/search`, then log pass or fail here.
- **Session 4 done (Claude Haiku 5.5), pass:** Up and Down move through the results, the example prompts or the no-match tiles in the search panel and the home field (combobox with `aria-activedescendant`); Enter opens the highlighted result or tile, and fills the field for a prompt. The no-match state shows the five core services as tiles (`SearchTiles.vue`, also on `/search`). `/search` has type chips (All, Services, Programs, News, Events, People, Resources) with counts, shown only when they have results; Resources also holds partners and podcasts. Checked in the browser on `/`, the panel, and `/search?q=broadband` and `?q=zzqxwv`; `vue-tsc` is clean for the search files. **Not done:** item 2, the Directus `search_prompts` collection (a CMS schema change, so it waits for a yes), and showing six prompts at a time. Not committed.
- **Item 2 done (Claude Haiku 5.5), on `manage.southerntier8.org`:** `search_prompts` created by `scripts/directus/search-prompts-setup.mjs` (dry run, then `--apply`; schema snapshot saved to `scripts/directus/backups/`). Fields: status, sort, question (required), link (optional). Public read of published rows; staff can create, read, update and delete. No rows seeded. The panel lists the staff prompts first, then the five core need lines, six at a time; the no-match tiles stay core-only. Anonymous read returns 200. **Not checked:** a published row showing in the panel, since no live row was added. Add one in Directus and confirm it appears first. Not committed.
- **Committed and pushed:** search work in `991ccc0` on `master`.
- **Next session (Sonnet 5.5):** build session 5 from the order table, Sass to CSS Step A: record the `pnpm build` CSS baseline, move the Sass variables into `main.css`, convert each partial with a script, and compare the emitted CSS with the baseline before any screenshot check. Sonnet, not Haiku, because the comparison and the 39 style blocks need careful checking.
- **Session 5 done (Claude Sonnet 5.5), Sass to CSS Step A: pass.** No Sass is left. `sass` is out of `package.json` and the
  `preprocessorOptions` are gone from `nuxt.config.ts`. `main.scss` is now `app/assets/css/site.css`. The partials are in
  `app/assets/css/{components,layout,pages}/` without the underscore, and the 36 `<style lang="scss">` blocks are plain
  `<style>` blocks that `@import` them. The fonts moved to `app/assets/css/fonts/`. The variables are in `main.css`:
  colours and easings in an `@theme static` block (`--color-grey`, `--color-dark-grey`, `--color-dark-blue`, `--color-cyan`,
  `--color-lime`, `--ease-curve`, `--ease-bounce`, with navy, brand, black and white moved in so they are always
  emitted), and the three font stacks and the white glow in `:root` (`--font-thin`, `--font-light`, `--font-bold`,
  `--gradient-white-radial`). They are not theme values, because `--font-thin` would take over the `font-thin` weight
  utility. Decisions:
  - `rgba($x, a)` became `color-mix(in srgb, var(--x) a%, transparent)`, not `rgb(from …)`: GA4 was not checked, so
    this takes the wider browser floor (Safari 16.2). Breakpoints are written as their pixel values, not `theme()`,
    because each component style block is compiled on its own and would need a `@reference` to see the theme.
  - Hand fixes: the two `@for` loops written out (phone-menu wave, calendar dots), the housing-forecast table-of-contents
    sizes worked out, VideoEmbed's `&--` modifiers written out, two `@keyframes` moved out of a rule in `home.css`, and
    three `drop-shadow((…))` double parentheses removed.
  - Deleted, not converted: `tailwind.scss`, `layout/_layout.scss` (empty), the `#loading` spinner (nothing renders it),
    six partials nothing imported (`_logo`, `_mobileHeader`, `_pagePartners`, `_programCardVertical`, `_resourceCard`,
    `_resourceCardInfo`), two unreferenced font files, and every UIkit animation class except the seven the templates
    use (`animation.css`).
  - One specificity fix: Swiper's bullet rules sat under a two-selector parent, which plain nesting wraps in `:is()`
    and so raises its specificity. They are written out in `layout/swiper.css`.
  - One intentional change: `--swiper-theme-color` was the literal text `$green` (Dart Sass does not evaluate
    variables inside custom properties), so it was invalid. It is now the brand colour. It changes nothing on screen,
    because the site's own rules set the arrow and active-bullet colours.
  - Left as it was: `var(--curve)` in `transitions.css`, `reporting/index.vue` and `regional-news/index.vue` refers to a
    custom property that was never defined (the Sass wrote `var(--curve)`, not `$curve`), so those transitions fall
    back to `ease`. Step A keeps the
    output the same; point them at `--ease-curve` when those pages are next touched.

  Checked three ways. (1) Each old Sass block from `HEAD`, compiled with Sass, against its new CSS, with nesting
  lowered by Lightning CSS and compared rule by rule in order: 28 of 37 units (the 36 style blocks and `site.css`)
  match exactly. Every difference in the other nine was reviewed: the deliberate changes above, rules reordered with no conflicting property, and `:is()`
  lists whose selectors have the same specificity. (2) `pnpm build` succeeds. (3) The baseline commit and the
  converted build were served side by side, and headless Chrome compared about 55 computed properties (plus
  `::before` and `::after`) on every element of 21 pages at 375 and 1440px: home, programs, a program, housing,
  services, initiatives, an initiative, news, an article, resources, events, an event, the housing forecast, a county,
  organization, partnerships, profile, how to apply, reporting, `/search?q=broadband` and a 404. The result was 0
  differences, after normalising colour notation and ignoring logo fills that are mid-animation. One run showed a
  county page's Community Scale iframe at a different height; it matched on two reruns, so it was load timing. **Not
  done:** the screenshot pass against production. The comparison above, against the baseline build, replaced it. Not
  committed.
- **Next session (Sonnet 5.5):** build session 6 from the order table (optional): search suggestions while typing, the
  miss log (a Directus collection, so it waits for a yes), and related links on content pages. Session 7, layering
  Step B, is now unblocked too and can go first if the CSS work matters more.
- **Session 6 done (Claude Sonnet 5.5), search suggestions, miss log, related links: pass, except the miss log's
  collection, which is not created yet.**
  - **Suggestions while typing (item 5).** `/api/search` now returns `suggestions`: up to three titles or search phrases
    of core services, services, programs and initiatives that start with the query, or have a later word that does
    (`suggest` in `server/utils/searchIndex.ts`). They show as chips above the results in the panel and the home field
    (`SearchSuggestions`). Choosing one fills the field and searches. They come first in the arrow-key order, with
    their own option ids (`-sug-0…`). Checked: "bro" offers broadband and Broadband Infrastructure Improvement Planning,
    "grant" offers grant development and grant administration, "hous" offers housing and the housing framework. On `/`
    Down highlights the first chip (`aria-activedescendant` is `home-search-input-sug-0`), and Enter fills the field
    with "housing".
  - **Miss log (item 6), code done, collection not created.** `POST /api/search/miss` searches the query again and saves
    it to `search_misses` only if it really finds nothing. It saves the query text only; Directus adds the date.
    Limits: once per query an hour per instance, six posts a minute per address, and no token. The panel and the home
    field post after a no-match has stood 1.5s, so half-typed words are not sent. `/search` posts its own query.
    Each query is posted once per page load (`reportSearchMiss`). Checked: typing "qqhomemiss" on `/` made one
    search and one miss post, and `/search?q=zzqxwv` posted once. A query that matches ("broadband") is refused.
    Until the collection exists, the post to Directus fails and the route quietly returns `ok: false`.
    `scripts/directus/search-misses-setup.mjs` makes the collection: `query` and `date_created`. The public role
    may create rows (query field only) and cannot read them; staff may read and delete. Dry run against
    manage.southerntier8.org: 4 changes, nothing applied. The editing guide has a new section, "Reading the searches
    that found nothing".
  - **Related links (item 7).** `GET /api/search/related?url=` ranks the other rows for a page's title, need and search
    phrases, leaving out people and the page itself, and returns three (`related` in `searchIndex.ts`). `SearchRelated`
    shows them under a "Related" heading at the foot of program and initiative pages. It loads on the client, so it
    never holds the page up, and it hides when there is nothing to show. Checked: the broadband program page shows
    Invest, Planning and a broadband news article. The workforce initiative returns Invest, the housing framework and
    the SUD Recovery-to-Work program. An unknown address returns nothing. No console errors. Services have no page of
    their own (they are sections of the Services page), so they get no Related block.
  - `vue-tsc` is clean for the changed files. Not committed.
- **Miss log collection created (Claude Sonnet 5.5), pass.** `search-misses-setup.mjs --apply` ran on
  manage.southerntier8.org: 4 changes made, schema snapshot saved to `scripts/directus/backups/`, and a second dry run
  reports no changes. A test miss posted through the local dev server became row 1 with its query and date. A public
  read of `/items/search_misses` gets 403. The test row was then deleted, so the log starts empty. **Not checked:** a
  miss from the live site, which needs this work deployed.
- **Session 6 live check (Peter, on southerntier8.org): pass.** Searching "nonsense" showed the no-match page with the
  five core-service tiles, and one row (`nonsense`, 2026-11-30 20:00 UTC) appeared under Search Misses in Directus.
- **Next session (Sonnet 5.5):** build session 7 from the order table, layering Step B. In `main.css`, declare
  `@layer theme, base, vendor, legacy, components, utilities;`, restore `@import 'tailwindcss'` and drop the
  unlayered-utilities workaround. Put `site.css`, `vue-sonner/style.css` (as `vendor`) and all 38 component `<style>`
  blocks into their layers: in each block, the `@import`s get `layer(legacy)` and its own rules go inside
  `@layer legacy { }` (21 blocks have their own rules). The session 5 computed-style comparison is not in the repo, so
  rebuild it in `scripts/` this time. Then compare the same 21 pages at 375 and 1440px against the `dc9aee5` build. Fix
  each difference, one page file at a time, where a utility now beats a legacy rule it used to lose to; watch the 15
  legacy `!important` rules, which now beat utilities' `!` modifier. Log pass or fail here. Sonnet, not Haiku, because
  this step changes which rule wins and every difference needs judging.
- **Session 7 done (Claude Sonnet 5.5), layering Step B: pass, with two intended differences.**
  - **Layers.** `main.css` declares `@layer theme, base, vendor, legacy, components, utilities;` and imports
    `tailwindcss` whole; the unlayered-utilities workaround is gone. vue-sonner's stylesheet moved from `nuxt.config.ts`
    into `main.css` as `vendor`. `site.css` puts its imports in `layer(legacy)` and its own rules in `@layer legacy { }`,
    and so do all 38 component style blocks (21 wrap their own rules; 17 only import).
  - **Two traps found and fixed.** (1) The Fonts.com `@import url(…)` in `site.css` stays unlayered: the build hoists it
    to the very top of the CSS, and with `layer(legacy)` it named `legacy` first, making it the lowest layer, below
    preflight. (2) Nuxt inlines some components' `<style>@layer legacy{…}` in `<head>` before the link to the entry CSS,
    which did the same thing. So `app.head` in `nuxt.config.ts` now starts the page with
    `<style>@layer properties, theme, base, vendor, legacy, components, utilities;</style>` (`tagPriority: 'critical'`).
    `properties` (Tailwind's fallbacks for browsers without `@property`) has to come first, or it would be the highest
    layer. Keep that list in step with `main.css`. Checked in the build and in `nuxt dev`: the order is the same.
  - **The comparison is in the repo now:** `scripts/compare-computed.mjs` (headless Chrome over CDP, nothing to install).
    It reads about 75 computed properties, the box, `::before` and `::after` of every element, matched by DOM path. Any
    page width with differences is loaded twice more and only the repeatable ones are kept, so embeds and sliders still
    loading don't count. Root causes are marked `ROOT`: a differing property that both a utility and a legacy rule set on
    that element. Self-check (baseline against itself): 0 differences once the two fixes for loading noise were in.
  - **What changed which rule wins.** Every difference came from a utility that a legacy rule used to override, not
    from the `!important` rules: no template uses a utility `!` modifier (the one `!inline` in the CSS is Tailwind
    reading `!inline` from the JavaScript in `SearchBar.vue`). A sweep at nine widths (375 to 1536, every breakpoint
    the CSS uses) recorded, for each utility on each element, where a legacy rule also set that property. Fixes, in
    the templates:
    - Where legacy set the property at every width, the utility had never applied, so it came out: `w-full`, `text-xs`,
      `text-sm`, `p-6`, `flex`, `tracking-widest`/`-wider`, `mt-6`, `md:opacity-25`, `bg-transparent`, `w-5/6`,
      `border-gray-100` and so on across the home page, CoreServices, NewsCard, NewsCardVertical, ProgramCard,
      ResourceCardVertical, ReportCard, the programs, housing, services, initiatives, initiative, events, housing
      forecast, organization, partnerships, profile and how-to-apply pages. Only pairs that actually differed were
      touched; utilities that legacy overrode with the same value were left.
    - Where legacy overrode only part of a utility, the rest stays: `text-xs` became `leading-4` where legacy set only
      the font size (program, news and service tags), and `text-[0.75rem]` where it set only the line height (housing
      forecast program link). The resource card's link keeps `text-xs` plus `[a&]:text-[10px]`, because it renders as
      a `<span>` when the file is gated and the legacy font size only reaches the `<a>`.
    - Where legacy covered only some widths, the utility is now limited to the others: `sm:p-4` (home core services),
      `max-sm:tracking-widest` (home intro links), `max-md:mb-4` and `max-md:w-full sm:max-md:w-5/6` (initiatives).
    - `text-xs` was also a legacy hook for long titles (`.program__page-title.text-xs` and the event and resource-card
      equivalents). The class is now `too-long` in the templates and in `program.css`, `event.css` and
      `resourceCardVertical.css`.
    - The header search button restates its legacy sizes as utilities over the shadcn button's own (`size-10`,
      `rounded-[999px]`, `gap-[10px]`, `lg:h-9 lg:w-auto lg:px-1`, and so on); `rounded-full` would have been an
      infinite radius rather than 999px. `#page-nav` lost a `flex flex-row` that only restated the legacy rule.
    - The partnerships page's `bg-cover` flag for two logo groups never took effect (the legacy 80% size always won,
      on the Nuxt 2 site too), so it is gone and the logos keep their 80%.
  - **Result.** Same 21 pages at 375 and 1440 against the `dc9aee5` build: 34 of 42 page widths have 0 differences.
    The other 8 show only the two changes kept on purpose:
    - The arrow after "Learn what initiatives are and how they are created": the legacy `#initiatives__page-title span`
      rule also caught the `St8LinkArrow` inside the caption and squashed it into a 10px pill at the left edge. The rule
      is now `> span`, so it styles the caption only, and the arrow shows as the brand circle after the text
      (screenshots at 375 and 1440 checked).
    - Search results and the Related links (`a.group…`) use their own `transition` (0.15s) instead of the global link
      rule's 0.25s. That is utilities winning as intended.
  - **Not checked:** hover and focus states (the comparison reads the page at rest) and widths other than 375 and
    1440 in the comparison (the nine-width sweep covered which rules apply, not computed values). `pnpm build` passes.
    Committed and pushed as `c770aea` on `master`.
- **Next session (Sonnet 5.5):** build session 8 from the order table, the check session 7 left open. (1) Run
  `scripts/compare-computed.mjs` against the `2487834` build (the last one before layering) at the in-between widths:
  `--widths 450,640,768,1024,1200,1280,1536`. (2) Add a `--states` option that, for each link, button and
  `[role=button]`, forces `:hover`, then `:focus-visible`, with CDP `CSS.forcePseudoState` and compares that element and
  its children in both builds. Skip elements that only move when hovered: logo and nav animations mid-transition.
  (3) Fix each new difference in the page or component file, the same way as session 7: drop a utility that legacy
  always overrode, narrow one it overrode in part, and keep only changes that are clearly intended. Log each one.
  `hover:` utilities against legacy `:hover` rules are the likely cases (the header search button's
  `hover:bg-transparent hover:text-brand` already restates one). Keep the two intended differences from session 7.
  Log pass or fail here. Sonnet, not Haiku, because each difference is a judgement about which rule should win.
  Still open from earlier sessions and not part of this one: `var(--curve)` should point at `--ease-curve` when those
  pages are next touched (session 5), and the real-iPhone checks from session 2.
- **Session 8 done (Claude Sonnet 5.5), Step B check (hover, focus and in-between widths): pass, nothing to fix.**
  - **`--states` added to `scripts/compare-computed.mjs`.** For every visible link, button and `[role=button]`, it
    forces `:hover`, then `:focus-visible`, with CDP `CSS.forcePseudoState`, runs any CSS transition the state started
    to its end (so hover effects are read where they settle, not mid-move; animations such as the logo and nav stay
    paused at their start, as at rest), and reads that element and everything inside it in both builds. Differences
    the page already shows at rest are left out, and elements that differ are read again on two fresh loads, so only
    repeatable ones count. Checked that forcing works: on `/` at 1440, 129 of the 152 interactive elements read
    differently when hovered or focused than at rest.
  - **Result.** The same 21 pages against the `2487834` build (the last before layering) at
    `--widths 450,640,768,1024,1200,1280,1536 --states hover,focus-visible`: 147 page widths, **0 differences in hover
    or focus**. At rest, the only differences are the two session 7 kept on purpose (the Related links' 0.15s
    `transition` on the broadband program page, and the initiatives caption arrow), at every width. One more page width,
    `/regional-housing-forecast` at 640, showed the Community Scale embed loaded in one build and not the other; it
    matched on two reruns, so it was load timing.
  - So no `hover:` utility now beats a legacy `:hover` rule it used to lose to, and no template or CSS file changed this
    session.
  - **Not covered:** hover menus opened by JavaScript (forced states fire no events), elements hidden at the time
    (the phone menu's links while it is closed), and rules on siblings (`a:hover + x`). Not committed.
- **`var(--curve)` fixed (Claude Sonnet 5.5, after session 8): pass.** The six uses in `transitions.css`,
  `reporting/index.vue` and `regional-news/index.vue` now read `var(--ease-curve)`; none of `var(--curve)` is left.
  Correction to the session 5 note: an undefined custom property does not fall back to `ease`. It makes the whole
  `transition` declaration invalid, so the duration was 0s, and the list fade and 15px slide on the news and reporting
  filters never ran. They do now, which is a visible change. Checked in `nuxt dev`: typing in the news search, a
  leaving card has running opacity and transform transitions (0.25s) and is removed after it; clearing the search
  brings cards in from opacity 0 and 15px down. Same on `/reporting`. No console errors. Leaving cards stay in the flow
  for those 0.25s before the list closes up, as the original `TransitionGroup` was written (no `list-move` rule).
- **Real-iPhone checks from session 2: already done.** The "Real iPhone check … all pass" entry above covers the phone
  menu and the glass toolbar; the session 7 note listing them as open was out of date. Nothing is open from earlier
  sessions now.
- **Header expands only at the top (`ab0e3b1`, Claude Sonnet 5.5).** At Peter's request the compact header no longer
  grows back on scroll up. It is compact past the first 80px and returns to full size only within 80px of the top
  (`PageHeader.vue`: `compact` is now the same as `.scrolled`; the scroll-direction tracking is gone).
  - **Desktop, pass:** in `nuxt dev` at 1440, scrolling to 1200 and back up through 1000, 600, 300, 120 and 85 stayed
    compact; 79 and 0 were full size.
  - **Touch, pass (iPhone 18 Pro simulator, portrait, Safari):** after scrolling down the news page the header is the
    compact wordmark; a short scroll up kept it compact; one fast flick back to the top (no pull-to-refresh) brought
    the full-size logo back.
- **Staff search prompt (search_prompts), pass (Claude Sonnet 5.5, with Peter's yes).** A published row ("How do I
  apply for a grant?", link `/how-to-apply`) added on manage.southerntier8.org showed first under "Try one of these" in
  the search panel (`nuxt dev`, restarted to skip the 5-minute prompt cache). Clicking it fills the field and runs the
  search. The row was then deleted, so the collection is empty again. **Note:** the row's `link` field is not used:
  the panel always puts a prompt's question in the field and never follows its link.
- **Desktop-menu tap on a landscape iPad: still not checked.** Simulator access to the iPad Pro 13-inch was asked for
  twice and not granted. Needs the iPad simulator (allow it from the simulator panel) or a real iPad: a first tap on a
  heading opens its menu, a second tap closes it.
- **Hero and timeline alignment (`629b520`, Claude Sonnet 5.5): pass.** Measured in `nuxt dev` at 320, 360, 375, 414,
  640, 768, 1024 and 1280.
  - **Home hero arrow** was 6px left of its line at every width (centred for the old 42px pulse; St8LinkArrow is 30px).
    Now centred on the line.
  - **Hero panel links** all break the same way: label over arrow below 640px, one row from 640px. `LINK_CLASS` had
    `inline-block` beating `flex`, so `flex-col` never applied and each label wrapped on its own.
  - **Scroll indicator** is a true 48px circle (it was 45 × 51, sized by padding around the inline icon).
  - **Straight timeline lines** (`#straightLineSVG`, seven pages) use `preserveAspectRatio="none"`, so they start at the
    start dot however tall the section is; on a long section the default `meet` shrank the line and centred it
    (how-to-apply started about 740px below its dot on a phone). How-to-apply's line was `position: fixed` 370px down
    the viewport; it is now attached to the section. The initiatives list's finish dot sits on the line's end.
  - **Page overflow on phones** pushed everything centred off-centre: the full-width absolute links under the program,
    housing and initiatives descriptions (+20px at 375), and at 320 the PARTNERSHIPS, OPPORTUNITIES, initiative title
    and program title (INFRASTRUCTURE) words. No timeline page or home is wider than the screen at 320 or 375 now.
  - **Footer social icons** are simple-icons brand marks in `currentColor` instead of Lucide outlines with a forced fill
    and stroke; their colour is the link's `color` (brand, white on hover and focus). Each is a 40px circle with the
    18px mark centred, checked at 320, 375, 834 and 1280.
- **Desktop timeline curves end on their dots (`ebcd06b`, Claude Sonnet 5.5): pass.** The `#lineSVG` curves (initiative
  and program detail, housing, initiatives list) kept their drawing's proportions and were centred in their box, so
  where they ended depended on the text's length (the initiative detail curve stopped 49px above its finish dot). Each
  now uses `preserveAspectRatio="none"` with its box running from the start dot's centre to the finish dot's centre.
  Both ends within 1px on all five initiatives, all eleven programs, housing and the initiatives list at 1024 and 1440.
  No `vector-effect="non-scaling-stroke"`: tried, and the browser then dashes in screen pixels, which put the scroll
  drawing about 150px ahead of the tip. The stretch is 3–5%, so the stroke still reads as 2px.
- **Scroll line drawing speed cap (`6965eba`, Claude Sonnet 5.5): pass.** `useScrollLine` drew to the scroll position
  alone, so a horizontal run appeared the instant the tip reached its height. The scroll now sets the target and the
  line draws toward it at no more than `MAX_SPEED` (1.5px/ms); the first frame jumps to the current position and
  reduced motion skips the cap.
  - **Desktop:** on `/economic-development-initiatives` at 1280 the 900px run sweeps across in about 650ms, then the tip
    settles at the 60% eye line.
  - **Phone (375, 60fps driven by a 16ms timer; the hidden pane throttled real frames to 3 a second):** a 1px/ms scroll
    tracks the eye line exactly; a 2.5px/ms scroll trails about 140px and catches up within 0.5s.
- **Search panel over the header on phones (`1063b27`, Claude Opus 5.5): pass.** At 375 on `/regional-news` the
  toolbar's Search opens the panel over the header, which dims with the rest of the page behind the backdrop.
- **Native-app page transitions and the six-button toolbar (`8ec66ad`, Claude Opus 5.5): pass.** Checked at 375 in
  `nuxt dev`, with the slide slowed to 6s to inspect it mid-way.
  - **Forward** (news list → article): the article slides in from the right over the list, which stays at its scroll
    spot and drifts left.
  - **Back** (browser back): the article slides off to the right; the list returns at the spot it was left (300px), not
    the top, with no jump at the end. Vue Router 5 keeps saved scroll positions to itself, so the plugin records its own
    per history entry.
  - **Toolbar order**: News, Initiatives, Programs, Home, News, Programs slid forward, back, forward, back, forward,
    back; into a program forward, Programs back up to the list.
  - **Not checked:** a real iPhone's edge-swipe back (Safari animates its own swipe, so the slide may play after it).
- **Initiatives hero scroll button removed (`f93adcd`, Claude Opus 5.5).**
- **Logo name shimmer and profile hero shadow (`3edfdd9`, Claude Opus 5.5): pass.** Sampled over a full 8s cycle: on
  the home hero the dip crosses the name in about 3s and the logo stays navy; on the regional profile it stays white.
