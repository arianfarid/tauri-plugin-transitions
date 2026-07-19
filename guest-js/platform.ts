import { invoke } from '@tauri-apps/api/core'

export type Platform = 'ios' | 'android' | 'desktop'

let cached: Platform | null = null

function fromUserAgent(): Platform {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent
  if (/iphone|ipad|ipod/i.test(ua)) return 'ios'
  if (/android/i.test(ua)) return 'android'
  return 'desktop'
}

/** Best-effort platform without awaiting the native round-trip. */
export function platformSync(): Platform {
  return cached ?? fromUserAgent()
}

/** Authoritative platform from the Rust side, cached after the first call. */
export async function platform(): Promise<Platform> {
  if (cached) return cached
  try {
    cached = (await invoke<string>('plugin:transitions|platform')) as Platform
  } catch {
    cached = fromUserAgent()
  }
  return cached
}

/** Prime the cache so subsequent {@link platformSync} calls are authoritative. */
export function warmPlatform(): void {
  void platform()
}
