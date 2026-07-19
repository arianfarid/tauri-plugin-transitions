import { buildTransition, demote, type Direction } from './animations'
import { platformSync, warmPlatform, type Platform } from './platform'

export interface PushOptions {
  dispose?: () => void
  direction?: Direction
}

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
  entering: HTMLElement | null
  leaving: HTMLElement | null
}

const EDGE = 30
const THRESHOLD = 12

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

  private get swipeEnabled(): boolean {
    if (this.hasAttribute('no-swipe-back')) return false
    return this.platform === 'ios' && this.canGoBack
  }

  setRoot(el: HTMLElement, dispose?: () => void): void {
    for (const entry of this.stack) entry.dispose?.()
    this.replaceChildren(el)
    el.style.position = 'absolute'
    el.style.inset = '0'
    el.style.transform = 'none'
    el.style.opacity = '1'
    this.stack = [{ el, dispose }]
  }

  async push(el: HTMLElement, opts: PushOptions = {}): Promise<void> {
    if (this.animating) return
    const leaving = this.top
    this.appendChild(el)
    this.animating = true
    const { animations } = buildTransition(el, leaving, opts.direction ?? 'forward', this.platform)
    await waitAll(animations)
    demote(el)
    el.style.transform = 'none'
    el.style.opacity = '1'
    if (leaving) leaving.style.display = 'none'
    this.stack.push({ el, dispose: opts.dispose })
    this.animating = false
  }

  async pop(): Promise<boolean> {
    if (this.animating || !this.canGoBack) return false
    const leaving = this.stack[this.stack.length - 1]
    const entering = this.stack[this.stack.length - 2]
    entering.el.style.display = ''
    this.animating = true
    const { animations } = buildTransition(entering.el, leaving.el, 'back', this.platform)
    await waitAll(animations)
    this.commitBack(entering, leaving)
    this.animating = false
    return true
  }

  private get top(): HTMLElement | null {
    return this.stack.length ? this.stack[this.stack.length - 1].el : null
  }

  private commitBack(entering: Entry, leaving: Entry): void {
    leaving.el.remove()
    leaving.dispose?.()
    demote(entering.el)
    entering.el.style.transform = 'none'
    entering.el.style.opacity = '1'
    this.stack.pop()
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
      entering: null,
      leaving: null,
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
      this.commitBack(entering, leaving)
    } else {
      demote(leaving.el)
      leaving.el.style.transform = 'none'
      leaving.el.style.opacity = '1'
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
    drag.entering = entering
    drag.leaving = leaving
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
