import { createSignal, onMount, type JSX } from 'solid-js'
import { render } from 'solid-js/web'
import { TransitionOutlet } from 'tauri-plugin-transitions-api'

declare module 'solid-js' {
  namespace JSX {
    interface IntrinsicElements {
      'transition-outlet': JSX.HTMLAttributes<HTMLElement> & { platform?: string }
    }
  }
}

interface Nav {
  push: (page: Page) => void
  back: () => void
  album: (from: HTMLElement, color: string) => void
}
type Page = (nav: Nav) => JSX.Element

const ALBUMS = ['#ff375f', '#0a84ff', '#30d158', '#ff9f0a', '#bf5af2', '#64d2ff']

function open(outlet: TransitionOutlet, page: Page, nav: Nav, root = false): void {
  const host = document.createElement('div')
  host.className = 'page'
  const dispose = render(() => page(nav), host)
  if (root) outlet.setRoot(host, dispose)
  else void outlet.push(host, { dispose })
}

function openAlbum(outlet: TransitionOutlet, nav: Nav, from: HTMLElement, color: string): void {
  const host = document.createElement('div')
  host.className = 'page'
  const dispose = render(() => Album(nav, color), host)
  const to = host.querySelector<HTMLElement>('.hero')
  void outlet.push(host, { dispose, hero: to ? { from, to } : undefined })
}

const Home: Page = (nav) => (
  <section class="screen">
    <header class="bar">
      <h1>Transitions</h1>
    </header>
    <main class="body">
      <p class="lede">Platform-native page transitions, running entirely in the Tauri webview.</p>
      <button class="cta" onClick={() => nav.push(Detail)}>Open detail (slide)</button>
      <p class="section">Hero morph</p>
      <div class="grid">
        {ALBUMS.map((color) => (
          <button class="tile" style={{ background: color }} onClick={(e) => nav.album(e.currentTarget, color)} />
        ))}
      </div>
      <p class="hint">Tap a tile to morph it open. On iOS, swipe from the left edge to go back.</p>
    </main>
  </section>
)

const Detail: Page = (nav) => {
  const [count, setCount] = createSignal(0)
  return (
    <section class="screen">
      <header class="bar">
        <button class="link" onClick={() => nav.back()}>‹ Back</button>
        <h1>Detail</h1>
      </header>
      <main class="body">
        <p class="lede">This page keeps its own state across the transition.</p>
        <button class="cta" onClick={() => setCount(count() + 1)}>Count: {count()}</button>
        <button class="ghost" onClick={() => nav.push(Detail)}>Push another</button>
      </main>
    </section>
  )
}

const Album = (nav: Nav, color: string): JSX.Element => (
  <section class="screen">
    <header class="bar">
      <button class="link" onClick={() => nav.back()}>‹ Back</button>
      <h1>Album</h1>
    </header>
    <main class="body">
      <div class="hero" style={{ background: color }} />
      <p class="lede">The tapped tile morphed into this hero via the View Transitions API.</p>
    </main>
  </section>
)

export default function App(): JSX.Element {
  let outlet!: TransitionOutlet
  const nav: Nav = {
    push: (page) => open(outlet, page, nav),
    back: () => void outlet.pop(),
    album: (from, color) => openAlbum(outlet, nav, from, color),
  }
  onMount(() => open(outlet, Home, nav, true))
  return <transition-outlet ref={outlet} class="outlet" platform="auto" />
}
