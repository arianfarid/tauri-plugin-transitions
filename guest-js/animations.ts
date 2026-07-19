import type { Platform } from './platform'

export type Direction = 'forward' | 'back' | 'root' | 'none'

const IOS_EASING = 'cubic-bezier(0.32, 0.72, 0, 1)'
const ANDROID_EASING = 'cubic-bezier(0.36, 0.66, 0.04, 1)'
const ANDROID_BACK_EASING = 'cubic-bezier(0.47, 0, 0.745, 0.715)'

const IOS_DURATION = 500
const ANDROID_DURATION = 280
const ANDROID_BACK_DURATION = 220

const IOS_SHADOW = '-8px 0 24px rgba(0, 0, 0, 0.18)'
const IOS_TRAIL = 'translate3d(-33%, 0, 0)'
const IOS_AHEAD = 'translate3d(100%, 0, 0)'
const CENTER = 'translate3d(0, 0, 0)'
const MD_RISE = 'translate3d(0, 16px, 0)'

export interface Built {
  animations: Animation[]
  duration: number
}

export interface BuildOptions {
  paused?: boolean
  easing?: string
  duration?: number
}

function durationFor(platform: Platform, dir: Direction): number {
  if (platform === 'android') return dir === 'back' ? ANDROID_BACK_DURATION : ANDROID_DURATION
  return IOS_DURATION
}

function easingFor(platform: Platform, dir: Direction): string {
  if (platform === 'android') return dir === 'back' ? ANDROID_BACK_EASING : ANDROID_EASING
  return IOS_EASING
}

function promote(el: HTMLElement, z: number): void {
  const s = el.style
  s.position = 'absolute'
  s.inset = '0'
  s.zIndex = String(z)
  s.willChange = 'transform, opacity'
  s.backfaceVisibility = 'hidden'
  s.display = ''
}

/** Reset the compositor hints once a page has settled. */
export function demote(el: HTMLElement): void {
  const s = el.style
  s.willChange = ''
  s.boxShadow = ''
  s.transform = ''
  s.opacity = ''
}

/** Release finished animations so their `fill: both` effect stops shadowing inline styles. */
export function cancelAll(anims: Animation[]): void {
  for (const anim of anims) anim.cancel()
}

function run(el: HTMLElement, frames: Keyframe[], duration: number, easing: string, paused: boolean): Animation {
  const anim = el.animate(frames, { duration, easing, fill: 'both' })
  if (paused) {
    anim.pause()
    anim.currentTime = 0
  }
  return anim
}

export function buildTransition(
  entering: HTMLElement,
  leaving: HTMLElement | null,
  dir: Direction,
  platform: Platform,
  opts: BuildOptions = {},
): Built {
  const duration = opts.duration ?? durationFor(platform, dir)
  const easing = opts.easing ?? easingFor(platform, dir)
  const paused = opts.paused ?? false
  const animations: Animation[] = []

  if (dir === 'none') {
    promote(entering, 101)
    entering.style.transform = 'none'
    entering.style.opacity = '1'
    if (leaving) leaving.style.display = 'none'
    return { animations, duration: 0 }
  }

  if (dir === 'root') {
    promote(entering, 101)
    animations.push(run(entering, [{ opacity: 0 }, { opacity: 1 }], duration, easing, paused))
    if (leaving) {
      promote(leaving, 100)
      animations.push(run(leaving, [{ opacity: 1 }, { opacity: 0 }], Math.min(duration, 220), easing, paused))
    }
    return { animations, duration }
  }

  const isBack = dir === 'back'

  if (platform === 'android') {
    if (isBack) {
      promote(entering, 100)
      entering.style.transform = 'none'
      entering.style.opacity = '1'
      if (leaving) {
        promote(leaving, 101)
        animations.push(
          run(leaving, [{ opacity: 1, transform: CENTER }, { opacity: 0, transform: MD_RISE }], duration, easing, paused),
        )
      }
    } else {
      promote(entering, 101)
      animations.push(
        run(entering, [{ opacity: 0.01, transform: MD_RISE }, { opacity: 1, transform: CENTER }], duration, easing, paused),
      )
      if (leaving) {
        promote(leaving, 100)
        leaving.style.transform = 'none'
        leaving.style.opacity = '1'
      }
    }
    return { animations, duration }
  }

  // iOS: horizontal slide with parallax trail on the outgoing page.
  if (isBack) {
    promote(entering, 99)
    animations.push(
      run(entering, [{ transform: IOS_TRAIL, opacity: 0.8 }, { transform: CENTER, opacity: 1 }], duration, easing, paused),
    )
    if (leaving) {
      promote(leaving, 100)
      leaving.style.boxShadow = IOS_SHADOW
      animations.push(run(leaving, [{ transform: CENTER }, { transform: IOS_AHEAD }], duration, easing, paused))
    }
  } else {
    promote(entering, 101)
    entering.style.boxShadow = IOS_SHADOW
    animations.push(run(entering, [{ transform: IOS_AHEAD }, { transform: CENTER }], duration, easing, paused))
    if (leaving) {
      promote(leaving, 100)
      animations.push(
        run(leaving, [{ transform: CENTER, opacity: 1 }, { transform: IOS_TRAIL, opacity: 0.8 }], duration, easing, paused),
      )
    }
  }

  return { animations, duration }
}
