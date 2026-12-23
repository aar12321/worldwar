import { useEffect, type MutableRefObject } from 'react'
import type { GlobeMethods } from 'react-globe.gl'

/**
 * Name tags and badges sit where their countries are, and in Europe that is on top of each other. The most important one of any that
 * collide stays; the others step aside until the player zooms in and there is room.
 */

export interface Tag {
  left: number
  top: number
  right: number
  bottom: number
  /** Higher stays. */
  rank: number
}

/** The indexes of the tags that must give way. Ties go to the earlier one, so nothing flickers between frames. */
export function crowdedOut(tags: readonly Tag[], pad = 1): Set<number> {
  const order = tags.map((_, i) => i).sort((a, b) => tags[b].rank - tags[a].rank || a - b)
  const kept: Tag[] = []
  const out = new Set<number>()
  for (const i of order) {
    const t = tags[i]
    if (kept.some((k) => t.left < k.right + pad && t.right > k.left - pad && t.top < k.bottom + pad && t.bottom > k.top - pad)) out.add(i)
    else kept.push(t)
  }
  return out
}

/** Marks an element as a tag that takes part. */
export function rankTag(el: HTMLElement, rank: number): HTMLElement {
  el.classList.add('globe-tag')
  el.dataset.rank = String(rank)
  return el
}

function tidy() {
  const all = [...document.querySelectorAll<HTMLElement>('.globe-tag')]
  // Tags on the far side are faded out by the globe and take up no room.
  const near = all.filter((el) => el.style.opacity !== '0' && el.style.display !== 'none')
  // Measure everything first, then change everything, so the page is laid out once.
  const tags = near.map((el) => {
    const r = el.getBoundingClientRect()
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, rank: Number(el.dataset.rank) || 0 }
  })
  const out = crowdedOut(tags)
  near.forEach((el, i) => el.classList.toggle('crowded', out.has(i)))
}

/** Tidies the tags when they change and while the globe turns, a few times a second at most. */
export function useDeclutter(ref: MutableRefObject<GlobeMethods | undefined>, markers: readonly object[]) {
  useEffect(() => {
    // New tags are placed on the next drawn frame, and slide for a moment.
    const timers = [80, 500, 1000].map((ms) => setTimeout(tidy, ms))
    return () => timers.forEach(clearTimeout)
  }, [markers])
  useEffect(() => {
    const controls = ref.current?.controls()
    if (!controls) return
    let timer: ReturnType<typeof setTimeout> | null = null
    const later = () => {
      timer ??= setTimeout(() => {
        timer = null
        tidy()
      }, 140)
    }
    controls.addEventListener('change', later)
    window.addEventListener('resize', later)
    return () => {
      if (timer) clearTimeout(timer)
      controls.removeEventListener('change', later)
      window.removeEventListener('resize', later)
    }
  }, [ref])
}
