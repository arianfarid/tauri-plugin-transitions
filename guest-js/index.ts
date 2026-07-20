export { platform, platformSync, warmPlatform, type Platform } from './platform'
export { buildTransition, demote, type Direction } from './animations'
export { supportsViewTransitions } from './view-transition'
export {
  TransitionOutlet,
  defineTransitionOutlet,
  type PushOptions,
  type PopOptions,
  type HeroPair,
} from './outlet'

import { defineTransitionOutlet } from './outlet'

// Register <transition-outlet> on import so consumers can use it declaratively.
defineTransitionOutlet()
