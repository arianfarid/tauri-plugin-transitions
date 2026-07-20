interface ViewTransition {
  ready: Promise<void>
  finished: Promise<void>
}

type StartViewTransition = (update: () => void | Promise<void>) => ViewTransition

/** True when the browser can morph between DOM states (Chromium 111+, WebKit 18.2+). */
export function supportsViewTransitions(): boolean {
  return typeof document !== 'undefined' && 'startViewTransition' in document
}

/** Run `update` inside a view transition, falling back to a plain mutation when unsupported. */
export function runViewTransition(update: () => void): Promise<void> {
  const start = (document as unknown as { startViewTransition?: StartViewTransition }).startViewTransition
  if (!start) {
    update()
    return Promise.resolve()
  }
  const transition = start.call(document, update)
  // A skipped transition (backgrounded tab, reduced motion, re-entrancy) still applies the
  // DOM update; only the animation is dropped, so swallow the rejection instead of throwing.
  transition.ready.catch(() => undefined)
  return transition.finished.catch(() => undefined)
}
