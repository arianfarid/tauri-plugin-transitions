# tauri-plugin-transitions

Native-style page transitions for Tauri v2 apps, running entirely in the webview. Framework-agnostic.

It provides a `<transition-outlet>` custom element with a small imperative API (`setRoot`, `push`, `pop`), platform-appropriate motion (iOS horizontal slide, Android vertical fade-through), and an iOS edge swipe-back gesture. It does not touch your router.

## How it works

- The outlet owns a page stack; both the leaving and entering page stay in the DOM during a transition.
- Animations use only `transform` and `opacity` (Web Animations API), so they composite on the GPU.
- Swipe-back scrubs a paused animation's `currentTime` from pointer events, then settles with `playbackRate`.
- Platform comes from a single Rust command (`platform` → `ios | android | desktop`), with a user-agent fallback so it also runs in a plain browser.

## Layout

```
guest-js/            transition engine + <transition-outlet> (ships as JS)
src/                 rust plugin (one command: platform)
ios/ android/        native plugin registration
examples/tauri-app/  solidjs demo
```

## Usage

```ts
import { TransitionOutlet } from 'tauri-plugin-transitions-api'

const outlet = document.querySelector('transition-outlet') as TransitionOutlet
outlet.setRoot(renderHome())
outlet.push(renderDetail()) // slide in
outlet.pop()                // slide back (also the iOS edge swipe)
```

A page is any `HTMLElement`.

## Development

```sh
pnpm install
pnpm build          # build the engine to dist-js

pnpm example:dev    # web
pnpm --filter tauri-app tauri ios init && pnpm example:ios
pnpm --filter tauri-app tauri android init && pnpm example:android  # needs Android SDK + NDK
```
