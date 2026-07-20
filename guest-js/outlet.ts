import { buildTransition, cancelAll, demote, type Direction } from './animations'
import { platformSync, warmPlatform, type Platform } from './platform'
import { runViewTransition, supportsViewTransitions } from './view-transition'

/** A source element in the current page and its destination in the incoming page; they morph into each other. */
export interface HeroPair {
  from: HTMLElement
  to: HTMLElement
}

export interface PushOptions {
  dispose?: () => void
  direction?: Direction
  hero?: HeroPair
}

export interface PopOptions {
  hero?: HeroPair
}

let heroSeq = 0

interface Entry {
  el: HTMLElement
  dispose?: () => void
}

interface Drag {
  id: number
  startX: number
  startY: number
  width: number
  active: boolean
  anims: Animation[]
  duration: number
}

const EDGE = 30
const THRESHOLD = 12
const DEFAULT_MAX_CACHED = 10

function waitAll(anims: Animation[]): Promise<unknown> {
  return Promise.all(anims.map((a) => a.finished.catch(() => undefined)))
}

function clamp01(n: number): number {
  return n < 0 ? 0 : n > 1 ? 1 : n
}

export class TransitionOutlet extends HTMLElement {
  private stack: Entry[] = []
  private animating = false
  private drag: Drag | null = null
  private current: Animation[] = []

  connectedCallback(): void {
    const s = this.style
    s.display = 'block'
    s.position = s.position || 'relative'
    s.overflow = 'hidden'
    s.touchAction = 'pan-y'
    warmPlatform()
    this.addEventListener('pointerdown', this.onDown)
    this.addEventListener('pointermove', this.onMove)
    this.addEventListener('pointerup', this.onUp)
    this.addEventListener('pointercancel', this.onUp)
  }

  disconnectedCallback(): void {
    this.removeEventListener('pointerdown', this.onDown)
    this.removeEventListener('pointermove', this.onMove)
    this.removeEventListener('pointerup', this.onUp)
    this.removeEventListener('pointercancel', this.onUp)
  }

  get platform(): Platform {
    const attr = this.getAttribute('platform')
    if (attr === 'ios' || attr === 'android' || attr === 'desktop') return attr
    return platformSync()
  }

  get canGoBack(): boolean {
    return this.stack.length > 1
  }

  private get maxCached(): number {
    const attr = Number(this.getAttribute('max-cached-pages'))
    return Number.isFinite(attr) && attr >= 2 ? attr : DEFAULT_MAX_CACHED
  }

  private get swipeEnabled(): boolean {
    if (this.hasAttribute('no-swipe-back')) return false
    return this.platform === 'ios' && this.canGoBack
  }

  setRoot(el: HTMLElement, dispose?: () => void): void {
    cancelAll(this.current)
    if (this.drag) cancelAll(this.drag.anims)
    this.current = []
    this.drag = null
    this.animating = false
    for (const entry of this.stack) entry.dispose?.()
    this.replaceChildren(el)
    el.style.position = 'absolute'
    el.style.inset = '0'
    this.rest(el)
    this.stack = [{ el, dispose }]
  }

  async push(el: HTMLElement, opts: PushOptions = {}): Promise<boolean> {
    if (this.animating) return false
    if (opts.hero && supportsViewTransitions()) return this.heroPush(el, opts, opts.hero)
    const leaving = this.top
    this.appendChild(el)
    this.animating = true
    const { animations } = buildTransition(el, leaving, opts.direction ?? 'forward', this.platform)
    this.current = animations
    await waitAll(animations)
    cancelAll(animations)
    this.current = []
    this.rest(el)
    if (leaving) {
      this.rest(leaving)
      leaving.style.display = 'none'
    }
    this.stack.push({ el, dispose: opts.dispose })
    this.trimCache()
    this.animating = false
    return true
  }

  async pop(opts: PopOptions = {}): Promise<boolean> {
    if (this.animating || !this.canGoBack) return false
    if (opts.hero && supportsViewTransitions()) return this.heroPop(opts.hero)
    const leaving = this.stack[this.stack.length - 1]
    const entering = this.stack[this.stack.length - 2]
    entering.el.style.display = ''
    this.animating = true
    const { animations } = buildTransition(entering.el, leaving.el, 'back', this.platform)
    this.current = animations
    await waitAll(animations)
    this.current = []
    this.commitBack(entering, leaving, animations)
    this.animating = false
    return true
  }

  private get top(): HTMLElement | null {
    return this.stack.length ? this.stack[this.stack.length - 1].el : null
  }

  /** Push with a shared-element morph: `from` (current page) grows into `to` (incoming page). */
  private async heroPush(el: HTMLElement, opts: PushOptions, hero: HeroPair): Promise<boolean> {
    const leaving = this.top
    this.animating = true
    const name = `hero-${heroSeq++}`
    hero.from.style.viewTransitionName = name
    await runViewTransition(() => {
      this.appendChild(el)
      el.style.position = 'absolute'
      el.style.inset = '0'
      hero.to.style.viewTransitionName = name
      if (leaving) leaving.style.display = 'none'
    })
    hero.from.style.viewTransitionName = ''
    hero.to.style.viewTransitionName = ''
    this.stack.push({ el, dispose: opts.dispose })
    this.trimCache()
    this.animating = false
    return true
  }

  /** Pop with a shared-element morph back onto the previous page. */
  private async heroPop(hero: HeroPair): Promise<boolean> {
    const leaving = this.stack[this.stack.length - 1]
    const entering = this.stack[this.stack.length - 2]
    this.animating = true
    const name = `hero-${heroSeq++}`
    hero.from.style.viewTransitionName = name
    await runViewTransition(() => {
      entering.el.style.display = ''
      hero.to.style.viewTransitionName = name
      leaving.el.style.display = 'none'
    })
    hero.from.style.viewTransitionName = ''
    hero.to.style.viewTransitionName = ''
    leaving.el.remove()
    leaving.dispose?.()
    this.rest(entering.el)
    this.stack.pop()
    this.trimCache()
    this.animating = false
    return true
  }

  /** Cancel the transition, drop its held effect, then pin the page to its resting state. */
  private rest(el: HTMLElement): void {
    demote(el)
    el.style.transform = 'none'
    el.style.opacity = '1'
  }

  private commitBack(entering: Entry, leaving: Entry, anims: Animation[]): void {
    cancelAll(anims)
    leaving.el.remove()
    leaving.dispose?.()
    this.rest(entering.el)
    this.stack.pop()
    this.trimCache()
  }

  /** Detach pages beyond the cache window (without disposing, so their state survives); reattach those back in range. */
  private trimCache(): void {
    const start = Math.max(0, this.stack.length - this.maxCached)
    this.stack.forEach((entry, i) => {
      if (i < start) {
        if (entry.el.parentNode === this) entry.el.remove()
      } else if (entry.el.parentNode !== this) {
        entry.el.style.display = 'none'
        this.appendChild(entry.el)
      }
    })
  }

  private onDown = (e: PointerEvent): void => {
    if (!this.swipeEnabled || this.animating || this.drag) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const target = e.target as Element | null
    if (target?.closest('a, button, input, textarea, select, [data-no-swipe]')) return
    const rect = this.getBoundingClientRect()
    if (e.clientX - rect.left > EDGE) return
    this.drag = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      width: Math.max(rect.width, 1),
      active: false,
      anims: [],
      duration: 0,
    }
  }

  private onMove = (e: PointerEvent): void => {
    const drag = this.drag
    if (!drag || drag.id !== e.pointerId) return
    const dx = e.clientX - drag.startX
    const dy = e.clientY - drag.startY

    if (!drag.active) {
      if (Math.abs(dy) > THRESHOLD && Math.abs(dy) > Math.abs(dx)) {
        this.drag = null
        return
      }
      if (dx < THRESHOLD) return
      this.startInteractiveBack(drag)
      try {
        this.setPointerCapture(e.pointerId)
      } catch {
        /* some webviews reject capture */
      }
    }

    e.preventDefault()
    const progress = clamp01(dx / drag.width)
    for (const anim of drag.anims) anim.currentTime = drag.duration * progress
  }

  private onUp = async (e: PointerEvent): Promise<void> => {
    const drag = this.drag
    if (!drag || drag.id !== e.pointerId) return
    this.drag = null
    if (!drag.active) return

    const dx = e.clientX - drag.startX
    const complete = clamp01(dx / drag.width) > 0.5
    await this.settle(drag, complete ? 1 : 0)

    const leaving = this.stack[this.stack.length - 1]
    const entering = this.stack[this.stack.length - 2]
    if (complete) {
      this.commitBack(entering, leaving, drag.anims)
    } else {
      cancelAll(drag.anims)
      this.rest(leaving.el)
      this.rest(entering.el)
      entering.el.style.display = 'none'
    }
    this.animating = false
  }

  private startInteractiveBack(drag: Drag): void {
    const leaving = this.stack[this.stack.length - 1].el
    const entering = this.stack[this.stack.length - 2].el
    entering.style.display = ''
    this.animating = true
    const { animations, duration } = buildTransition(entering, leaving, 'back', this.platform, {
      paused: true,
      easing: 'linear',
    })
    drag.active = true
    drag.anims = animations
    drag.duration = duration
  }

  private settle(drag: Drag, target: 0 | 1): Promise<unknown> {
    for (const anim of drag.anims) {
      anim.playbackRate = target === 1 ? 1 : -1
      anim.play()
    }
    return waitAll(drag.anims)
  }
}

export function defineTransitionOutlet(tag = 'transition-outlet'): void {
  if (typeof customElements !== 'undefined' && !customElements.get(tag)) {
    customElements.define(tag, TransitionOutlet)
  }
}
