/**
 * The line drawings that trace themselves as the visitor scrolls (organization, program, initiative, Housing and
 * how-to-apply story columns). Each path starts fully hidden (dash offset = its length). On every scroll frame the
 * drawn length is chosen so the tip of the line sits at `tip` (a fraction of the viewport height, 0 = top, 1 =
 * bottom): the line therefore stays at the visitor's eye level however tall or winding the drawing is, and finishes
 * when its end reaches that point. Browser-only: the paths are sampled in onMounted, and useEventListener removes
 * the scroll and resize listeners when the page unmounts on navigation.
 *
 * The scroll sets where the tip should be; the line then draws toward it no faster than MAX_SPEED. Following the
 * scroll alone, a horizontal run (all at one height) appeared the instant the tip reached it; capped, it sweeps across
 * in about half a second, and the line catches up with a fast scroll instead of jumping. Reduced motion skips the cap.
 */
const SAMPLES = 240
/** The fastest the tip may travel, in screen pixels per millisecond (a 912px run takes about 0.6s). */
const MAX_SPEED = 1.5

interface Line {
  el: SVGPathElement
  length: number
  /** Running maximum of the path's y (in its own coordinates) at SAMPLES + 1 evenly spaced lengths. */
  reach: number[]
  /** The length drawn now, in the path's own units; it moves toward the scroll's target at MAX_SPEED. */
  drawn: number
}

export function useScrollLine(options: { paths: string[], tip?: number }) {
  const tip = options.tip ?? 0.6
  const lines: Line[] = []

  onMounted(() => {
    for (const id of options.paths) {
      const el = document.getElementById(id) as unknown as SVGPathElement | null
      if (!el) continue
      const length = el.getTotalLength()
      el.style.strokeDasharray = String(length)
      el.style.strokeDashoffset = String(length)
      // A running maximum keeps the lookup valid for curves that double back on themselves.
      const reach: number[] = []
      let max = -Infinity
      for (let i = 0; i <= SAMPLES; i++) {
        max = Math.max(max, el.getPointAtLength((length * i) / SAMPLES).y)
        reach.push(max)
      }
      lines.push({ el, length, reach, drawn: 0 })
    }
    // The first frame jumps straight to the scroll position, so a page opened part-way down doesn't replay the line.
    update(true)
  })

  function drawnFraction({ el, reach }: Line) {
    const m = el.getScreenCTM()
    if (!m || !m.d) return 0 // Not rendered at this width (display: none).
    // Some browsers still return a matrix for a hidden SVG; no client rects means it is not laid out at all.
    if (el.ownerSVGElement && !el.ownerSVGElement.getClientRects().length) return 0
    // A fixed drawing never moves on screen, so it fills in step with the page's overall scroll instead.
    if (el.ownerSVGElement && getComputedStyle(el.ownerSVGElement).position === 'fixed') {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight
      return scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0
    }
    const target = (window.innerHeight * tip - m.f) / m.d
    if (target <= reach[0]!) return 0
    if (target >= reach[SAMPLES]!) return 1
    let i = 1
    while (reach[i]! < target) i++
    const span = reach[i]! - reach[i - 1]!
    return (i - 1 + (span > 0 ? (target - reach[i - 1]!) / span : 0)) / SAMPLES
  }

  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  let frame = 0
  let last = 0

  /** Moves each line toward its target; returns true while any line is still on its way. */
  function update(jump = false, dt = 0) {
    let moving = false
    for (const line of lines) {
      const target = line.length * drawnFraction(line)
      const m = line.el.getScreenCTM()
      // Path units per screen pixel, so the cap is the same speed on screen whatever the drawing's scale. The vertical
      // scale: the straight lines are stretched sideways, and on the curves the two scales are within a few percent.
      const perPixel = m && m.d ? 1 / Math.abs(m.d) : 1
      const step = MAX_SPEED * dt * perPixel
      const gap = target - line.drawn
      if (jump || reducedMotion.value || Math.abs(gap) <= step) line.drawn = target
      else {
        line.drawn += Math.sign(gap) * step
        moving = true
      }
      line.el.style.strokeDashoffset = String(line.length - line.drawn)
    }
    return moving
  }

  function tick(now: number) {
    // Capped, so a frame after the tab was in the background doesn't leap.
    const dt = last ? Math.min(now - last, 50) : 16
    last = now
    frame = update(false, dt) ? requestAnimationFrame(tick) : 0
    if (!frame) last = 0
  }
  function schedule() {
    if (!lines.length || frame) return
    frame = requestAnimationFrame(tick)
  }
  useEventListener('scroll', schedule, { passive: true })
  useEventListener('resize', schedule, { passive: true })

  onBeforeUnmount(() => {
    if (frame) cancelAnimationFrame(frame)
  })
}
