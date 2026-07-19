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
}
type Page = (nav: Nav) => JSX.Element

function open(outlet: TransitionOutlet, page: Page, nav: Nav, root = false): void {
  const host = document.createElement('div')
  host.className = 'page'
  const dispose = render(() => page(nav), host)
  if (root) outlet.setRoot(host, dispose)
  else void outlet.push(host, { dispose })
}

const Home: Page = (nav) => (
  <section class="screen">
    <header class="bar">
      <h1>Transitions</h1>
    </header>
    <main class="body">
      <p class="lede">Platform-native page transitions, running entirely in the Tauri webview.</p>
      <button class="cta" onClick={() => nav.push(Detail)}>Open detail</button>
      <p class="hint">On iOS, swipe from the left edge to go back.</p>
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

export default function App(): JSX.Element {
  let outlet!: TransitionOutlet
  const nav: Nav = {
    push: (page) => open(outlet, page, nav),
    back: () => void outlet.pop(),
  }
  onMount(() => open(outlet, Home, nav, true))
  return <transition-outlet ref={outlet} class="outlet" platform="auto" />
}
