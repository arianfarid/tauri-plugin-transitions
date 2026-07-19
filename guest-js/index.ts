export { platform, platformSync, warmPlatform, type Platform } from './platform'
export { buildTransition, demote, type Direction } from './animations'
export { TransitionOutlet, defineTransitionOutlet, type PushOptions } from './outlet'

import { defineTransitionOutlet } from './outlet'

// Register <transition-outlet> on import so consumers can use it declaratively.
defineTransitionOutlet()
